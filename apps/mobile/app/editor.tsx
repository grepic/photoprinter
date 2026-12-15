import type { CreateDesignRequest } from '@snapprint/shared';
import { useRouter } from 'expo-router';
import { ReactElement, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { AdjustPanel } from '../src/components/editor/AdjustPanel';
import { CropPanel } from '../src/components/editor/CropPanel';
import { FramesPanel } from '../src/components/editor/FramesPanel';
import { LayoutPanel } from '../src/components/editor/LayoutPanel';
import { PresetsPanel } from '../src/components/editor/PresetsPanel';
import { StickersPanel } from '../src/components/editor/StickersPanel';
import { TextPanel } from '../src/components/editor/TextPanel';
import { EmptyView } from '../src/components/StateViews';
import { useDesignPreview } from '../src/hooks/useDesignPreview';
import api, { errorMessage } from '../src/services/api';
import { editorStateKey, missingLayoutPhotos, sanitizeEditorState, useEditorStore } from '../src/store/editor';
import { useTheme } from '../src/theme';
import type { CreatedDesign } from '../src/types';

type Tab = 'presets' | 'layout' | 'adjust' | 'frames' | 'stickers' | 'text' | 'crop';

const TABS: { key: Tab; label: string; panel: () => ReactElement }[] = [
  { key: 'presets', label: 'Presets', panel: () => <PresetsPanel /> },
  { key: 'frames', label: 'Frames', panel: () => <FramesPanel /> },
  { key: 'layout', label: 'Collage', panel: () => <LayoutPanel /> },
  { key: 'crop', label: 'Format', panel: () => <CropPanel /> },
  { key: 'adjust', label: 'Adjust', panel: () => <AdjustPanel /> },
  { key: 'stickers', label: 'Stickers', panel: () => <StickersPanel /> },
  { key: 'text', label: 'Text', panel: () => <TextPanel /> },
];

export default function EditorScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const hasState = useEditorStore((state) => state.editorState !== null);
  const markSaved = useEditorStore((state) => state.markSaved);
  const preview = useDesignPreview();
  const [tab, setTab] = useState<Tab>('presets');
  const [saving, setSaving] = useState(false);

  if (!hasState) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <EmptyView
          icon="image-outline"
          title="No photo selected"
          message="Take or choose a photo to start editing."
          actionTitle="Go to home"
          onAction={() => router.replace('/home')}
        />
      </View>
    );
  }

  const saveAndContinue = async () => {
    const { editorState, designId, savedKey } = useEditorStore.getState();
    if (!editorState) return;
    const missing = missingLayoutPhotos(editorState);
    if (missing > 0) {
      setTab('layout');
      Alert.alert('Add the rest of the photos', `The collage has ${missing} empty ${missing === 1 ? 'place' : 'places'}. Add photos or pick a smaller layout.`);
      return;
    }
    const key = editorStateKey(editorState);
    setSaving(true);
    try {
      // An unchanged design is reused; any change creates a new design.
      if (!designId || savedKey !== key) {
        const body: CreateDesignRequest = { editorState: sanitizeEditorState(editorState) };
        const response = await api.post<CreatedDesign>('/designs', body);
        markSaved(response.data.id, key);
      }
      router.push('/products');
    } catch (error) {
      Alert.alert('Could not save your design', errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const activeTab = TABS.find((item) => item.key === tab) ?? TABS[0];

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <View style={styles.previewArea}>
        {preview.uri ? (
          <Image source={{ uri: preview.uri }} style={styles.previewImage} resizeMode="contain" accessibilityLabel="Design preview" />
        ) : (
          <ActivityIndicator color="#ffffff" size="large" />
        )}
        {preview.loading ? (
          <View style={styles.previewBadge}>
            <ActivityIndicator color="#ffffff" size="small" />
            <AppText variant="small" style={styles.previewBadgeText}>
              Updating preview…
            </AppText>
          </View>
        ) : null}
        {preview.error ? (
          <Pressable accessibilityRole="button" onPress={preview.retry} style={[styles.previewBadge, styles.previewError]}>
            <AppText variant="small" style={styles.previewBadgeText} numberOfLines={2}>
              Preview failed: {preview.error} Tap to retry.
            </AppText>
          </Pressable>
        ) : null}
      </View>

      <View style={[styles.controls, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[styles.tabBar, { borderBottomColor: colors.border }]}
          contentContainerStyle={styles.tabBarContent}
        >
          {TABS.map((item) => {
            const active = item.key === tab;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setTab(item.key)}
                style={[styles.tab, active && { borderBottomColor: colors.primary }]}
              >
                <AppText variant="label" tone={active ? 'primary' : 'default'}>
                  {item.label}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
        <ScrollView style={styles.flex} contentContainerStyle={styles.panel} keyboardShouldPersistTaps="handled">
          {activeTab.panel()}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: 12 + insets.bottom, borderTopColor: colors.border }]}>
          <Button title="Next: choose product" icon="arrow-forward" onPress={() => void saveAndContinue()} loading={saving} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  previewArea: { flex: 1, backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  previewImage: { width: '100%', height: '100%' },
  previewBadge: {
    position: 'absolute',
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  previewError: { left: 10, right: 10, backgroundColor: 'rgba(185,28,28,0.85)', borderRadius: 12 },
  previewBadgeText: { color: '#ffffff' },
  controls: { flex: 1.25, borderTopWidth: StyleSheet.hairlineWidth },
  tabBar: { flexGrow: 0, borderBottomWidth: StyleSheet.hairlineWidth },
  tabBarContent: { paddingHorizontal: 8 },
  tab: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  panel: { padding: 16, gap: 12 },
  footer: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
});
