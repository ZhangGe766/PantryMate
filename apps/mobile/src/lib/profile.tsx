import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getLocale } from '../i18n/core';
import { resyncAll, type PermissionState, type ResyncResult, getPermission } from '../notifications/scheduler';
import type { ReminderSettings } from '../notifications/plan';
import { api } from './api';
import { useAuth } from './auth';
import { deviceTimeZone } from './dates';
import type { Profile } from './types';

const DEFAULT: Profile = {
  displayName: '', allergies: [], diets: [], timezone: deviceTimeZone(), notifyLeadDays: 3, notifyOnExpiryDay: true, notifyHour: 9,
};

/** Reminder settings from the profile; the text language is the UI language in use now. */
export const reminderSettings = (p: Profile): ReminderSettings => ({ leadDays: p.notifyLeadDays, onExpiryDay: p.notifyOnExpiryDay, hour: p.notifyHour, locale: getLocale() });

interface ProfileState {
  profile: Profile;
  loaded: boolean;
  error: string | null;
  permission: PermissionState;
  refreshPermission(): Promise<void>;
  save(patch: Partial<Profile>): Promise<Profile>;
  resyncReminders(p?: Profile): Promise<ResyncResult | null>;
}

const Ctx = createContext<ProfileState | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const [profile, setProfile] = useState<Profile>(DEFAULT);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permission, setPermission] = useState<PermissionState>('undetermined');

  const refreshPermission = useCallback(async () => {
    setPermission(await getPermission().catch(() => 'undetermined' as const));
  }, []);

  const resyncReminders = useCallback(async (p?: Profile) => {
    try {
      const dash = await api.listItems({ status: 'active' });
      return await resyncAll(dash.items, reminderSettings(p ?? profile));
    } catch {
      return null;
    }
  }, [profile]);

  useEffect(() => {
    if (!session) {
      setLoaded(false);
      return;
    }
    (async () => {
      try {
        let p = await api.getProfile();
        // keep the server's "today" in the phone's time zone
        const tz = deviceTimeZone();
        if (p.timezone !== tz) p = await api.updateProfile({ timezone: tz });
        setProfile(p);
        setError(null);
        await refreshPermission();
        // New device / reinstall: rebuild local reminders from server inventory (F4).
        await resyncReminders(p);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoaded(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.userId]);

  const save = useCallback(async (patch: Partial<Profile>) => {
    const p = await api.updateProfile(patch);
    setProfile(p);
    return p;
  }, []);

  return (
    <Ctx.Provider value={{ profile, loaded, error, permission, refreshPermission, save, resyncReminders }}>
      {children}
    </Ctx.Provider>
  );
}

export function useProfile(): ProfileState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useProfile must be used inside ProfileProvider');
  return v;
}
