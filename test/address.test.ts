import { expect, test } from 'vitest';

import { bech32ToHex, hexToBech32, toBech32, toStakeAddress } from '../src/cardano/address';
import { formatAda } from '../src/cardano/chain';

// Test vectors from CIP-19.
const MAINNET =
  'addr1qx2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgse35a3x';
const TESTNET =
  'addr_test1qz2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgs68faae';
const STAKE = 'stake_test1uqehkck0lajq8gr28t9uxnuvgcqrc6070x3k9r8048z8y5gssrtvn';

test.each([MAINNET, TESTNET, STAKE])('address round-trip: %s', (address) => {
  expect(hexToBech32(bech32ToHex(address))).toBe(address);
  expect(toBech32(address)).toBe(address);
});

test('finds the stake address of a wallet', () => {
  expect(toStakeAddress(TESTNET)).toBe(STAKE);
  expect(toStakeAddress(STAKE)).toBeNull();
});

test('formats lovelace as ADA', () => {
  expect(formatAda(1_500_000n)).toBe('1.500000');
  expect(formatAda(7n)).toBe('0.000007');
});
