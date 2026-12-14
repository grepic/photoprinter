import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAuthStore } from '../store/auth';
import { useTheme } from '../theme';
import { AppText } from './AppText';
import { Button, IconName } from './Button';
import { Card } from './Card';
import { Screen } from './Screen';

interface GateProps {
  icon?: IconName;
  title: string;
  message: string;
}

/**
 * Shown to guests where an account is needed (checkout, addresses, orders). Sign-up and
 * sign-in come back to this screen, and the photos made as a guest stay with the account.
 */
export function AccountGate({ icon = 'person-circle-outline', title, message }: GateProps) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <Screen contentStyle={styles.content}>
      <Card style={styles.card}>
        <Ionicons name={icon} size={44} color={colors.primary} />
        <AppText variant="title" style={styles.center}>
          {title}
        </AppText>
        <AppText variant="muted" style={styles.center}>
          {message}
        </AppText>
        <View style={styles.points}>
          {[
            'Your photos and designs are already saved and stay with you.',
            'We need it for payment and the delivery address.',
            'Afterwards you can follow every order here.',
          ].map((line) => (
            <View key={line} style={styles.point}>
              <Ionicons name="checkmark-circle" size={18} color={colors.success} />
              <AppText style={styles.flex}>{line}</AppText>
            </View>
          ))}
        </View>
        <Button title="Create an account" icon="person-add-outline" onPress={() => router.push('/signup')} style={styles.full} />
        <Button title="I already have an account" variant="ghost" onPress={() => router.push('/login')} style={styles.full} />
      </Card>
    </Screen>
  );
}

/** Wraps a screen so guests see the account gate instead. */
export function requireAccount<P extends object>(Inner: ComponentType<P>, gate: GateProps) {
  function AccountRequired(props: P) {
    const isGuest = useAuthStore((state) => state.isGuest);
    return isGuest ? <AccountGate {...gate} /> : <Inner {...props} />;
  }
  return AccountRequired;
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center' },
  card: { alignItems: 'center', gap: 14, paddingVertical: 24 },
  center: { textAlign: 'center' },
  points: { alignSelf: 'stretch', gap: 8 },
  point: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  flex: { flex: 1 },
  full: { alignSelf: 'stretch' },
});
