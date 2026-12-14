import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { Screen } from '../src/components/Screen';
import { TextField } from '../src/components/TextField';
import { errorMessage } from '../src/services/api';
import { useAuthStore } from '../src/store/auth';
import { validateEmail } from '../src/utils/validation';

interface Errors {
  email?: string;
  password?: string;
}

export default function LoginScreen() {
  const router = useRouter();
  const login = useAuthStore((state) => state.login);
  // In the offline demo build the form comes filled in, so a click gets you inside.
  const demo = process.env.EXPO_PUBLIC_DEMO === '1';
  const [email, setEmail] = useState(demo ? 'jana@example.com' : '');
  const [password, setPassword] = useState(demo ? 'demo-heslo' : '');
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    const next: Errors = {};
    const emailError = validateEmail(email);
    if (emailError) next.email = emailError;
    if (!password) next.password = 'Password is required.';
    setErrors(next);
    setServerError(null);
    if (next.email || next.password) return;

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      // Back to where the account was asked for (checkout, account); the photos made so far are kept.
      if (router.canGoBack()) router.back();
      else router.replace('/home');
    } catch (error) {
      setServerError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <AppText variant="title">Welcome back</AppText>
        <AppText variant="muted">Sign in to order. The photos you edited stay with you.</AppText>
      </View>
      {serverError ? (
        <Card>
          <AppText tone="danger">{serverError}</AppText>
        </Card>
      ) : null}
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        error={errors.email}
        returnKeyType="next"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        error={errors.password}
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      <Button title="Sign in" onPress={() => void submit()} loading={submitting} />
      <Button title="New here? Create an account" variant="ghost" onPress={() => router.replace('/signup')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center' },
  header: { gap: 6, marginBottom: 8 },
});
