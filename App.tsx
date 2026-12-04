import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { CardanoMobileProvider, useCardanoMobile } from './src/cardano';
import { transport } from './src/config';
import { ConnectScreen } from './src/screens/ConnectScreen';
import { WalletScreen } from './src/screens/WalletScreen';
import { colors } from './src/ui';

export default function App() {
  return (
    <SafeAreaProvider>
      <CardanoMobileProvider transport={transport}>
        <SafeAreaView style={styles.safeArea}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Screen />
          </ScrollView>
        </SafeAreaView>
        <StatusBar style="dark" />
      </CardanoMobileProvider>
    </SafeAreaProvider>
  );
}

function Screen() {
  return useCardanoMobile().isConnected ? <WalletScreen /> : <ConnectScreen />;
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: colors.background, flex: 1 },
  content: { flexGrow: 1, padding: 20 },
});
