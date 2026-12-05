import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { useCardanoMobile } from '../cardano';
import { Button, colors } from '../ui';

export function ConnectScreen() {
  const { connect, disconnect, isConnecting, isReady, pairing } = useCardanoMobile();
  const [error, setError] = useState<string | null>(null);

  async function handleConnect(openWallet: boolean) {
    setError(null);
    try {
      await connect({ openWallet });
    } catch (reason) {
      setError((reason as Error).message);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Connect your Cardano wallet</Text>
      <Text style={styles.text}>Use VESPR on the preprod test network.</Text>

      {pairing && (
        <View style={styles.qr}>
          <QRCode value={pairing.deepLink} size={240} />
          <Text style={styles.text}>
            Approve in VESPR. Wallet on another phone? Scan this with its camera.
          </Text>
          <Text style={styles.text}>
            If VESPR asks you to finish the current connection, disconnect this app in VESPR, cancel
            here and try again.
          </Text>
        </View>
      )}

      {error && <Text style={styles.error}>{error}</Text>}

      {isConnecting ? (
        <Button title="Cancel" secondary onPress={() => void disconnect()} />
      ) : (
        <>
          <Button title="Open VESPR" disabled={!isReady} onPress={() => void handleConnect(true)} />
          <Button
            title="Show QR code"
            secondary
            disabled={!isReady}
            onPress={() => void handleConnect(false)}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, gap: 12, justifyContent: 'center' },
  title: { color: colors.text, fontSize: 28, fontWeight: '700' },
  text: { color: colors.muted, fontSize: 16, lineHeight: 22 },
  qr: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 16,
    gap: 16,
    padding: 24,
  },
  error: { color: colors.danger, fontSize: 16 },
});
