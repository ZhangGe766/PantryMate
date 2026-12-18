import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Field, Notice, P, Screen } from './ui';
import { useI18n } from '../i18n';
import { EmailConfirmationRequired, useAuth } from '../lib/auth';

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { signIn, register, adapter } = useAuth();
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError(t.auth.invalidEmail);
    if (password.length < 8) return setError(t.auth.passwordShort);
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
        <Notice tone="warn">{t.auth.devNotice}</Notice>
      ) : null}
      <Field testID="auth-email" label={t.auth.email} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Field testID="auth-password" label={t.auth.password} value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'login' ? 'password' : 'new-password'} />
      {info ? <Notice tone="info">{info}</Notice> : null}
      {error ? <P className="text-expired">{error}</P> : null}
      <Button testID="auth-submit" title={mode === 'login' ? t.auth.submitLogin : t.auth.submitRegister} onPress={submit} loading={busy} />
      <Button
        title={mode === 'login' ? t.auth.toRegister : t.auth.toLogin}
        variant="ghost"
        onPress={() => router.replace(mode === 'login' ? '/register' : '/login')}
      />
    </Screen>
  );
}
