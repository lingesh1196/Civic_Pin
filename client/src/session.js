// Session state + a tiny pub/sub so the navbar can react to sign in/out.
import { apiRequest, getToken, setToken } from './api.js';

export const session = { user: null };

const listeners = new Set();

export function onSessionChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  for (const fn of listeners) fn(session.user);
}

export async function restoreSession() {
  const token = getToken();
  if (!token) return null;
  try {
    const data = await apiRequest('/api/auth/me');
    session.user = data.user;
  } catch {
    setToken(null);
    session.user = null;
  }
  emit();
  return session.user;
}

export async function login(email, password) {
  const data = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setToken(data.token);
  session.user = data.user;
  emit();
  return data.user;
}

export async function register({ name, email, password, neighborhood }) {
  const data = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, neighborhood }),
  });
  setToken(data.token);
  session.user = data.user;
  emit();
  return data.user;
}

export function logout() {
  setToken(null);
  session.user = null;
  emit();
}

// Global "data changed" signal, e.g. after a report is filed.
const feedListeners = new Set();

export function onFeedChanged(fn) {
  feedListeners.add(fn);
  return () => feedListeners.delete(fn);
}

export function notifyFeedChanged() {
  for (const fn of feedListeners) fn();
}
