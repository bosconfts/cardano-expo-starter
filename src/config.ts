import { Linking } from 'react-native';

import { WalletConnectTransport } from './cardano';

/** Replace the name, description and URLs with your own app's. */
export const transport = new WalletConnectTransport({
  projectId: process.env.EXPO_PUBLIC_REOWN_PROJECT_ID ?? '',
  network: 'preprod',
  metadata: {
    name: 'Cardano Expo Starter',
    description: 'Open-source Expo starter kit for Cardano mobile dApps',
    url: 'https://github.com/bosconfts/cardano-expo-starter',
    icons: ['https://github.com/bosconfts/cardano-expo-starter/raw/main/assets/icon.png'],
    // Lets the wallet return to this app. Must match "scheme" in app.json.
    redirect: { native: 'cardanoexpo://' },
  },
  openUrl: (url) => Linking.openURL(url),
});
