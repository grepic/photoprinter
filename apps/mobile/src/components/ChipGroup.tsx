import { StyleSheet, View } from 'react-native';
import { Chip } from './Chip';

export interface ChipOption<T extends string | number> {
  value: T;
  label: string;
}

interface Props<T extends string | number> {
  options: readonly ChipOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
}

export function ChipGroup<T extends string | number>({ options, value, onChange }: Props<T>) {
  return (
    <View style={styles.row}>
      {options.map((option) => (
        <Chip
          key={String(option.value)}
          label={option.label}
          selected={option.value === value}
          onPress={() => onChange(option.value)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
