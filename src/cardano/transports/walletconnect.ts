import { SignClient } from '@walletconnect/sign-client';
import type { SessionTypes, SignClientTypes } from '@walletconnect/types';

import { toBech32 } from '../address';
import { CardanoWalletError, toWalletError } from '../errors';
import type { CardanoNetwork, CardanoSession, CardanoTransport, PairingRequest } from '../types';

/** CIP-34 chain IDs, as used by VESPR's WalletConnect SDK. */
export const CARDANO_CHAINS: Record<CardanoNetwork, string> = {
  mainnet: 'cip34:1-764824073',
  preprod: 'cip34:0-1',
  preview: 'cip34:0-2',
};

// Same proposal as VESPR's reference dApp (Catalyst Fund 14, #1400124).
const METHODS = [
  'cardano_getExtensions',
  'cardano_getNetworkId',
  'cardano_getBalance',
  'cardano_getUsedAddresses',
  'cardano_getUnusedAddresses',
  'cardano_getChangeAddress',
  'cardano_getRewardAddresses',
  'cardano_getRewardAddress',
  'cardano_getUtxos',
  'cardano_getCollateral',
  'cardano_signTx',
  'cardano_signData',
  'cardano_submitTx',
];
const EVENTS = ['chainChanged', 'accountsChanged', 'cardano_onNetworkChange', 'cardano_onAccountChange'];

type Client = Awaited<ReturnType<typeof SignClient.init>>;

const USER_DISCONNECTED = { code: 6000, message: 'User disconnected' };

export interface WalletConnectOptions {
  /** Free at https://cloud.reown.com */
  projectId: string;
  /** How your app is presented in the wallet's approval screen. */
  metadata: SignClientTypes.Metadata;
  network?: CardanoNetwork;
  /** Opens a URL in another app. In React Native: `Linking.openURL`. */
  openUrl: (url: string) => Promise<unknown>;
  /** URL scheme of the target wallet. Defaults to VESPR. */
  walletScheme?: string;
}

export class WalletConnectTransport implements CardanoTransport {
  private clientPromise: Promise<Client> | null = null;
  private session: SessionTypes.Struct | null = null;
  private listeners = new Set<(session: CardanoSession | null) => void>();
  private cancelPending: (() => void) | null = null;
  private waiting = 0;
  private readonly network: CardanoNetwork;
  private readonly chainId: string;
  private readonly scheme: string;

  constructor(private readonly options: WalletConnectOptions) {
    this.network = options.network ?? 'preprod';
    this.chainId = CARDANO_CHAINS[this.network];
    this.scheme = options.walletScheme ?? 'vespr';
  }

  async restore(): Promise<CardanoSession | null> {
    const client = await this.getClient();
    const now = Date.now() / 1000;
    this.session =
      client.session.getAll().find((s) => s.expiry > now && this.accountOf(s) !== undefined) ?? null;
    return this.session && this.describe(this.session);
  }

  async connect(onPairing: (pairing: PairingRequest) => void): Promise<CardanoSession> {
    const client = await this.getClient();
    this.cancelPending?.();

    let cancelled = false;
    const cancellation = new Promise<never>((_, reject) => {
      this.cancelPending = () => {
        cancelled = true;
        reject(new CardanoWalletError('Connection cancelled'));
      };
    });
    cancellation.catch(() => {}); // Handled by the race below.
    const cancel = this.cancelPending;

    this.waiting++;
    try {
      const { uri, approval } = await client.connect({
        requiredNamespaces: {
          cip34: { chains: [this.chainId], methods: METHODS, events: EVENTS },
        },
      });
      if (!uri) throw new CardanoWalletError('WalletConnect returned no pairing URI');

      const approved = approval().then(async (session) => {
        // Approved after the user gave up in this app: do not leave it open.
        if (cancelled) await client.disconnect({ topic: session.topic, reason: USER_DISCONNECTED });
        return session;
      });
      approved.catch(() => {}); // May settle after a cancellation.

      if (!cancelled) onPairing({ deepLink: `${this.scheme}://wc?uri=${encodeURIComponent(uri)}` });

      const session = await Promise.race([approved, cancellation]);
      if (this.accountOf(session) === undefined) {
        await client.disconnect({ topic: session.topic, reason: USER_DISCONNECTED });
        throw new CardanoWalletError(`The wallet did not share an account on ${this.chainId}`);
      }
      this.session = session;
      return this.describe(session);
    } catch (error) {
      throw toWalletError(error);
    } finally {
      this.waiting--;
      if (this.cancelPending === cancel) this.cancelPending = null;
    }
  }

