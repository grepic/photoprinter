import type { EditorFontFamily } from '@snapprint/shared';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
import { MAX_TEXTS, useEditorStore } from '../../store/editor';
import { useTheme } from '../../theme';
import { AppText } from '../AppText';
import { Button } from '../Button';
import { Card } from '../Card';
import { Chip } from '../Chip';
import { ChipGroup, type ChipOption } from '../ChipGroup';
import { FilterSlider } from '../FilterSlider';
import { TextField } from '../TextField';
import { PositionControls } from './PositionControls';

const TEXT_MAX_LENGTH = 200;

const COLORS = ['#FFFFFF', '#000000', '#6366F1', '#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#EC4899'];

const FONTS: readonly ChipOption<EditorFontFamily>[] = [
  { value: 'sans', label: 'Sans' },
  { value: 'serif', label: 'Serif' },
  { value: 'mono', label: 'Mono' },
  { value: 'script', label: 'Script' },
];

const degrees = (value: number) => `${Math.round(value)}°`;

export function TextPanel() {
  const { colors } = useTheme();
  const texts = useEditorStore((state) => state.editorState?.texts) ?? [];
  const addText = useEditorStore((state) => state.addText);
  const updateText = useEditorStore((state) => state.updateText);
  const removeText = useEditorStore((state) => state.removeText);
  const [draft, setDraft] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = texts.find((text) => text.id === selectedId) ?? texts[texts.length - 1];

  const add = () => {
    const value = draft.trim();
    if (!value) return;
    const id = addText(value, COLORS[0]);
    if (!id) {
      Alert.alert('Text limit reached', `You can add up to ${MAX_TEXTS} texts.`);
      return;
    }
    setDraft('');
    setSelectedId(id);
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.addRow}>
        <View style={styles.flex}>
          <TextField
            label="Add text"
            placeholder="e.g. Summer 2026"
            value={draft}
            onChangeText={setDraft}
            maxLength={TEXT_MAX_LENGTH}
            returnKeyType="done"
            onSubmitEditing={add}
          />
        </View>
        <Button title="Add" small onPress={add} disabled={!draft.trim()} style={styles.addButton} />
      </View>

      {texts.length > 0 ? (
        <View style={styles.chips}>
          {texts.map((text) => (
            <Chip
              key={text.id}
              label={text.text.trim() ? text.text.slice(0, 18) : '(empty)'}
              selected={text.id === selected?.id}
              onPress={() => setSelectedId(text.id)}
            />
          ))}
        </View>
      ) : null}

      {selected ? (
        <Card style={styles.editor}>
          <TextField
            label="Text"
            value={selected.text}
            onChangeText={(value) => updateText(selected.id, { text: value })}
            maxLength={TEXT_MAX_LENGTH}
            error={selected.text.trim() ? null : 'Empty texts are not printed.'}
          />
          <AppText variant="label">Colour</AppText>
          <View style={styles.swatches}>
            {COLORS.map((color) => {
              const active = selected.color.toUpperCase() === color;
              return (
                <Pressable
                  key={color}
                  accessibilityRole="button"
                  accessibilityLabel={`Colour ${color}`}
                  accessibilityState={{ selected: active }}
                  onPress={() => updateText(selected.id, { color })}
                  style={[
                    styles.swatch,
                    { backgroundColor: color, borderColor: active ? colors.primary : colors.border },
                    active && styles.swatchActive,
                  ]}
                />
              );
            })}
          </View>
          <AppText variant="label">Font</AppText>
          <ChipGroup
            options={FONTS}
            value={selected.fontFamily}
            onChange={(fontFamily) => updateText(selected.id, { fontFamily })}
          />
          <FilterSlider
            label="Size"
            value={selected.fontSize}
            min={1}
            max={30}
            onChange={(fontSize) => updateText(selected.id, { fontSize: Math.round(fontSize) })}
          />
          <PositionControls x={selected.x} y={selected.y} onChange={(position) => updateText(selected.id, position)} />
          <FilterSlider
            label="Rotation"
            value={selected.rotation}
            min={-180}
            max={180}
            format={degrees}
            onChange={(rotation) => updateText(selected.id, { rotation: Math.round(rotation) })}
          />
          <View style={styles.switchRow}>
            <AppText variant="label">Shadow</AppText>
            <Switch
              value={selected.shadow}
              onValueChange={(shadow) => updateText(selected.id, { shadow })}
              trackColor={{ true: colors.primary, false: colors.border }}
            />
          </View>
          <Button
            title="Delete text"
            variant="danger"
            small
            icon="trash-outline"
            onPress={() => {
              removeText(selected.id);
              setSelectedId(null);
            }}
          />
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 12 },
  flex: { flex: 1 },
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  addButton: { minHeight: 48 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  editor: { gap: 12, padding: 12 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { width: 32, height: 32, borderRadius: 16, borderWidth: 2 },
  swatchActive: { borderWidth: 3 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
