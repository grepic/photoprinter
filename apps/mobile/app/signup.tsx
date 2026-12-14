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
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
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
      // Start a fresh history so "back" cannot return to the sign-in screens.
      if (router.canDismiss()) router.dismissAll();
      router.replace('/home');
    } catch (error) {
      setServerError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const goToLogin = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/login');
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <AppText variant="title">Create your account</AppText>
        <AppText variant="muted">Turn your photos into prints, posters, canvases and calendars.</AppText>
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
