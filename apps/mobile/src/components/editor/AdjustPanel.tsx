import { EDITOR_PRESETS, type EditorFilter } from '@snapprint/shared';
import { StyleSheet, View } from 'react-native';
import { useEditorStore } from '../../store/editor';
import { Button } from '../Button';
import { FilterSlider } from '../FilterSlider';

const SLIDERS: { key: keyof EditorFilter; label: string; min: number }[] = [
  { key: 'brightness', label: 'Brightness', min: -100 },
  { key: 'contrast', label: 'Contrast', min: -100 },
  { key: 'saturation', label: 'Saturation', min: -100 },
  { key: 'warmth', label: 'Warmth', min: -100 },
  { key: 'vignette', label: 'Vignette', min: 0 },
  { key: 'blur', label: 'Blur', min: 0 },
];

export function AdjustPanel() {
  const filters = useEditorStore((state) => state.editorState?.filters);
  const preset = useEditorStore((state) => state.editorState?.preset ?? 'none');
  const updateFilters = useEditorStore((state) => state.updateFilters);
  if (!filters) return null;
  return (
    <View style={styles.wrapper}>
      {SLIDERS.map((slider) => (
        <FilterSlider
          key={slider.key}
          label={slider.label}
          value={filters[slider.key]}
          min={slider.min}
          max={100}
          onChange={(value) => {
            const changes: Partial<EditorFilter> = {};
            changes[slider.key] = Math.round(value);
            updateFilters(changes);
          }}
        />
      ))}
      <Button
        title="Reset adjustments"
        variant="secondary"
        small
        icon="refresh"
        onPress={() => updateFilters(EDITOR_PRESETS[preset].filters)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 12 },
});
