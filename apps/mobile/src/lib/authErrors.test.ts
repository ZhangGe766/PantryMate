import { describe, expect, it } from 'vitest';
import { friendlyAuthError } from './authErrors';

describe('friendlyAuthError', () => {
  it('maps common Supabase Auth messages to short user text', () => {
    expect(friendlyAuthError('Invalid login credentials')).toBe('Email or password is incorrect.');
    expect(friendlyAuthError('Email not confirmed')).toMatch(/confirm your email/);
    expect(friendlyAuthError('User already registered')).toMatch(/already exists/);
    expect(friendlyAuthError('email rate limit exceeded')).toMatch(/wait/);
  });
  it('passes unknown messages through', () => {
    expect(friendlyAuthError('Something odd')).toBe('Something odd');
  });
});
