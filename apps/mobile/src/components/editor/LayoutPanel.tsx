import { Ionicons } from '@expo/vector-icons';
import { EDITOR_LAYOUT_IDS, LAYOUTS, type EditorLayoutId } from '@snapprint/shared';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { demoSamplePhotos } from 'snapprint-demo';
import { errorMessage } from '../../services/api';
import { pickFromLibrary, takePhoto } from '../../services/media';
import { type LocalImage, uploadImage } from '../../services/upload';
import { useEditorStore } from '../../store/editor';
import { useTheme } from '../../theme';
import { AppText } from '../AppText';
import { Button } from '../Button';
import { Chip } from '../Chip';
import { ChipGroup, type ChipOption } from '../ChipGroup';

const SINGLE = 'single';
type Choice = EditorLayoutId | typeof SINGLE;

const GAPS: readonly ChipOption<number>[] = [
  { value: 0, label: 'No gap' },
  { value: 0.02, label: 'Thin' },
  { value: 0.05, label: 'Wide' },
];

const BACKGROUNDS = ['#ffffff', '#fdf6e3', '#fdf2f8', '#e0f2fe', '#dcfce7', '#111111'];

/** A small drawing of a layout's places, so the choice needs no pictures. */
function LayoutThumb({ id, selected }: { id: Choice; selected: boolean }) {
  const { colors } = useTheme();
  const aspect = id === SINGLE ? 0.8 : LAYOUTS[id].aspect;
  const height = 64;
  const width = Math.max(22, Math.round(height * aspect));
  const cells = id === SINGLE ? [{ x: 0, y: 0, width: 1, height: 1 }] : LAYOUTS[id].cells;
  const fill = selected ? colors.primary : colors.mutedText;
  return (
    <View style={[styles.thumb, { width, height, borderColor: selected ? colors.primary : colors.border }]}>
      {cells.map((cell, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: cell.x * (width - 4) + 3,
            top: cell.y * (height - 4) + 3,
            width: cell.width * (width - 4) - 2,
            height: cell.height * (height - 4) - 2,
            borderRadius: 2,
            backgroundColor: fill,
            opacity: 0.35 + (i % 2) * 0.2,
          }}
        />
      ))}
    </View>
  );
}