  async disconnect(): Promise<void> {
    this.cancelPending?.();
    const session = this.session;
    if (!session) return;
    this.session = null;
    const client = await this.getClient();
    await client.disconnect({ topic: session.topic, reason: USER_DISCONNECTED });
  }

  async request<T>(
    method: string,
    params: unknown[] = [],
    { openWallet = false }: { openWallet?: boolean } = {},
  ): Promise<T> {
    const client = await this.getClient();
    const session = this.session;
    if (!session) throw new CardanoWalletError('No wallet connected');

    const wireMethod = `cardano_${method}`;
    const handleSent = (event: SignClientTypes.EventArguments['session_request_sent']) => {
      if (event.topic !== session.topic || event.request.method !== wireMethod) return;
      client.off('session_request_sent', handleSent);
      if (!openWallet) return;
      const link = `${this.scheme}://wc?requestId=${event.id}&sessionTopic=${event.topic}`;
      // If it cannot open, the wallet may be on another device.
      this.options.openUrl(link).catch(() => {});
    };
    client.on('session_request_sent', handleSent);

    this.waiting++;
    try {
      return await client.request<T>({
        topic: session.topic,
        chainId: this.chainId,
        request: { method: wireMethod, params },
      });
    } catch (error) {
      throw toWalletError(error);
    } finally {
      this.waiting--;
      client.off('session_request_sent', handleSent);
    }
  }

  subscribe(listener: (session: CardanoSession | null) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * The OS may drop the socket while the user is in the wallet app. Reconnect
   * right away so the answer waiting in the relay is delivered.
   */
  async resume(): Promise<void> {
    if (this.waiting === 0) return;
    const client = await this.getClient();
    await client.core.relayer.restartTransport();
  }

  private getClient(): Promise<Client> {
    this.clientPromise ??= this.createClient().catch((error: unknown) => {
      this.clientPromise = null; // Allow a retry, e.g. after being offline.
      throw toWalletError(error);
    });
    return this.clientPromise;
  }

  private async createClient(): Promise<Client> {
    const { projectId, metadata } = this.options;
    if (!projectId) throw new CardanoWalletError('Missing WalletConnect project ID');
    const client = await SignClient.init({ projectId, metadata });

    const handleEnd = ({ topic }: { topic: string }) => {
      if (topic !== this.session?.topic) return;
      this.session = null;
      this.emit(null);
    };
    client.on('session_delete', handleEnd);
    client.on('session_expire', handleEnd);
    client.on('session_update', ({ topic }) => {
      if (topic !== this.session?.topic) return;
      this.session = client.session.get(topic);
      if (this.accountOf(this.session) !== undefined) this.emit(this.describe(this.session));
    });
    client.on('session_event', ({ topic, params }) => {
      const { name, data } = params.event;
      if (topic !== this.session?.topic || params.chainId !== this.chainId) return;
      if (name !== 'accountsChanged' && name !== 'cardano_onAccountChange') return;
      const account: unknown = Array.isArray(data) ? data[0] : data;
      if (typeof account !== 'string') return;
      this.emit({
        ...this.describe(this.session),
        address: toBech32(account.replace(`${this.chainId}:`, '')),
      });
    });
    return client;
  }

  private emit(session: CardanoSession | null): void {
    this.listeners.forEach((listener) => listener(session));
  }

  /** Accounts look like `cip34:0-1:addr_test1...`. */
  private accountOf(session: SessionTypes.Struct): string | undefined {
    const prefix = `${this.chainId}:`;
    return session.namespaces.cip34?.accounts.find((a) => a.startsWith(prefix))?.slice(prefix.length);
  }

  private describe(session: SessionTypes.Struct): CardanoSession {
    return {
      address: toBech32(this.accountOf(session) ?? ''),
      walletName: session.peer.metadata.name,
      network: this.network,
    };
  }
}
