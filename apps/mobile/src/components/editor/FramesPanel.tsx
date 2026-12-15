import { FRAME_STYLE_IDS, FRAME_STYLES, TEMPLATE_CATEGORIES } from '@snapprint/shared';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { MAX_OVERLAYS, useEditorStore } from '../../store/editor';
import { useTemplatesStore } from '../../store/templates';
import type { TemplateItem } from '../../types';
import { humanize } from '../../utils/format';
import { AppText } from '../AppText';
import { Button } from '../Button';
import { Card } from '../Card';
import { Chip } from '../Chip';
import { ChipGroup } from '../ChipGroup';
import { FilterSlider } from '../FilterSlider';
import { TemplateStrip } from './TemplateStrip';

const ALL = 'all';
const percent = (value: number) => `${Math.round(value * 100)}%`;

export function FramesPanel() {
  const overlays = useEditorStore((state) => state.editorState?.overlays) ?? [];
  const toggleOverlay = useEditorStore((state) => state.toggleOverlay);
  const updateOverlay = useEditorStore((state) => state.updateOverlay);
  const frames = useTemplatesStore((state) => state.frames.items);
  const frameStyle = useEditorStore((state) => state.editorState?.frameStyle ?? null);
  const setFrameStyle = useEditorStore((state) => state.setFrameStyle);
  const [category, setCategory] = useState<string>(ALL);

  const categoryOptions = useMemo(() => {
    const present = new Set((frames ?? []).map((frame) => frame.category));
    return [
      { value: ALL, label: 'All' },
      ...TEMPLATE_CATEGORIES.filter((c) => present.has(c)).map((c) => ({ value: c as string, label: humanize(c) })),
    ];
  }, [frames]);

  const selectedIds = useMemo(() => new Set(overlays.map((overlay) => overlay.templateId)), [overlays]);
  const nameOf = (templateId: string) => frames?.find((frame) => frame.id === templateId)?.name ?? 'Frame';

  const onSelect = (template: TemplateItem) => {
    if (toggleOverlay(template.id) === 'limit') {
      Alert.alert('Frame limit reached', `You can use up to ${MAX_OVERLAYS} frames. Remove one first.`);
    }
  };

  return (
    <View style={styles.wrapper}>
      <AppText variant="label">Fun frames</AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.styleRow}>
        <Chip label="None" selected={frameStyle === null} onPress={() => setFrameStyle(null)} />
        {FRAME_STYLE_IDS.map((id) => (
          <Chip key={id} label={FRAME_STYLES[id].name} selected={frameStyle === id} onPress={() => setFrameStyle(id)} />
        ))}
      </ScrollView>
      <AppText variant="small">
        {frameStyle ? FRAME_STYLES[frameStyle].description : 'Film, camcorder, story, neon and more. They fit any format, story included.'}
      </AppText>
      <AppText variant="label">Frames</AppText>
      {categoryOptions.length > 2 ? (
        <ChipGroup options={categoryOptions} value={category} onChange={setCategory} />
      ) : null}
      <TemplateStrip
        kind="frames"
        selectedIds={selectedIds}
        category={category === ALL ? null : category}
        onSelect={onSelect}
      />
      <AppText variant="small">Tap a frame to add or remove it (up to {MAX_OVERLAYS}).</AppText>
      {overlays.map((overlay) => (
        <Card key={overlay.templateId} style={styles.active}>
          <View style={styles.activeHeader}>
            <AppText variant="label" style={styles.flex} numberOfLines={1}>
              {nameOf(overlay.templateId)}
            </AppText>
            <Button title="Remove" variant="ghost" small onPress={() => toggleOverlay(overlay.templateId)} />
          </View>
          <FilterSlider
            label="Opacity"
            value={overlay.opacity}
            min={0.1}
            max={1}
            step={0.05}
            format={percent}
            onChange={(opacity) => updateOverlay(overlay.templateId, { opacity })}
          />
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 12 },
  styleRow: { gap: 8, paddingRight: 8 },
  flex: { flex: 1 },
  active: { gap: 8, padding: 12 },
  activeHeader: { flexDirection: 'row', alignItems: 'center' },
});
