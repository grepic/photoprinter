import { StyleSheet, View } from 'react-native';
import { ChipGroup } from '../ChipGroup';
import { FilterSlider } from '../FilterSlider';

const percent = (value: number) => `${Math.round(value * 100)}%`;

const QUICK_POSITIONS = [
  { value: 'top', label: 'Top', y: 0.12 },
  { value: 'centre', label: 'Centre', y: 0.5 },
  { value: 'bottom', label: 'Bottom', y: 0.88 },
] as const;

type QuickPosition = (typeof QUICK_POSITIONS)[number]['value'];

interface Props {
  x: number;
  y: number;
  onChange: (position: { x?: number; y?: number }) => void;
}

/** Quick top/centre/bottom placement plus fine x/y sliders (normalised 0..1, centre of the element). */
export function PositionControls({ x, y, onChange }: Props) {
  const current = QUICK_POSITIONS.find((p) => Math.abs(p.y - y) < 0.005 && Math.abs(x - 0.5) < 0.005);
  const selectQuick = (value: QuickPosition) => {
    const position = QUICK_POSITIONS.find((p) => p.value === value);
    if (position) onChange({ x: 0.5, y: position.y });
  };
  return (
    <View style={styles.wrapper}>
      <ChipGroup
        options={QUICK_POSITIONS.map(({ value, label }) => ({ value, label }))}
        value={current?.value ?? null}
        onChange={selectQuick}
      />
      <FilterSlider label="Horizontal position" value={x} min={0} max={1} step={0.01} format={percent} onChange={(value) => onChange({ x: value })} />
      <FilterSlider label="Vertical position" value={y} min={0} max={1} step={0.01} format={percent} onChange={(value) => onChange({ y: value })} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 10 },
});
