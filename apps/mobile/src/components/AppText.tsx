import { StyleSheet, Text, TextProps } from 'react-native';
import { useTheme } from '../theme';

type Variant = 'title' | 'heading' | 'body' | 'muted' | 'label' | 'small';
type Tone = 'default' | 'primary' | 'danger' | 'success';

interface Props extends TextProps {
  variant?: Variant;
  tone?: Tone;
}

export function AppText({ variant = 'body', tone = 'default', style, ...rest }: Props) {
  const { colors } = useTheme();
  const toneColor =
    tone === 'primary'
      ? colors.primary
      : tone === 'danger'
        ? colors.danger
        : tone === 'success'
          ? colors.success
          : variant === 'muted' || variant === 'small'
            ? colors.mutedText
            : colors.text;
  return <Text style={[styles[variant], { color: toneColor }, style]} {...rest} />;
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '700' },
  heading: { fontSize: 18, fontWeight: '700' },
  body: { fontSize: 15 },
  muted: { fontSize: 14 },
  label: { fontSize: 14, fontWeight: '600' },
  small: { fontSize: 12 },
});
