import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { formatAda, useCardanoMobile, type DataSignature, type Funds } from '../cardano';
import { Button, colors } from '../ui';

export function WalletScreen() {
  const { address, walletName, disconnect, getFunds, signData } = useCardanoMobile();
  const [funds, setFunds] = useState<Funds | null>(null);
  const [message, setMessage] = useState('Hello, Cardano!');
  const [signature, setSignature] = useState<DataSignature | null>(null);
  const [isSigning, setIsSigning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFunds = useCallback(async () => {
    setError(null);
    try {
      setFunds(await getFunds());
    } catch (reason) {
      setError((reason as Error).message);
    }
  }, [getFunds]);

  useEffect(() => {
    void loadFunds();
  }, [loadFunds]);

  async function handleSign() {
    setError(null);
    setSignature(null);
    setIsSigning(true);
    try {
      setSignature(await signData(message));
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setIsSigning(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Connected to {walletName}</Text>
      {error && <Text style={styles.error}>{error}</Text>}

      <Card title="Address">
        <Text selectable style={styles.mono}>
          {address}
        </Text>
      </Card>

      <Card title="Balance">
        <Text style={styles.balance}>{funds ? `${formatAda(funds.lovelace)} tADA` : '…'}</Text>
        {funds?.utxos.map((utxo) => (
          <View key={`${utxo.txHash}#${utxo.index}`} style={styles.utxo}>
            <Text style={styles.mono}>
              {utxo.txHash.slice(0, 8)}…{utxo.txHash.slice(-6)}#{utxo.index}
            </Text>
            <Text style={styles.mono}>
              {formatAda(utxo.lovelace)}
              {utxo.assetCount > 0 && ` +${utxo.assetCount} tokens`}
            </Text>
          </View>
        ))}
        <Button title="Refresh" secondary onPress={() => void loadFunds()} />
      </Card>

      <Card title="Sign a message">
        <TextInput
          accessibilityLabel="Message"
          value={message}
          onChangeText={setMessage}
          style={styles.input}
        />
        <Button
          title={isSigning ? 'Approve in your wallet…' : 'Sign'}
          disabled={isSigning || message.length === 0}
          onPress={() => void handleSign()}
        />
        {isSigning && (
          <Text style={styles.hint}>
            Nothing to approve in VESPR? Disconnect there and here, then connect again.
          </Text>
        )}
        {signature && (
          <Text selectable style={styles.mono}>
            {signature.signature}
          </Text>
        )}
      </Card>

      <Button title="Disconnect" secondary onPress={() => void disconnect()} />
    </View>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16 },
  title: { color: colors.text, fontSize: 24, fontWeight: '700' },
  card: { backgroundColor: colors.card, borderRadius: 16, gap: 12, padding: 16 },
  cardTitle: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  hint: { color: colors.muted, fontSize: 14 },
  mono: { color: colors.text, fontFamily: 'monospace', fontSize: 13 },
  balance: { color: colors.text, fontSize: 28, fontWeight: '700' },
  utxo: { flexDirection: 'row', justifyContent: 'space-between' },
  input: {
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.text,
    fontSize: 16,
    padding: 12,
  },
  error: { color: colors.danger, fontSize: 16 },
});
