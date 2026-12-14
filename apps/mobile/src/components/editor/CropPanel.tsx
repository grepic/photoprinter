import type { EditorAspectRatio } from '@snapprint/shared';
import { StyleSheet, View } from 'react-native';
import { useEditorStore } from '../../store/editor';
import { confirmAsync } from '../../utils/dialogs';
import { AppText } from '../AppText';
import { Button } from '../Button';
import { ChipGroup, type ChipOption } from '../ChipGroup';

const ASPECTS: readonly ChipOption<EditorAspectRatio>[] = [
  { value: 'original', label: 'Original' },
  { value: '4:6', label: '4:6' },
  { value: '5:7', label: '5:7' },
  { value: '8:10', label: '8:10' },
  { value: '1:1', label: 'Square' },
];

export function CropPanel() {
  const rotation = useEditorStore((state) => state.editorState?.rotation ?? 0);
  const aspectRatio = useEditorStore((state) => state.editorState?.aspectRatio ?? 'original');
  const rotate = useEditorStore((state) => state.rotate);
  const setAspectRatio = useEditorStore((state) => state.setAspectRatio);
  const resetEdits = useEditorStore((state) => state.resetEdits);

  const reset = async () => {
    const confirmed = await confirmAsync({
      title: 'Reset all edits?',
      message: 'Filters, frames, stickers, texts and crop will be removed.',
      confirmText: 'Reset',
      destructive: true,
    });
    if (confirmed) resetEdits();
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <Button title="Rotate 90°" icon="refresh" variant="secondary" small onPress={rotate} />
        <AppText variant="muted">Rotation: {rotation}°</AppText>
      </View>
      <AppText variant="label">Aspect ratio</AppText>
      <ChipGroup options={ASPECTS} value={aspectRatio} onChange={setAspectRatio} />
      <AppText variant="small">The photo is cropped around its centre to the chosen shape.</AppText>
      <Button title="Reset all edits" variant="ghost" small icon="trash-outline" onPress={() => void reset()} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
