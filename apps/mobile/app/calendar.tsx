import type { CalendarTheme, CreateDesignRequest } from '@snapprint/shared';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { ChipGroup, type ChipOption } from '../src/components/ChipGroup';
import { Screen } from '../src/components/Screen';
import { Stepper } from '../src/components/Stepper';
import { TextField } from '../src/components/TextField';
import api, { errorMessage } from '../src/services/api';
import { pickFromLibrary, takePhoto } from '../src/services/media';
import { LocalImage, uploadImage } from '../src/services/upload';
import {
  CALENDAR_MAX_PHOTOS,
  CAPTION_MAX_LENGTH,
  COVER_TITLE_MAX_LENGTH,
  CalendarLocale,
  useCalendarStore,
} from '../src/store/calendar';
import { createInitialEditorState } from '../src/store/editor';
import { useTheme } from '../src/theme';
import type { CreatedDesign } from '../src/types';
import { MONTH_NAMES } from '../src/utils/format';

const MONTH_OPTIONS: readonly ChipOption<number>[] = MONTH_NAMES.map((name, index) => ({
  value: index + 1,
  label: name.slice(0, 3),
}));

const THEME_OPTIONS: readonly ChipOption<CalendarTheme>[] = [
  { value: 'modern', label: 'Modern' },
  { value: 'classic', label: 'Classic' },
  { value: 'minimalist', label: 'Minimalist' },
  { value: 'colorful', label: 'Colorful' },
];

const LOCALE_OPTIONS: readonly ChipOption<CalendarLocale>[] = [
  { value: 'en', label: 'English' },
  { value: 'cs', label: 'Čeština' },
];

const CURRENT_YEAR = new Date().getFullYear();
const MAX_YEAR = CURRENT_YEAR + 3;

/** "March 2027" for the n-th month of a calendar starting at startMonth/startYear. */
function monthLabel(startMonth: number, startYear: number, offset: number): string {
  const index = startMonth - 1 + offset;
  return `${MONTH_NAMES[index % 12]} ${startYear + Math.floor(index / 12)}`;
}

