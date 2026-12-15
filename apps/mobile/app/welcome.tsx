import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../src/components/AppText';
import { Button, IconName } from '../src/components/Button';
import { useSettingsStore } from '../src/store/settings';
import { useTheme } from '../src/theme';

interface Step {
  icon: IconName;
  title: string;
  text: string;
  /** What the step looks like in the app, drawn with icons. */
  sample: IconName[];
}

const STEPS: Step[] = [
  {
    icon: 'camera',
    title: 'Snap a photo',
    text: 'The app opens straight into the camera. Take a photo, or pick one from your library.',
    sample: ['images-outline', 'radio-button-on', 'camera-reverse-outline'],
  },
  {
    icon: 'color-wand',
    title: 'Make it yours',
    text: 'Add filters, fun frames, stickers and text. Make it a story, a post or a collage of up to four photos. No account needed.',
    sample: ['color-filter-outline', 'albums-outline', 'happy-outline', 'text-outline'],
  },
  {
    icon: 'cube',
    title: 'Order and follow it',
    text: 'Pick a print, canvas, poster or calendar. Only now we ask for an account, for payment and your address.',
    sample: ['card-outline', 'location-outline', 'airplane-outline'],
  },
  {
    icon: 'time',
    title: 'Everything in one place',
    text: 'Your account keeps your designs and every order, with its status and tracking from print to your door.',
    sample: ['brush-outline', 'construct-outline', 'home-outline'],
  },
];

/** The short tour shown on first launch; also reachable from the camera and home screens. */
export default function WelcomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);
  const onboardingSeen = useSettingsStore((state) => state.onboardingSeen);
  const setOnboardingSeen = useSettingsStore((state) => state.setOnboardingSeen);
  const openCameraOnStart = useSettingsStore((state) => state.openCameraOnStart);
  const last = page === STEPS.length - 1;

  const finish = () => {
    if (onboardingSeen && router.canGoBack()) {
      router.back();
      return;
    }
    setOnboardingSeen();
    router.replace(openCameraOnStart ? '/camera' : '/home');
  };

  const goTo = (index: number) => {
    scroller.current?.scrollTo({ x: index * width, animated: true });
    setPage(index);
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width));
    if (index !== page) setPage(index);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.header}>
        <AppText variant="label">SnapPrint Pro</AppText>
        {!last ? (
          <Pressable accessibilityRole="button" hitSlop={12} onPress={finish}>
            <AppText variant="label" style={{ color: colors.primary }}>
              Skip
            </AppText>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        onScroll={onScroll}
        scrollEventThrottle={64}
        style={styles.flex}
      >
        {STEPS.map((step, index) => (
          <View key={step.title} style={[styles.page, { width }]}>
            <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name={step.icon} size={64} color={colors.primary} />
            </View>
            <AppText variant="small" style={{ color: colors.primary }}>
              Step {index + 1} of {STEPS.length}
            </AppText>
            <AppText variant="title" style={styles.center}>
              {step.title}
            </AppText>
            <AppText variant="muted" style={[styles.center, styles.text]}>
              {step.text}
            </AppText>
            <View style={[styles.sample, { borderColor: colors.border, backgroundColor: colors.card }]}>
              {step.sample.map((icon) => (
                <Ionicons key={icon} name={icon} size={28} color={colors.text} />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.dots}>
        {STEPS.map((step, index) => (
          <Pressable
            key={step.title}
            accessibilityRole="button"
            accessibilityLabel={`Step ${index + 1}`}
            onPress={() => goTo(index)}
            hitSlop={8}
            style={[styles.dot, { backgroundColor: index === page ? colors.primary : colors.border }, index === page && styles.dotActive]}
          />
        ))}
      </View>
      <View style={styles.footer}>
        {last ? (
          <Button title={onboardingSeen ? 'Got it' : 'Start taking photos'} icon="camera-outline" onPress={finish} />
        ) : (
          <Button title="Next" icon="arrow-forward" onPress={() => goTo(page + 1)} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  page: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 14 },
  badge: { width: 140, height: 140, borderRadius: 70, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  center: { textAlign: 'center' },
  text: { maxWidth: 420 },
  sample: { flexDirection: 'row', gap: 22, paddingVertical: 14, paddingHorizontal: 22, borderRadius: 18, borderWidth: 1, marginTop: 8 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginVertical: 16 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotActive: { width: 22 },
  footer: { paddingHorizontal: 20 },
});
