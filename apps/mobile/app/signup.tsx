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
import { validateEmail, validateName, validateNewPassword } from '../src/utils/validation';

interface Errors {
  name?: string;
  email?: string;
  password?: string;
  confirm?: string;
}

export default function SignupScreen() {
  const router = useRouter();
  const signup = useAuthStore((state) => state.signup);
  // In the offline demo build the form comes filled in, so a click gets you through.
  const demo = process.env.EXPO_PUBLIC_DEMO === '1';
  const [name, setName] = useState(demo ? 'Jana Nováková' : '');
  const [email, setEmail] = useState(demo ? 'jana@example.com' : '');
  const [password, setPassword] = useState(demo ? 'demo-heslo-123' : '');
  const [confirm, setConfirm] = useState(demo ? 'demo-heslo-123' : '');
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    const next: Errors = {};
    const nameError = validateName(name);
    if (nameError) next.name = nameError;
    const emailError = validateEmail(email);
    if (emailError) next.email = emailError;
    const passwordError = validateNewPassword(password);
    if (passwordError) next.password = passwordError;
    if (!passwordError && confirm !== password) next.confirm = 'Passwords do not match.';
    setErrors(next);
    setServerError(null);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      await signup({ name: name.trim(), email: email.trim(), password });
      // Back to where the account was asked for (usually checkout); the photos made so far are kept.
      if (router.canGoBack()) router.back();
      else router.replace('/home');
    } catch (error) {
      setServerError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const goToLogin = () => {
    router.replace('/login');
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <AppText variant="title">Create your account</AppText>
        <AppText variant="muted">For payment and delivery. Your photos and designs come with you.</AppText>
      </View>
      {serverError ? (
        <Card>
          <AppText tone="danger">{serverError}</AppText>
        </Card>
      ) : null}
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        autoComplete="name"
        textContentType="name"
        error={errors.name}
        maxLength={100}
      />
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        error={errors.email}
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        error={errors.password}
        hint="At least 8 characters."
        maxLength={100}
      />
      <TextField
        label="Confirm password"
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        textContentType="newPassword"
        error={errors.confirm}
        maxLength={100}
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      <Button title="Create account" onPress={() => void submit()} loading={submitting} />
      <Button title="Already have an account? Sign in" variant="ghost" onPress={goToLogin} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center' },
  header: { gap: 6, marginBottom: 8 },
});