export default function CalendarScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const calendar = useCalendarStore();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [showCaptions, setShowCaptions] = useState(false);
  const [creating, setCreating] = useState(false);

  const remaining = CALENDAR_MAX_PHOTOS - calendar.photos.length;
  const uploading = progress !== null;

  const uploadAll = async (images: LocalImage[]) => {
    if (images.length === 0) return;
    setProgress({ done: 0, total: images.length });
    try {
      for (let i = 0; i < images.length; i += 1) {
        const uploaded = await uploadImage(images[i]);
        calendar.addPhotos([{ key: uploaded.originalKey, localUri: images[i].uri }]);
        setProgress({ done: i + 1, total: images.length });
      }
    } catch (error) {
      Alert.alert('Upload failed', errorMessage(error));
    } finally {
      setProgress(null);
    }
  };

  const addFromLibrary = async () => {
    try {
      await uploadAll(await pickFromLibrary({ limit: remaining }));
    } catch (error) {
      Alert.alert('Could not add photos', errorMessage(error));
    }
  };

  const addFromCamera = async () => {
    try {
      const photo = await takePhoto();
      if (photo) await uploadAll([photo]);
    } catch (error) {
      Alert.alert('Could not add the photo', errorMessage(error));
    }
  };

  const next = async () => {
    const cover = calendar.photos[0];
    if (!cover) return;
    setCreating(true);
    try {
      // The order's design is the cover photo with a neutral editor state.
      if (!calendar.coverDesign || calendar.coverDesign.photoKey !== cover.key) {
        const body: CreateDesignRequest = { editorState: createInitialEditorState(cover.key) };
        const response = await api.post<CreatedDesign>('/designs', body);
        calendar.setCoverDesign({ id: response.data.id, photoKey: cover.key });
      }
      router.push({ pathname: '/products', params: { type: 'calendar', calendar: '1' } });
    } catch (error) {
      Alert.alert('Could not prepare your calendar', errorMessage(error));
    } finally {
      setCreating(false);
    }
  };

  return (
    <Screen
      footer={
        <Button
          title="Next: choose a calendar"
          icon="arrow-forward"
          onPress={() => void next()}
          loading={creating}
          disabled={calendar.photos.length === 0 || uploading}
        />
      }
    >
      <Card style={styles.section}>
        <View style={styles.row}>
          <AppText variant="heading">Photos</AppText>
          <AppText variant="muted">
            {calendar.photos.length}/{CALENDAR_MAX_PHOTOS}
          </AppText>
        </View>
        <AppText variant="small">
          One photo per month, in this order. The first photo is also the cover. With fewer than 12 photos, they repeat.
        </AppText>
        {calendar.photos.length > 0 ? (
          <View style={styles.grid}>
            {calendar.photos.map((photo, index) => (
              <View key={`${photo.key}-${index}`} style={styles.photo}>
                <Image source={{ uri: photo.localUri }} style={[styles.photoImage, { borderColor: colors.border }]} />
                <AppText variant="small" numberOfLines={1}>
                  {index === 0 ? 'Cover · ' : ''}
                  {MONTH_NAMES[(calendar.startMonth - 1 + index) % 12].slice(0, 3)}
                </AppText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove photo ${index + 1}`}
                  hitSlop={8}
                  onPress={() => calendar.removePhoto(index)}
                  disabled={uploading}
                  style={styles.remove}
                >
                  <Ionicons name="close-circle" size={24} color={colors.danger} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
        {uploading && progress ? (
          <View style={styles.progress}>
            <ActivityIndicator color={colors.primary} />
            <AppText variant="muted">
              Uploading {Math.min(progress.done + 1, progress.total)} of {progress.total}…
            </AppText>
          </View>
        ) : remaining > 0 ? (
          <View style={styles.actions}>
            <Button title="Add photos" icon="images-outline" small onPress={() => void addFromLibrary()} />
            <Button title="Take photo" icon="camera-outline" variant="secondary" small onPress={() => void addFromCamera()} />
          </View>
        ) : null}
      </Card>

      <Card style={styles.section}>
        <AppText variant="heading">Start month</AppText>
        <ChipGroup
          options={MONTH_OPTIONS}
          value={calendar.startMonth}
          onChange={(month) => calendar.setStart(month, calendar.startYear)}
        />
        <View style={styles.row}>
          <AppText variant="label">Year</AppText>
          <Stepper
            value={calendar.startYear}
            min={Math.min(CURRENT_YEAR, calendar.startYear)}
            max={MAX_YEAR}
            onChange={(year) => calendar.setStart(calendar.startMonth, year)}
            accessibilityLabel="start year"
          />
        </View>
        <AppText variant="small">
          {monthLabel(calendar.startMonth, calendar.startYear, 0)} – {monthLabel(calendar.startMonth, calendar.startYear, 11)}
        </AppText>
      </Card>

      <Card style={styles.section}>
        <AppText variant="heading">Style</AppText>
        <ChipGroup options={THEME_OPTIONS} value={calendar.theme} onChange={calendar.setTheme} />
        <AppText variant="label">Language of month and day names</AppText>
        <ChipGroup options={LOCALE_OPTIONS} value={calendar.locale} onChange={calendar.setLocale} />
        <TextField
          label="Cover title (optional)"
          placeholder="e.g. Our year"
          value={calendar.coverTitle}
          onChangeText={calendar.setCoverTitle}
          maxLength={COVER_TITLE_MAX_LENGTH}
        />
      </Card>

      <Card style={styles.section}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showCaptions }}
          onPress={() => setShowCaptions((value) => !value)}
          style={styles.row}
        >
          <AppText variant="heading">Month captions (optional)</AppText>
          <Ionicons name={showCaptions ? 'chevron-up' : 'chevron-down'} size={20} color={colors.mutedText} />
        </Pressable>
        {showCaptions
          ? calendar.captions.map((caption, index) => (
              <TextField
                key={index}
                label={monthLabel(calendar.startMonth, calendar.startYear, index)}
                value={caption}
                onChangeText={(text) => calendar.setCaption(index, text)}
                maxLength={CAPTION_MAX_LENGTH}
              />
            ))
          : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photo: { width: 96, gap: 4 },
  photoImage: { width: 96, height: 96, borderRadius: 10, borderWidth: 1 },
  remove: { position: 'absolute', top: -8, right: -8 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
});
