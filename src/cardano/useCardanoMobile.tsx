import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Buffer } from 'buffer';
import { AppState, Linking } from 'react-native';

import { bech32ToHex } from './address';
import { decodeLovelace, decodeUtxo, type Utxo } from './cbor';
import { CardanoWalletError } from './errors';
import type { CardanoSession, CardanoTransport, DataSignature, PairingRequest } from './types';

export interface CardanoMobile {
  /** Bech32 address of the connected wallet, or `null`. */
  address: string | null;
  walletName: string | null;
  isConnected: boolean;
  isConnecting: boolean;
  /** `false` while the previous session is being restored. */
  isReady: boolean;
  /** Set while waiting for approval. Show it as a QR code for other devices. */
  pairing: PairingRequest | null;
  /** Opens the wallet on this device, unless `openWallet` is `false`. */
  connect(options?: { openWallet?: boolean }): Promise<void>;
  /** Disconnects, or cancels a connection that is still waiting. */
  disconnect(): Promise<void>;
  /** Signs a text message (CIP-8) with the connected address. */
  signData(message: string): Promise<DataSignature>;
  /** Total balance in lovelace. */
  getBalance(): Promise<bigint>;
  getUtxos(): Promise<Utxo[]>;
}

const CardanoMobileContext = createContext<CardanoMobile | null>(null);

export function CardanoMobileProvider({
  transport,
  children,
}: {
  /** Create it once, outside of your components. */
  transport: CardanoTransport;
  children: ReactNode;
}) {
  const [session, setSession] = useState<CardanoSession | null>(null);
  const [pairing, setPairing] = useState<PairingRequest | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = transport.subscribe(setSession);
    transport
      .restore()
      .then((restored) => {
        if (active && restored) setSession(restored);
      })
      .catch((error: unknown) => console.warn('Could not restore the wallet session:', error))
      .finally(() => {
        if (active) setIsReady(true);
      });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        transport.resume?.().catch((error: unknown) => console.warn('Reconnect failed:', error));
      }
    });
    return () => {
      active = false;
      unsubscribe();
      appState.remove();
    };
  }, [transport]);

  const connect = useCallback(
    async ({ openWallet = true }: { openWallet?: boolean } = {}) => {
      setIsConnecting(true);
      try {
        const connected = await transport.connect((request) => {
          setPairing(request);
          // Without the wallet installed this fails, and the QR code is the fallback.
          if (openWallet) Linking.openURL(request.deepLink).catch(() => {});
        });
        setSession(connected);
      } finally {
        setPairing(null);
        setIsConnecting(false);
      }
    },
    [transport],
  );

  const disconnect = useCallback(async () => {
    setSession(null);
    await transport.disconnect();
  }, [transport]);

  const address = session?.address ?? null;

  const signData = useCallback(
    async (message: string) => {
      if (!address) throw new CardanoWalletError('No wallet connected');
      const payload = Buffer.from(message, 'utf8').toString('hex');
      return transport.request<DataSignature>('signData', [bech32ToHex(address), payload], () => {
        // If it cannot open, the wallet may be on another device.
        transport.openWallet().catch(() => {});
      });
    },
    [transport, address],
  );

  const getBalance = useCallback(
    async () => decodeLovelace(await transport.request<string>('getBalance')),
    [transport],
  );

  const getUtxos = useCallback(
    async () => ((await transport.request<string[] | null>('getUtxos')) ?? []).map(decodeUtxo),
    [transport],
  );

  const value = useMemo<CardanoMobile>(
    () => ({
      address,
      walletName: session?.walletName ?? null,
      isConnected: session !== null,
      isConnecting,
      isReady,
      pairing,
      connect,
      disconnect,
      signData,
      getBalance,
      getUtxos,
    }),
    [address, session, isConnecting, isReady, pairing, connect, disconnect, signData, getBalance, getUtxos],
  );

  return <CardanoMobileContext.Provider value={value}>{children}</CardanoMobileContext.Provider>;
}

export function useCardanoMobile(): CardanoMobile {
  const value = useContext(CardanoMobileContext);
  if (!value) throw new Error('useCardanoMobile must be used inside <CardanoMobileProvider>');
  return value;
}
