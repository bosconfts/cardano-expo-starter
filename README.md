# Cardano Expo Starter

Connect a React Native / Expo app to a Cardano mobile wallet.

[Português](README.pt-BR.md)

CIP-30 injects `window.cardano` into web pages, so native apps cannot use it. This kit connects over WalletConnect v2 instead, using the `cip34` namespace from [VESPR's SDK](https://github.com/vespr-wallet/wallet_connect_cardano). It includes:

- Hermes polyfills, already configured
- A `useCardanoMobile` hook: connect, disconnect, balance, UTxOs and message signing (CIP-8)
- A demo app that opens VESPR on the same phone, or shows a QR code for another one

The kit targets VESPR on the **preprod** test network.

## Run it

You need Node.js 22, an Android phone with VESPR set to preprod, and [Android Studio](https://docs.expo.dev/get-started/set-up-your-environment/) (or Xcode for iOS). Expo Go does not work, because the kit uses native modules.

1. Install:

   ```bash
   git clone https://github.com/bosconfts/cardano-expo-starter.git
   cd cardano-expo-starter
   npm install
   ```

2. Create a free project ID at [cloud.reown.com](https://cloud.reown.com). Copy `.env.example` to `.env.local` and paste the ID there:

   ```
   EXPO_PUBLIC_REOWN_PROJECT_ID=your_project_id
   ```

3. Build and open the app:

   ```bash
   npx expo run:android   # or: npx expo run:ios
   ```

VESPR's iOS app does not accept the same-device link yet. Use the QR code there.

**Known issue:** after VESPR for Android is fully closed, it stops answering apps that were already connected. Signing requests do not show up, and VESPR may ask you to finish the current connection. Disconnect the app inside VESPR and connect again.

## Use the hook

Wrap your app in the provider, as [App.tsx](App.tsx) does, then:

```tsx
import { useCardanoMobile } from './src/cardano';

function Wallet() {
  const { address, isConnected, isConnecting, connect, disconnect, signData } = useCardanoMobile();

  if (!isConnected) {
    return <Button title="Connect" disabled={isConnecting} onPress={() => connect()} />;
  }
  return <Button title="Sign" onPress={() => signData('Hello, Cardano!')} />;
}
```

| | |
|---|---|
| `address` | Bech32 address, or `null` |
| `isConnected`, `isConnecting`, `isReady` | Connection state. `isReady` is `false` while the last session is restored |
| `pairing` | While waiting for approval, `pairing.deepLink` is the link to show as a QR code |
| `connect({ openWallet })` | Opens the wallet. Pass `false` to only show the QR code |
| `disconnect()` | Ends the session, or cancels a pending connection |
| `signData(message)` | Returns `{ signature, key }` |
| `getFunds()` | Returns `{ lovelace, utxos }`, read from the chain through the public [Koios](https://koios.rest) API, so it works with the wallet closed |

`connect` and `signData` throw a `CardanoWalletError` when the user declines.

To use the kit in an existing app, copy `src/cardano`, install the dependencies and `overrides` from [package.json](package.json), and import `src/cardano/polyfills` on the first line of your entry file.

## How it works

```
your screens → useCardanoMobile → CardanoTransport → wallet
                                  └ WalletConnectTransport (cip34)
```

The hook knows only the `CardanoTransport` interface in [types.ts](src/cardano/types.ts).

- **Add a method:** call `transport.request('getRewardAddresses')` from a new function in [useCardanoMobile.tsx](src/cardano/useCardanoMobile.tsx). Any CIP-30 method name works.
- **Add a transport:** implement `CardanoTransport` (for example, CIP-0186 deep links) and pass it to the provider in place of the one in [config.ts](src/config.ts).
- **Use another wallet:** set `walletScheme` in [config.ts](src/config.ts). The wallet must support the `cip34` namespace.

## Test

```bash
npm run typecheck
npm test
```

With a project ID set, `npm test` also runs the full connection over the real WalletConnect relay, with a simulated wallet.

## Dependencies to know about

- `@walletconnect/sign-client` is pinned to 2.21.8, the last Apache-2.0 release. Later versions use a license with commercial limits. Check it before upgrading.
- `npm audit` reports `decode-uri-component`, which comes with that version. It affects the parsing of untrusted URLs; this kit only creates pairing links and does not parse them.

## License

[MIT](LICENSE)
