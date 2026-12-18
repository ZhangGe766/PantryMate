import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Field, Notice, P, Screen } from './ui';
import { EmailConfirmationRequired, useAuth } from '../lib/auth';

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { signIn, register, adapter } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await (mode === 'login' ? signIn(email, password) : register(email, password));
      router.replace(mode === 'register' ? '/settings/diet?onboarding=1' : '/(tabs)');
    } catch (e) {
      if (e instanceof EmailConfirmationRequired) setInfo(e.message);
      else setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      {adapter.mode === 'dev' ? (
        <Notice tone="warn">Development sign-in: the secure account service is not connected yet. Your password is not checked or stored. Do not use real personal data.</Notice>
      ) : null}
      <Field testID="auth-email" label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Field testID="auth-password" label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'login' ? 'password' : 'new-password'} />
      {info ? <Notice tone="info">{info}</Notice> : null}
      {error ? <P className="text-expired">{error}</P> : null}
      <Button testID="auth-submit" title={mode === 'login' ? 'Log in' : 'Create account'} onPress={submit} loading={busy} />
      <Button
        title={mode === 'login' ? 'New here? Create an account' : 'Already have an account? Log in'}
        variant="ghost"
        onPress={() => router.replace(mode === 'login' ? '/register' : '/login')}
      />
    </Screen>
  );
}
