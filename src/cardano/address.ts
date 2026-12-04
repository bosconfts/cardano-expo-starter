import { bech32, hex } from '@scure/base';

/** Converts the raw hex used by CIP-30 into the bech32 form people recognise. */
export function hexToBech32(addressHex: string): string {
  const bytes = hex.decode(addressHex.toLowerCase());
  const header = bytes[0];
  if (header === undefined) throw new Error('Empty address');
  // Header byte: high nibble is the address type, low nibble is the network.
  const isStake = header >> 4 === 0b1110 || header >> 4 === 0b1111;
  const isMainnet = (header & 0x0f) === 1;
  const prefix = (isStake ? 'stake' : 'addr') + (isMainnet ? '' : '_test');
  return bech32.encode(prefix, bech32.toWords(bytes), false);
}

export function bech32ToHex(address: string): string {
  // `false` lifts the 90-character limit, which Cardano addresses exceed.
  const { words } = bech32.decode(address as `${string}1${string}`, false);
  return hex.encode(bech32.fromWords(words));
}

/** Wallets may report accounts as bech32 or as hex. */
export function toBech32(address: string): string {
  return /^[0-9a-f]+$/i.test(address) ? hexToBech32(address) : address;
}