export function LayoutPanel() {
  const { colors } = useTheme();
  const layout = useEditorStore((state) => state.editorState?.layout);
  const photoUris = useEditorStore((state) => state.photoUris);
  const setLayout = useEditorStore((state) => state.setLayout);
  const setLayoutPhoto = useEditorStore((state) => state.setLayoutPhoto);
  const removeLayoutPhoto = useEditorStore((state) => state.removeLayoutPhoto);
  const updateLayout = useEditorStore((state) => state.updateLayout);
  const [uploading, setUploading] = useState(false);

  const current: Choice = layout?.id ?? SINGLE;
  const places = layout ? LAYOUTS[layout.id].cells.length : 1;
  const missing = layout ? places - layout.photos.length : 0;

  const addImages = async (images: LocalImage[]) => {
    if (!images.length) return;
    setUploading(true);
    try {
      let index = useEditorStore.getState().editorState?.layout?.photos.length ?? 1;
      for (const image of images) {
        const uploaded = await uploadImage(image);
        setLayoutPhoto(index, uploaded.originalKey, image.uri);
        index += 1;
      }
    } catch (error) {
      Alert.alert('Could not add the photo', errorMessage(error));
    } finally {
      setUploading(false);
    }
  };

  const fromLibrary = async () => {
    try {
      await addImages(await pickFromLibrary({ limit: missing }));
    } catch (error) {
      Alert.alert('Could not open your photos', errorMessage(error));
    }
  };

  const fromCamera = async () => {
    try {
      const photo = await takePhoto();
      if (photo) await addImages([photo]);
    } catch (error) {
      Alert.alert('Could not open the camera', errorMessage(error));
    }
  };

  const fromSamples = () => {
    const count = layout?.photos.length ?? 1;
    const picks = Array.from({ length: missing }, (_, i) => demoSamplePhotos[(count + i) % demoSamplePhotos.length]);
    void addImages(picks);
  };

  return (
    <View style={styles.wrapper}>
      <AppText variant="label">Layout</AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.layoutRow}>
        {([SINGLE, ...EDITOR_LAYOUT_IDS] as Choice[]).map((id) => {
          const selected = id === current;
          const name = id === SINGLE ? 'One photo' : LAYOUTS[id].name;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={name}
              accessibilityState={{ selected }}
              onPress={() => setLayout(id === SINGLE ? null : id)}
              style={styles.layoutOption}
            >
              <LayoutThumb id={id} selected={selected} />
              <AppText variant="small" tone={selected ? 'primary' : 'default'} numberOfLines={2} style={styles.layoutName}>
                {name}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      {layout ? (
        <>
          <AppText variant="label">
            Photos {layout.photos.length}/{places}
          </AppText>
          <View style={styles.slots}>
            {Array.from({ length: places }, (_, i) => {
              const key = layout.photos[i];
              const uri = key ? photoUris[key] : undefined;
              if (key) {
                return (
                  <View key={i} style={[styles.slot, { borderColor: colors.border, backgroundColor: colors.input }]}>
                    {uri ? (
                      <Image source={{ uri }} style={styles.slotImage} />
                    ) : (
                      <Ionicons name="image-outline" size={24} color={colors.mutedText} />
                    )}
                    <AppText variant="small" style={styles.slotNumber}>
                      {i + 1}
                    </AppText>
                    {layout.photos.length > 1 ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remove photo ${i + 1}`}
                        onPress={() => removeLayoutPhoto(i)}
                        style={styles.remove}
                      >
                        <Ionicons name="close" size={14} color="#ffffff" />
                      </Pressable>
                    ) : null}
                  </View>
                );
              }
              return (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  accessibilityLabel={`Add photo ${i + 1}`}
                  disabled={uploading}
                  onPress={() => (demoSamplePhotos.length ? fromSamples() : void fromLibrary())}
                  style={[styles.slot, styles.emptySlot, { borderColor: colors.primary }]}
                >
                  {uploading ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="add" size={26} color={colors.primary} />}
                </Pressable>
              );
            })}
          </View>
          {missing > 0 ? (
            <View style={styles.row}>
              <Button title="Choose photos" icon="images-outline" variant="secondary" small disabled={uploading} onPress={() => void fromLibrary()} />
              {Platform.OS !== 'web' ? (
                <Button title="Take photo" icon="camera-outline" variant="secondary" small disabled={uploading} onPress={() => void fromCamera()} />
              ) : null}
              {demoSamplePhotos.length ? (
                <Button title="Sample photos" icon="sparkles-outline" variant="secondary" small disabled={uploading} onPress={fromSamples} />
              ) : null}
            </View>
          ) : null}

          <AppText variant="label">Spacing</AppText>
          <ChipGroup options={GAPS} value={GAPS.find((g) => Math.abs(g.value - layout.gap) < 0.005)?.value ?? null} onChange={(gap) => updateLayout({ gap })} />
          <AppText variant="label">Background</AppText>
          <View style={styles.row}>
            {BACKGROUNDS.map((color) => {
              const selected = color === layout.background.toLowerCase();
              return (
                <Pressable
                  key={color}
                  accessibilityRole="button"
                  accessibilityLabel={`Background ${color}`}
                  accessibilityState={{ selected }}
                  onPress={() => updateLayout({ background: color })}
                  style={[
                    styles.swatch,
                    { backgroundColor: color, borderColor: selected ? colors.primary : colors.border, borderWidth: selected ? 3 : 1 },
                  ]}
                />
              );
            })}
          </View>
          <View style={styles.row}>
            <Chip label="Rounded corners" selected={layout.rounded} onPress={() => updateLayout({ rounded: !layout.rounded })} />
          </View>
        </>
      ) : (
        <AppText variant="small">Put two to four photos together: side by side, stacked, a grid or a photo booth strip.</AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  layoutRow: { gap: 14, paddingRight: 8 },
  layoutOption: { alignItems: 'center', width: 76, gap: 6 },
  layoutName: { textAlign: 'center' },
  thumb: { borderWidth: 2, borderRadius: 6 },
  slots: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  slot: {
    width: 68,
    height: 68,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  emptySlot: { borderStyle: 'dashed', borderWidth: 2 },
  slotImage: { width: '100%', height: '100%' },
  slotNumber: {
    position: 'absolute',
    left: 4,
    bottom: 3,
    color: '#ffffff',
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowRadius: 3,
  },
  remove: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: { width: 34, height: 34, borderRadius: 17 },
});
