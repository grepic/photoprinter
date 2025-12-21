import { useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Slider,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useEditorStore } from '../src/store/editor';
import { EDITOR_PRESETS } from '@snapprint/shared';

export default function EditorScreen() {
  const router = useRouter();
  const { editorState, updateFilters, applyPreset } = useEditorStore();
  const [activeTab, setActiveTab] = useState<'filters' | 'presets'>('presets');

  if (!editorState) {
    return null;
  }

  const handleNext = () => {
    router.push('/products');
  };

  return (
    <View style={styles.container}>
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: editorState.sourceImageKey }}
          style={styles.image}
          resizeMode="contain"
        />
      </View>

      <View style={styles.controls}>
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'presets' && styles.tabActive]}
            onPress={() => setActiveTab('presets')}
          >
            <Text style={[styles.tabText, activeTab === 'presets' && styles.tabTextActive]}>
              Presets
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'filters' && styles.tabActive]}
            onPress={() => setActiveTab('filters')}
          >
            <Text style={[styles.tabText, activeTab === 'filters' && styles.tabTextActive]}>
              Filters
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content}>
          {activeTab === 'presets' && (
            <View style={styles.presets}>
              {Object.keys(EDITOR_PRESETS).map((presetKey) => (
                <TouchableOpacity
                  key={presetKey}
                  style={[
                    styles.presetButton,
                    editorState.preset === presetKey && styles.presetButtonActive,
                  ]}
                  onPress={() => applyPreset(presetKey as any)}
                >
                  <Text
                    style={[
                      styles.presetButtonText,
                      editorState.preset === presetKey && styles.presetButtonTextActive,
                    ]}
                  >
                    {presetKey.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {activeTab === 'filters' && (
            <View style={styles.filters}>
              <FilterSlider
                label="Brightness"
                value={editorState.filters.brightness}
                onChange={(value) => updateFilters({ brightness: value })}
              />
              <FilterSlider
                label="Contrast"
                value={editorState.filters.contrast}
                onChange={(value) => updateFilters({ contrast: value })}
              />
              <FilterSlider
                label="Saturation"
                value={editorState.filters.saturation}
                onChange={(value) => updateFilters({ saturation: value })}
              />
              <FilterSlider
                label="Warmth"
                value={editorState.filters.warmth}
                onChange={(value) => updateFilters({ warmth: value })}
              />
              <FilterSlider
                label="Vignette"
                value={editorState.filters.vignette}
                min={0}
                max={100}
                onChange={(value) => updateFilters({ vignette: value })}
              />
              <FilterSlider
                label="Blur"
                value={editorState.filters.blur}
                min={0}
                max={100}
                onChange={(value) => updateFilters({ blur: value })}
              />
            </View>
          )}
        </ScrollView>

        <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
          <Text style={styles.nextButtonText}>Next: Select Product</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function FilterSlider({
  label,
  value,
  min = -100,
  max = 100,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}) {
  return (
    <View style={styles.filterSlider}>
      <View style={styles.filterHeader}>
        <Text style={styles.filterLabel}>{label}</Text>
        <Text style={styles.filterValue}>{Math.round(value)}</Text>
      </View>
      <Slider
        minimumValue={min}
        maximumValue={max}
        value={value}
        onValueChange={onChange}
        minimumTrackTintColor="#6366f1"
        maximumTrackTintColor="#d1d5db"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  imageContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  controls: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '50%',
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  tab: {
    flex: 1,
    padding: 15,
    alignItems: 'center',
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#6366f1',
  },
  tabText: {
    fontSize: 14,
    color: '#6b7280',
  },
  tabTextActive: {
    color: '#6366f1',
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  presetButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
    marginRight: 10,
    marginBottom: 10,
  },
  presetButtonActive: {
    backgroundColor: '#6366f1',
  },
  presetButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  presetButtonTextActive: {
    color: '#fff',
  },
  filters: {},
  filterSlider: {
    marginBottom: 20,
  },
  filterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  filterLabel: {
    fontSize: 14,
    color: '#374151',
  },
  filterValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6366f1',
  },
  nextButton: {
    backgroundColor: '#6366f1',
    padding: 15,
    margin: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  nextButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
