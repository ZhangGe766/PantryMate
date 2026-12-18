import { type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n } from '../i18n';
import type { Urgency } from '../lib/types';

export function Screen({ children, scroll = true, edges }: { children: ReactNode; scroll?: boolean; edges?: ('top' | 'bottom')[] }) {
  const body = <View className="gap-4 p-4 pb-10">{children}</View>;
  return (
    <SafeAreaView edges={edges ?? []} className="flex-1 bg-white">
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled">{body}</ScrollView> : <View className="flex-1">{body}</View>}
    </SafeAreaView>
  );
}

export function H1({ children }: { children: ReactNode }) {
  return <Text className="text-2xl font-bold text-ink">{children}</Text>;
}
export function H2({ children }: { children: ReactNode }) {
  return <Text className="text-lg font-semibold text-ink">{children}</Text>;
}
export function P({ children, muted, className = '' }: { children: ReactNode; muted?: boolean; className?: string }) {
  return <Text className={`text-base ${muted ? 'text-ink-muted' : 'text-ink'} ${className}`}>{children}</Text>;
}

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
const BTN: Record<Variant, string> = {
  primary: 'bg-brand',
  secondary: 'bg-brand-light',
  danger: 'bg-expired-bg',
  ghost: 'bg-transparent',
};
const BTN_TEXT: Record<Variant, string> = {
  primary: 'text-white',
  secondary: 'text-brand-dark',
  danger: 'text-expired',
  ghost: 'text-brand',
};

export function Button({
  title, onPress, variant = 'primary', disabled, loading, testID,
}: { title: string; onPress: () => void; variant?: Variant; disabled?: boolean; loading?: boolean; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      disabled={disabled || loading}
      className={`min-h-12 flex-row items-center justify-center rounded-xl px-4 py-3 ${BTN[variant]} ${disabled ? 'opacity-50' : ''}`}
    >
      {loading ? <ActivityIndicator color={variant === 'primary' ? '#fff' : '#2F7D4F'} /> : <Text className={`text-base font-semibold ${BTN_TEXT[variant]}`}>{title}</Text>}
    </Pressable>
  );
}

export function Card({ children, onPress, className = '', testID }: { children: ReactNode; onPress?: () => void; className?: string; testID?: string }) {
  const cls = `rounded-2xl border border-gray-200 bg-white p-4 ${className}`;
  return onPress ? (
    <Pressable testID={testID} onPress={onPress} className={`${cls} active:bg-gray-50`}>
      {children}
    </Pressable>
  ) : (
    <View testID={testID} className={cls}>{children}</View>
  );
}

export function Chip({ label, selected, onPress, testID }: { label: string; selected?: boolean; onPress?: () => void; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!selected }}
      onPress={onPress}
      className={`rounded-full border px-3 py-2 ${selected ? 'border-brand bg-brand' : 'border-gray-300 bg-white'}`}
    >
      <Text className={selected ? 'font-medium text-white' : 'text-ink'}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <View className="flex-row flex-wrap gap-2">{children}</View>;
}

export function Field({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  return (
    <View className="gap-1">
      <Text className="text-sm font-medium text-ink-muted">{label}</Text>
      <TextInput
        placeholderTextColor="#9AA5B1"
        className={`min-h-12 rounded-xl border px-3 text-base text-ink ${error ? 'border-expired' : 'border-gray-300'}`}
        {...props}
      />
      {error ? <Text className="text-sm text-expired">{error}</Text> : null}
    </View>
  );
}

const BADGE: Record<Urgency, string> = {
  expired: 'bg-expired-bg text-expired',
  expiring_soon: 'bg-soon-bg text-soon',
  fresh: 'bg-fresh-bg text-fresh',
  no_date: 'bg-gray-100 text-ink-muted',
};
const ICON: Record<Urgency, string> = { expired: '✕', expiring_soon: '!', fresh: '✓', no_date: '?' };

/** Colour + icon + text, so status is readable without relying on colour alone. */
export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  const { t } = useI18n();
  const [bg, fg] = BADGE[urgency].split(' ');
  return (
    <View className={`flex-row items-center gap-1 self-start rounded-full px-2 py-1 ${bg}`}>
      <Text className={`text-xs font-bold ${fg}`}>{ICON[urgency]}</Text>
      <Text className={`text-xs font-semibold ${fg}`}>{t.urgency[urgency]}</Text>
    </View>
  );
}

export function DaysLeft({ daysLeft, urgency }: { daysLeft: number | null; urgency: Urgency }) {
  const { t } = useI18n();
  const color = urgency === 'expired' ? 'text-expired' : urgency === 'expiring_soon' ? 'text-soon' : 'text-ink-muted';
  return <Text className={`text-sm ${color}`}>{t.daysLeft(daysLeft)}</Text>;
}

export function Loading({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <View className="items-center gap-2 py-10">
      <ActivityIndicator color="#2F7D4F" />
      <Text className="text-ink-muted">{label ?? t.common.loading}</Text>
    </View>
  );
}

export function Empty({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <View className="items-center gap-2 rounded-2xl bg-gray-50 p-6">
      <Text className="text-base font-semibold text-ink">{title}</Text>
      {body ? <Text className="text-center text-ink-muted">{body}</Text> : null}
      {action}
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <View className="gap-2 rounded-2xl bg-expired-bg p-4">
      <Text className="text-expired">{message}</Text>
      {onRetry ? <Button title={t.common.tryAgain} variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  return (
    <View className={`rounded-xl p-3 ${tone === 'warn' ? 'bg-soon-bg' : 'bg-brand-light'}`}>
      <Text className={tone === 'warn' ? 'text-soon' : 'text-brand-dark'}>{children}</Text>
    </View>
  );
}

/** Shown wherever AI output is mock data so it can never be mistaken for real results. */
export function DemoAiBanner({ source }: { source?: 'gemini' | 'claude' | 'mock' }) {
  const { t } = useI18n();
  if (source !== 'mock') return null;
  return <Notice tone="warn">{t.safety.demoAi}</Notice>;
}

export function FoodCheckNote() {
  const { t } = useI18n();
  return <P muted className="text-sm">{t.safety.foodCheck}</P>;
}

export function Stepper({ value, onChange, step = 1, min = 0, max = 999, testID }: { value: number; onChange: (n: number) => void; step?: number; min?: number; max?: number; testID?: string }) {
  const { t } = useI18n();
  const fmt = (n: number) => String(Math.round(n * 100) / 100);
  return (
    <View className="flex-row items-center gap-3" testID={testID}>
      <Pressable accessibilityLabel={t.common.decrease} onPress={() => onChange(Math.max(min, value - step))} className="h-11 w-11 items-center justify-center rounded-full bg-gray-100">
        <Text className="text-xl text-ink">−</Text>
      </Pressable>
      <Text className="min-w-10 text-center text-lg font-semibold text-ink">{fmt(value)}</Text>
      <Pressable accessibilityLabel={t.common.increase} onPress={() => onChange(Math.min(max, value + step))} className="h-11 w-11 items-center justify-center rounded-full bg-gray-100">
        <Text className="text-xl text-ink">+</Text>
      </Pressable>
    </View>
  );
}
