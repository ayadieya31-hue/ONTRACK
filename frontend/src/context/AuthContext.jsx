import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { OPEN_UPGRADE_EVENT, SESSION_EXPIRED_EVENT, apiFetch, apiRequest } from '../api/client.js';

const AuthContext = createContext(null);

/**
 * Holds the signed-in user. The JWT lives in an httpOnly cookie set by the server,
 * so the browser never reads or stores the token itself; this context only keeps
 * the safe user profile returned by the API.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const response = await apiFetch('/api/auth/me');
      if (!response.ok) {
        setUser(null);
        return null;
      }
      const data = await response.json();
      setUser(data.user);
      return data.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Any API call that answers 401 ends the session locally; route guards then redirect to sign-in.
  useEffect(() => {
    const endSession = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED_EVENT, endSession);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, endSession);
  }, []);

  // When the free trial runs out, reload the account (the server has already locked paid
  // features) and offer the upgrade.
  const trialEndsAt = user?.trial?.active ? user.trial.endsAt : null;
  useEffect(() => {
    if (!trialEndsAt) return undefined;
    const delay = new Date(trialEndsAt).getTime() - Date.now();
    const timer = window.setTimeout(
      async () => {
        const fresh = await refresh();
        if (fresh && !fresh.trial?.active && fresh.plan === 'free') {
          window.dispatchEvent(
            new CustomEvent(OPEN_UPGRADE_EVENT, {
              detail: {
                reason: 'Your 15-minute free trial has ended. Choose a plan to keep using Premium and Max features.'
              }
            })
          );
        }
      },
      Math.max(0, Math.min(delay + 500, 2_147_000_000))
    );
    return () => window.clearTimeout(timer);
  }, [trialEndsAt, refresh]);

  const send = useCallback(async (endpoint, values = {}, method = 'POST') => {
    const response = await apiFetch(endpoint, { method, body: JSON.stringify(values) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Could not complete your request.');
    if (data.user) setUser(data.user);
    return data;
  }, []);

  const register = useCallback(values => send('/api/auth/register', values), [send]);
  const login = useCallback(values => send('/api/auth/login', values), [send]);
  const loginDemo = useCallback(() => send('/api/auth/demo'), [send]);
  const loginWithGoogle = useCallback(googleData => send('/api/auth/google', googleData), [send]);
  // Billing: a checkout is started for a plan, then paid (built-in test checkout) or confirmed (Stripe).
  const startCheckout = useCallback(values => send('/api/billing/checkout', values), [send]);
  const payCheckout = useCallback((checkoutId, card) => send(`/api/billing/checkout/${checkoutId}/pay`, card), [send]);
  const confirmCheckout = useCallback(checkoutId => send(`/api/billing/checkout/${checkoutId}/confirm`), [send]);
  const cancelPlan = useCallback(() => send('/api/billing/subscription/cancel'), [send]);
  const resumePlan = useCallback(() => send('/api/billing/subscription/resume'), [send]);
  const updateProfile = useCallback(values => send('/api/users/me', values, 'PATCH'), [send]);
  const requestPasswordReset = useCallback(values => send('/api/auth/password-reset/request', values), [send]);
  const resetPassword = useCallback(values => send('/api/auth/password-reset/confirm', values), [send]);
  const logout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      register,
      login,
      loginDemo,
      loginWithGoogle,
      startCheckout,
      payCheckout,
      confirmCheckout,
      cancelPlan,
      resumePlan,
      updateProfile,
      requestPasswordReset,
      resetPassword,
      logout,
      refresh
    }),
    [
      user,
      loading,
      register,
      login,
      loginDemo,
      loginWithGoogle,
      startCheckout,
      payCheckout,
      confirmCheckout,
      cancelPlan,
      resumePlan,
      updateProfile,
      requestPasswordReset,
      resetPassword,
      logout,
      refresh
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider.');
  return value;
}
