import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { AppText } from './AppText';
import { Button, IconName } from './Button';

export function LoadingView({ message }: { message?: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: colors.background }]}>
      <ActivityIndicator size="large" color={colors.primary} />
      {message ? <AppText variant="muted">{message}</AppText> : null}
    </View>
  );
}

interface ErrorProps {
  message: string;
  onRetry?: () => void;
  /** Render inline (inside a scroll view) instead of filling the screen. */
  inline?: boolean;
}

export function ErrorView({ message, onRetry, inline = false }: ErrorProps) {
  const { colors } = useTheme();
  return (
    <View style={[inline ? styles.inline : styles.center, !inline && { backgroundColor: colors.background }]}>
      <Ionicons name="cloud-offline-outline" size={inline ? 28 : 44} color={colors.danger} />
      <AppText variant="muted" style={styles.text}>
        {message}
      </AppText>
      {onRetry ? <Button title="Try again" variant="secondary" small onPress={onRetry} /> : null}
    </View>
  );
}

interface EmptyProps {
  icon: IconName;
  title: string;
  message?: string;
  actionTitle?: string;
  onAction?: () => void;
}

export function EmptyView({ icon, title, message, actionTitle, onAction }: EmptyProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.inline}>
      <Ionicons name={icon} size={40} color={colors.mutedText} />
      <AppText variant="heading" style={styles.text}>
        {title}
      </AppText>
      {message ? (
        <AppText variant="muted" style={styles.text}>
          {message}
        </AppText>
      ) : null}
      {actionTitle && onAction ? <Button title={actionTitle} onPress={onAction} small /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  inline: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 16, gap: 10 },
  text: { textAlign: 'center' },
});
