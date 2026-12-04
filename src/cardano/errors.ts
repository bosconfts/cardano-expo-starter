export class CardanoWalletError extends Error {
  constructor(
    message: string,
    /** Code sent by the wallet (CIP-30 or WalletConnect), when there is one. */
    readonly code?: number,
  ) {
    super(message);
    this.name = 'CardanoWalletError';
  }
}

/** Wallets reject with plain objects, so turn anything into a real Error. */
export function toWalletError(error: unknown): CardanoWalletError {
  if (error instanceof CardanoWalletError) return error;
  if (typeof error === 'object' && error !== null) {
    const { message, code } = error as { message?: unknown; code?: unknown };
    return new CardanoWalletError(
      typeof message === 'string' && message ? message : 'Unknown wallet error',
      typeof code === 'number' ? code : undefined,
    );
  }
  return new CardanoWalletError(String(error));
}
