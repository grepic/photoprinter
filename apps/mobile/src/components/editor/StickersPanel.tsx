import { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MAX_STICKERS, useEditorStore } from '../../store/editor';
import { useTemplatesStore } from '../../store/templates';
import { useTheme } from '../../theme';
import type { TemplateItem } from '../../types';
import { AppText } from '../AppText';
import { Button } from '../Button';
import { Card } from '../Card';
import { FilterSlider } from '../FilterSlider';
import { PositionControls } from './PositionControls';
import { TemplateStrip } from './TemplateStrip';

const percent = (value: number) => `${Math.round(value * 100)}%`;
const degrees = (value: number) => `${Math.round(value)}°`;

export function StickersPanel() {
  const { colors } = useTheme();
  const stickers = useEditorStore((state) => state.editorState?.stickers) ?? [];
  const addSticker = useEditorStore((state) => state.addSticker);
  const updateSticker = useEditorStore((state) => state.updateSticker);
  const removeSticker = useEditorStore((state) => state.removeSticker);
  const templates = useTemplatesStore((state) => state.stickers.items);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = stickers.find((sticker) => sticker.id === selectedId) ?? stickers[stickers.length - 1];
  const thumbnailOf = (templateId: string) => templates?.find((t) => t.id === templateId)?.thumbnailUrl;

  const onSelect = (template: TemplateItem) => {
    const id = addSticker(template.id);
    if (!id) {
      Alert.alert('Sticker limit reached', `You can add up to ${MAX_STICKERS} stickers.`);
      return;
    }
    setSelectedId(id);
  };

  return (
    <View style={styles.wrapper}>
      <TemplateStrip kind="stickers" onSelect={onSelect} />
      <AppText variant="small">Tap a sticker to add it to the centre of the photo.</AppText>

      {stickers.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.added}>
          {stickers.map((sticker, index) => {
            const thumbnail = thumbnailOf(sticker.templateId);
            const isSelected = sticker.id === selected?.id;
            return (
              <Pressable
                key={sticker.id}
                accessibilityRole="button"
                accessibilityLabel={`Sticker ${index + 1}`}
                accessibilityState={{ selected: isSelected }}
                onPress={() => setSelectedId(sticker.id)}
                style={[
                  styles.addedItem,
                  { borderColor: isSelected ? colors.primary : colors.border, backgroundColor: colors.card },
                ]}
              >
                {thumbnail ? (
                  <Image source={{ uri: thumbnail }} style={styles.addedThumb} resizeMode="contain" />
                ) : (
                  <AppText variant="label">{index + 1}</AppText>
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {selected ? (
        <Card style={styles.editor}>
          <FilterSlider
            label="Size"
            value={selected.scale}
            min={0.02}
            max={1}
            step={0.01}
            format={percent}
            onChange={(scale) => updateSticker(selected.id, { scale })}
          />
          <PositionControls x={selected.x} y={selected.y} onChange={(position) => updateSticker(selected.id, position)} />
          <FilterSlider
            label="Rotation"
            value={selected.rotation}
            min={-180}
            max={180}
            format={degrees}
            onChange={(rotation) => updateSticker(selected.id, { rotation: Math.round(rotation) })}
          />
          <Button
            title="Delete sticker"
            variant="danger"
            small
            icon="trash-outline"
            onPress={() => {
              removeSticker(selected.id);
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
  added: { gap: 8 },
  addedItem: {
    width: 52,
    height: 52,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  addedThumb: { width: '100%', height: '100%' },
  editor: { gap: 12, padding: 12 },
});
