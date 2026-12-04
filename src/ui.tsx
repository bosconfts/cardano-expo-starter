import { Pressable, StyleSheet, Text } from 'react-native';

export const colors = {
  background: '#f5f7fb',
  card: '#ffffff',
  text: '#0f1b33',
  muted: '#5b6780',
  border: '#dde3ee',
  primary: '#0033ad',
  danger: '#b3261e',
};

export function Button({
  title,
  onPress,
  disabled = false,
  secondary = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondary,
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      <Text style={[styles.label, secondary && styles.secondaryLabel]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  secondary: { backgroundColor: 'transparent', borderColor: colors.border },
  dimmed: { opacity: 0.55 },
  label: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  secondaryLabel: { color: colors.text },
});
