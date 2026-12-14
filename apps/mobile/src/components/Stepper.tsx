import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { AppText } from './AppText';

interface Props {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  accessibilityLabel: string;
}

export function Stepper({ value, min, max, onChange, accessibilityLabel }: Props) {
  const { colors } = useTheme();
  const button = (icon: 'remove' | 'add', next: number, disabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${icon === 'add' ? 'Increase' : 'Decrease'} ${accessibilityLabel}`}
      disabled={disabled}
      onPress={() => onChange(next)}
      style={[styles.button, { borderColor: colors.border, opacity: disabled ? 0.4 : 1 }]}
    >
      <Ionicons name={icon} size={20} color={colors.primary} />
    </Pressable>
  );
  return (
    <View style={styles.row}>
      {button('remove', value - 1, value <= min)}
      <AppText variant="heading" style={styles.value} accessibilityLabel={accessibilityLabel}>
        {value}
      </AppText>
      {button('add', value + 1, value >= max)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  button: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  value: { minWidth: 36, textAlign: 'center' },
});
