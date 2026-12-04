import { expect, test } from 'vitest';

import { bech32ToHex, hexToBech32, toBech32 } from '../src/cardano/address';
import { decodeLovelace, decodeUtxo, formatAda } from '../src/cardano/cbor';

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

test('reads balances with and without native assets', () => {
  expect(decodeLovelace('1a001e8480')).toBe(2_000_000n);
  const policy = '581c' + 'ab'.repeat(28);
  expect(decodeLovelace(`821a001e8480a1${policy}a1414101`)).toBe(2_000_000n);
  expect(decodeLovelace(`9f1a001e8480bf${policy}bf414101ffffff`)).toBe(2_000_000n);
});

test('reads UTxOs in both output formats', () => {
  const input = '825820' + 'cd'.repeat(32) + '01';
  const expected = { txHash: 'cd'.repeat(32), index: 1, lovelace: 2_000_000n, assetCount: 0 };
  expect(decodeUtxo(`82${input}82410a1a001e8480`)).toEqual(expected);
  // Babbage map output with an inline datum (tag 24).
  expect(decodeUtxo(`82${input}a300410a011a001e8480028201d81841a0`)).toEqual(expected);
});

test('rejects malformed data', () => {
  expect(() => decodeLovelace('1a001e')).toThrow('Truncated CBOR');
  expect(() => decodeLovelace('f6')).toThrow('Unexpected Cardano value');
});

test('formats lovelace as ADA', () => {
  expect(formatAda(1_500_000n)).toBe('1.500000');
  expect(formatAda(7n)).toBe('0.000007');
});
