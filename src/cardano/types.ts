export type CardanoNetwork = 'mainnet' | 'preprod' | 'preview';

/** A wallet account approved by the user. */
export interface CardanoSession {
  /** Bech32 address, e.g. `addr_test1...`. */
  address: string;
  /** Name the wallet reports for itself, e.g. `VESPR`. */
  walletName: string;
  network: CardanoNetwork;
}

/** What the user needs to open the wallet and approve the connection. */
export interface PairingRequest {
  /** Link that opens the wallet. Also the content of the QR code. */
  deepLink: string;
}

/** CIP-8 signature as returned by CIP-30 `signData`. Both values are CBOR hex. */
export interface DataSignature {
  signature: string;
  key: string;
}

/**
 * A way to talk to a mobile wallet. The hook only knows this interface, so a
 * new protocol (CIP-0186 deep links, CIP-45...) only needs a new implementation.
 */
export interface CardanoTransport {
  /** Prepares the transport and returns the previous session, if still valid. */
  restore(): Promise<CardanoSession | null>;
  /**
   * Asks a wallet for a connection. `onPairing` receives the link to open;
   * the promise resolves when the user approves in the wallet.
   */
  connect(onPairing: (pairing: PairingRequest) => void): Promise<CardanoSession>;
  /** Ends the session, or cancels a `connect` that is still waiting. */
  disconnect(): Promise<void>;
  /**
   * Sends a CIP-30 call, e.g. `request('signData', [...])`. `onSent` runs once the
   * wallet can see the request, which is the moment to bring it to the front.
   */
  request<T>(method: string, params?: unknown[], onSent?: () => void): Promise<T>;
  /** Reports changes started by the wallet: new account, or `null` when it disconnects. */
  subscribe(listener: (session: CardanoSession | null) => void): () => void;
  /** Opens the wallet app so the user can approve a request. */
  openWallet(): Promise<void>;
  /** Called when the app returns to the foreground. */
  resume?(): Promise<void>;
}
