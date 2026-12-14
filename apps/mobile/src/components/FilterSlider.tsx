import Slider from '@react-native-community/slider';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { AppText } from './AppText';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  /** Value shown next to the label. */
  format?: (value: number) => string;
}

export function FilterSlider({ label, value, min, max, step = 1, onChange, format }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrapper}>
      <View style={styles.header}>
        <AppText variant="label">{label}</AppText>
        <AppText variant="label" tone="primary">
          {format ? format(value) : String(Math.round(value))}
        </AppText>
      </View>
      <Slider
        accessibilityLabel={label}
        minimumValue={min}
        maximumValue={max}
        step={step}
        value={value}
        onValueChange={onChange}
        minimumTrackTintColor={colors.primary}
        maximumTrackTintColor={colors.border}
        thumbTintColor={colors.primary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 2 },
  header: { flexDirection: 'row', justifyContent: 'space-between' },
});
