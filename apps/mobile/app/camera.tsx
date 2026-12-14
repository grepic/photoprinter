import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { demoSamplePhoto } from 'snapprint-demo';
import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { useStartWithPhoto } from '../src/hooks/useStartWithPhoto';
import { pickFromLibrary } from '../src/services/media';

/** Browsers without camera access (or inside a locked-down frame) get the library instead. */
const CAMERA_SUPPORTED =
  Platform.OS !== 'web' ||
  (typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && !!navigator.permissions?.query);

/**
 * The start screen: a full-screen camera. Take a photo (or pick one) and go straight to
 * the editor; no account is needed until checkout.
 */
export default function CameraScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions({ get: CAMERA_SUPPORTED });
  const [facing, setFacing] = useState<CameraType>('back');
  const [ready, setReady] = useState(false);
  const [unavailable, setUnavailable] = useState<string | null>(CAMERA_SUPPORTED ? null : 'No camera in this browser.');
  const [shooting, setShooting] = useState(false);
  const { startWith, uploading } = useStartWithPhoto();

  const fromLibrary = () => startWith(async () => (await pickFromLibrary({ limit: 1 }))[0] ?? null);

  const shoot = () =>
    startWith(async () => {
      if (!cameraRef.current || !ready) return null;
      setShooting(true);
      try {
        const picture = await cameraRef.current.takePictureAsync({ quality: 0.9 });
        return picture ? { uri: picture.uri, mimeType: 'image/jpeg', fileName: 'photo.jpg' } : null;
      } finally {
        setShooting(false);
      }
    });

  const goHome = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  };

  const cameraUsable = permission?.granted && !unavailable;
  const busy = uploading || shooting;

  return (
    <View style={styles.root}>
      {cameraUsable ? (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing={facing}
          onCameraReady={() => setReady(true)}
          onMountError={(e) => setUnavailable(e.message || 'The camera could not start.')}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.fallback]}>
          <Ionicons name="camera-outline" size={56} color="#ffffff" />
          <AppText variant="heading" style={styles.fallbackTitle}>
            {unavailable || (Platform.OS === 'web' && permission && !permission.canAskAgain)
              ? 'The camera is not available here'
              : 'Take a photo to print'}
          </AppText>
          <AppText style={styles.fallbackText}>
            {unavailable
              ? 'Choose a photo from your library instead.'
              : 'Allow the camera, or choose a photo you already have. You can edit it before ordering, no account needed.'}
          </AppText>
          <View style={styles.fallbackActions}>
            {!unavailable && permission && !permission.granted && permission.canAskAgain ? (
              <Button title="Allow camera" icon="camera-outline" onPress={() => void requestPermission().catch(() => setUnavailable('The camera could not start.'))} />
            ) : null}
            <Button title="Choose from library" icon="images-outline" variant="secondary" onPress={() => void fromLibrary()} />
            {demoSamplePhoto ? (
              <Button
                title="Use a sample photo"
                icon="sparkles-outline"
                variant="secondary"
                onPress={() => void startWith(async () => demoSamplePhoto)}
              />
            ) : null}
          </View>
        </View>
      )}

      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <RoundButton icon="grid-outline" label="My prints and account" onPress={goHome} />
        <AppText style={styles.brand}>SnapPrint</AppText>
        <RoundButton icon="help-circle-outline" label="How it works" onPress={() => router.push('/welcome')} />
      </View>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 20 }]}>
        <RoundButton icon="images-outline" label="Choose from library" onPress={() => void fromLibrary()} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Take photo"
          disabled={!cameraUsable || !ready || busy}
          onPress={() => void shoot()}
          style={({ pressed }) => [styles.shutter, (!cameraUsable || !ready) && styles.disabled, pressed && styles.pressed]}
        >
          <View style={styles.shutterInner} />
        </Pressable>
        <RoundButton
          icon="camera-reverse-outline"
          label="Switch camera"
          disabled={!cameraUsable}
          onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
        />
      </View>

      {busy ? (
        <View style={[StyleSheet.absoluteFill, styles.busy]}>
          <ActivityIndicator size="large" color="#ffffff" />
          <AppText style={styles.fallbackText}>{uploading ? 'Getting your photo ready…' : 'Taking photo…'}</AppText>
        </View>
      ) : null}
    </View>
  );
}

function RoundButton({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.round, disabled && styles.disabled, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={26} color="#ffffff" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  fallback: { alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12, backgroundColor: '#111827' },
  fallbackTitle: { color: '#ffffff', textAlign: 'center' },
  fallbackText: { color: '#d1d5db', textAlign: 'center' },
  fallbackActions: { gap: 10, alignSelf: 'stretch', maxWidth: 360, width: '100%', marginTop: 8 },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { color: '#ffffff', fontWeight: '700', fontSize: 17 },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 20,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  round: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  shutter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 5,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#ffffff' },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
  busy: { alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: 'rgba(0,0,0,0.6)' },
});
