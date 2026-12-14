import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet } from 'react-native';
import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { ChipGroup, type ChipOption } from '../src/components/ChipGroup';
import { Screen } from '../src/components/Screen';
import { TextField } from '../src/components/TextField';
import { APP_VERSION } from '../src/config/env';
import { errorMessage } from '../src/services/api';
import { useAuthStore } from '../src/store/auth';
import { ThemePreference, useSettingsStore } from '../src/store/settings';
import { useTheme } from '../src/theme';
import { confirmAsync } from '../src/utils/dialogs';
import { validateName } from '../src/utils/validation';

const THEME_OPTIONS: readonly ChipOption<ThemePreference>[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const START_OPTIONS: readonly ChipOption<'camera' | 'home'>[] = [
  { value: 'camera', label: 'Camera' },
  { value: 'home', label: 'Home screen' },
];

export default function SettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const updateName = useAuthStore((state) => state.updateName);
  const logout = useAuthStore((state) => state.logout);
  const isGuest = useAuthStore((state) => state.isGuest);
  const themePreference = useSettingsStore((state) => state.themePreference);
  const setThemePreference = useSettingsStore((state) => state.setThemePreference);
  const openCameraOnStart = useSettingsStore((state) => state.openCameraOnStart);
  const setOpenCameraOnStart = useSettingsStore((state) => state.setOpenCameraOnStart);
  const [name, setName] = useState(user?.name ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const nameChanged = name.trim() !== (user?.name ?? '');

  const saveName = async () => {
    const error = validateName(name);
    setNameError(error);
    if (error) return;
    setSaving(true);
    try {
      await updateName(name);
      Alert.alert('Saved', 'Your name has been updated.');
    } catch (err) {
      setNameError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const confirmLogout = async () => {
    const confirmed = await confirmAsync({
      title: 'Sign out?',
      message: 'You can keep taking photos; sign in again to see your designs and orders.',
      confirmText: 'Sign out',
      destructive: true,
    });
    if (!confirmed) return;
    setLoggingOut(true);
    // A fresh guest session starts, so the camera keeps working.
    await logout();
    setLoggingOut(false);
    if (router.canDismiss()) router.dismissAll();
    router.replace('/home');
  };

  return (
    <Screen>
      <Card style={styles.section}>
        <AppText variant="heading">Appearance</AppText>
        <ChipGroup options={THEME_OPTIONS} value={themePreference} onChange={setThemePreference} />
      </Card>

      <Card style={styles.section}>
        <AppText variant="heading">When the app opens</AppText>
        <ChipGroup options={START_OPTIONS} value={openCameraOnStart ? 'camera' : 'home'} onChange={(v) => setOpenCameraOnStart(v === 'camera')} />
      </Card>

      {isGuest ? (
        <Card style={styles.section}>
          <AppText variant="heading">Account</AppText>
          <AppText variant="muted">You are using SnapPrint without an account. You create one when you order.</AppText>
          <Button title="Create an account" small onPress={() => router.push('/signup')} />
          <Button title="Sign in" variant="ghost" small onPress={() => router.push('/login')} />
        </Card>
      ) : (
      <Card style={styles.section}>
        <AppText variant="heading">Profile</AppText>
        {user?.email ? <AppText variant="muted">{user.email}</AppText> : null}
        <TextField
          label="Name"
          value={name}
          onChangeText={setName}
          maxLength={100}
          autoComplete="name"
          error={nameError}
        />
        <Button title="Save name" small onPress={() => void saveName()} loading={saving} disabled={!nameChanged} />
      </Card>
      )}

      <Card onPress={() => router.push('/addresses')} style={styles.linkRow}>
        <Ionicons name="location-outline" size={22} color={colors.primary} />
        <AppText variant="label" style={styles.flex}>
          Shipping addresses
        </AppText>
        <Ionicons name="chevron-forward" size={20} color={colors.mutedText} />
      </Card>

      <Card onPress={() => router.push('/orders')} style={styles.linkRow}>
        <Ionicons name="cube-outline" size={22} color={colors.primary} />
        <AppText variant="label" style={styles.flex}>
          My orders
        </AppText>
        <Ionicons name="chevron-forward" size={20} color={colors.mutedText} />
      </Card>

      <Card onPress={() => router.push('/welcome')} style={styles.linkRow}>
        <Ionicons name="help-circle-outline" size={22} color={colors.primary} />
        <AppText variant="label" style={styles.flex}>
          How SnapPrint works
        </AppText>
        <Ionicons name="chevron-forward" size={20} color={colors.mutedText} />
      </Card>

      {!isGuest ? (
        <Button title="Sign out" variant="danger" icon="log-out-outline" onPress={() => void confirmLogout()} loading={loggingOut} />
      ) : null}
      <AppText variant="small" style={styles.version}>
        SnapPrint Pro {APP_VERSION}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: 12 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  version: { textAlign: 'center' },
});
