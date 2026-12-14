import { StyleSheet, View } from 'react-native';
import { AppText } from './AppText';

export function SummaryRow({ label, value, total = false }: { label: string; value: string; total?: boolean }) {
  return (
    <View style={styles.row}>
      <AppText variant={total ? 'heading' : 'muted'}>{label}</AppText>
      <AppText variant={total ? 'heading' : 'body'}>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
});
