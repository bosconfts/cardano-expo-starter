/**
 * End-to-end test over the real WalletConnect relay, with a simulated wallet in
 * place of VESPR. Runs only when EXPO_PUBLIC_REOWN_PROJECT_ID is set in .env.local.
 */
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

import { SignClient } from '@walletconnect/sign-client';
import { expect, test } from 'vitest';

import { bech32ToHex } from '../src/cardano/address';
import { WalletConnectTransport } from '../src/cardano/transports/walletconnect';

if (existsSync('.env.local')) loadEnvFile('.env.local');
const projectId = process.env.EXPO_PUBLIC_REOWN_PROJECT_ID;

const ADDRESS =
  'addr_test1qz2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgs68faae';
const metadata = { name: 'Test', description: 'Test', url: 'https://example.com', icons: [] };

test.skipIf(!projectId)('connects, signs, rejects and disconnects', { timeout: 90_000 }, async () => {
  const opened: string[] = [];
  const transport = new WalletConnectTransport({
    projectId: projectId!,
    metadata,
    openUrl: async (url) => opened.push(url),
  });
  const wallet = await SignClient.init({
    projectId: projectId!,
    metadata: { ...metadata, name: 'Simulated wallet' },
    customStoragePrefix: 'wallet',
  });

  wallet.on('session_proposal', async ({ id, params }) => {
    const { methods, events } = { ...params.optionalNamespaces, ...params.requiredNamespaces }.cip34!;
    await wallet.approve({
      id,
      namespaces: { cip34: { accounts: [`cip34:0-1:${ADDRESS}`], methods, events } },
    });
  });
  wallet.on('session_request', async ({ id, topic, params }) => {
    const { method, params: args } = params.request;
    const accepted = method === 'cardano_signData' && args[0] === bech32ToHex(ADDRESS);
    await wallet.respond({
      topic,
      response: accepted
        ? { id, jsonrpc: '2.0', result: { signature: args[1], key: 'a4' } }
        : { id, jsonrpc: '2.0', error: { code: -3, message: 'Refused' } },
    });
  });

  expect(await transport.restore()).toBeNull();

  // A connection the user gives up on.
  const abandoned = transport.connect(() => void transport.disconnect());
  await expect(abandoned).rejects.toThrow('Connection cancelled');

  const session = await transport.connect(({ deepLink }) => {
    const uri = new URL(deepLink).searchParams.get('uri')!;
    expect(deepLink).toBe(`vespr://wc?uri=${encodeURIComponent(uri)}`);
    // The OS drops the socket while the user is in the wallet app.
    void transport.resume().then(() => wallet.pair({ uri }));
  });
  expect(session).toEqual({ address: ADDRESS, walletName: 'Simulated wallet', network: 'preprod' });

  const signed = await transport.request('signData', [bech32ToHex(ADDRESS), 'c0de'], { openWallet: true });
  expect(signed).toEqual({ signature: 'c0de', key: 'a4' });
  expect(opened).toEqual([expect.stringMatching(/^vespr:\/\/wc\?requestId=\d+&sessionTopic=[0-9a-f]{64}$/)]);

  await expect(transport.request('signTx', ['00'])).rejects.toMatchObject({ code: -3, message: 'Refused' });
  expect(await transport.restore()).toEqual(session);

  const ended = new Promise((resolve) => transport.subscribe(resolve));
  const { topic } = wallet.session.getAll()[0]!;
  await wallet.disconnect({ topic, reason: { code: 6000, message: 'Bye' } });
  expect(await ended).toBeNull();
  await expect(transport.request('getBalance')).rejects.toThrow('No wallet connected');
});
