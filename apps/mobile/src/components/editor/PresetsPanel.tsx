import type { EditorPreset } from '@snapprint/shared';
import { StyleSheet, View } from 'react-native';
import { useEditorStore } from '../../store/editor';
import { AppText } from '../AppText';
import { ChipGroup, type ChipOption } from '../ChipGroup';

const PRESETS: readonly ChipOption<EditorPreset['name']>[] = [
  { value: 'none', label: 'Original' },
  { value: 'vintage', label: 'Vintage' },
  { value: 'bw', label: 'Black & White' },
  { value: 'cinematic', label: 'Cinematic' },
  { value: 'warm', label: 'Warm' },
  { value: 'cool', label: 'Cool' },
];

export function PresetsPanel() {
  const preset = useEditorStore((state) => state.editorState?.preset ?? 'none');
  const applyPreset = useEditorStore((state) => state.applyPreset);
  return (
    <View style={styles.wrapper}>
      <ChipGroup options={PRESETS} value={preset} onChange={applyPreset} />
      <AppText variant="small">A preset sets all adjustments. Fine-tune them in the Adjust tab.</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 12 },
});
