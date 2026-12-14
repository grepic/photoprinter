import { useEffect } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, View } from 'react-native';
import { TemplateKind, useTemplatesStore } from '../../store/templates';
import { useTheme } from '../../theme';
import type { TemplateItem } from '../../types';
import { AppText } from '../AppText';
import { ErrorView } from '../StateViews';

interface Props {
  kind: TemplateKind;
  selectedIds?: ReadonlySet<string>;
  /** Only show templates of this category. */
  category?: string | null;
  onSelect: (template: TemplateItem) => void;
}

/** Horizontal list of frame or sticker thumbnails. */
export function TemplateStrip({ kind, selectedIds, category, onSelect }: Props) {
  const { colors } = useTheme();
  const list = useTemplatesStore((state) => state[kind]);
  const load = useTemplatesStore((state) => state.load);

  useEffect(() => {
    void load(kind);
  }, [kind, load]);

  if (list.loading && !list.items) {
    return <ActivityIndicator color={colors.primary} style={styles.spinner} />;
  }
  if (list.error && !list.items) {
    return <ErrorView inline message={list.error} onRetry={() => void load(kind, true)} />;
  }
  const items = (list.items ?? []).filter((item) => !category || item.category === category);
  if (items.length === 0) {
    return <AppText variant="muted">{kind === 'frames' ? 'No frames available yet.' : 'No stickers available yet.'}</AppText>;
  }
  return (
    <FlatList
      horizontal
      data={items}
      keyExtractor={(item) => item.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.list}
      renderItem={({ item }) => {
        const selected = selectedIds?.has(item.id) ?? false;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.name}
            accessibilityState={{ selected }}
            onPress={() => onSelect(item)}
            style={styles.item}
          >
            <View
              style={[
                styles.thumbWrap,
                { borderColor: selected ? colors.primary : colors.border, backgroundColor: colors.card },
              ]}
            >
              <Image source={{ uri: item.thumbnailUrl }} style={styles.thumb} resizeMode="contain" />
            </View>
            <AppText variant="small" numberOfLines={1} style={styles.name}>
              {item.name}
            </AppText>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  spinner: { paddingVertical: 24 },
  list: { gap: 10, paddingVertical: 4 },
  item: { width: 76, gap: 4, alignItems: 'center' },
  thumbWrap: { width: 72, height: 72, borderRadius: 10, borderWidth: 2, overflow: 'hidden' },
  thumb: { width: '100%', height: '100%' },
  name: { maxWidth: 76 },
});
