import AsyncStorage from '@react-native-async-storage/async-storage';

// Update this to the IP your backend is available at. Using localhost for development.
const API_BASE = 'http://192.168.1.4:8001';

// Small fetch wrapper that logs URL + errors to help debugging network failures from device logs
async function fetchWithLog(input: string, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch (e) {
    // include as much context as possible in the device/Metro logs
    try {
      // eslint-disable-next-line no-console
      console.warn('[api] fetch failed', { url: input, init: init ? { method: init.method, headers: init.headers } : undefined, error: String(e) });
    } catch (__) { }
    throw e;
  }
}
export type Card = {
  id: number;
  text: string;
  created_at?: string;
  tag?: string;
  is_negative?: boolean;
  user_id?: string | null;
  is_own?: boolean;
};
export type Answer = { card_id: number; value: boolean };
export type CardCreate = { text: string; tag?: string; is_negative?: boolean };

export async function authAnon(): Promise<{ user_id: string; token: string }> {
  const res = await fetchWithLog(`${API_BASE}/auth/anon`, { method: 'POST' });
  if (!res.ok) throw new Error('auth failed: ' + res.status);
  const json = await res.json();
  await AsyncStorage.setItem('moodly_user_id', json.user_id);
  await AsyncStorage.setItem('moodly_token', json.token);
  return json;
}

// Ensure there's a token + user_id stored; returns them
export async function ensureAuth(): Promise<{ user_id: string; token: string }> {
  const token = await AsyncStorage.getItem('moodly_token');
  const user_id = await AsyncStorage.getItem('moodly_user_id');
  if (token && user_id) return { user_id, token };
  // Try to create anon user once. If it fails due to network, rethrow so caller can handle
  const result = await authAnon();
  // after successful auth, try flush any queued entries
  try {
    await flushQueue();
  } catch (e) {
    console.warn('flushQueue after auth failed', e);
  }
  return result;
}

// Post an entry; if payload.user_id missing, read from storage
export async function postEntry(payload: { user_id?: string; date: string; answers: Answer[]; notes?: string }) {
  if (!payload.user_id) payload.user_id = (await AsyncStorage.getItem('moodly_user_id')) || '';
  const token = await AsyncStorage.getItem('moodly_token');
  if (!token) {
    // No token (likely offline or auth not yet completed). Queue the entry locally to retry later.
    console.warn('no token: queueing entry locally');
    await queueEntry(payload);
    return { queued: true };
  }
  const res = await fetchWithLog(`${API_BASE}/entries`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`submit entry failed: ${res.status} ${txt}`);
  }
  return res.json();
}

// Fetch cards from the backend (global + user's own)
export async function getCards(): Promise<Card[]> {
  const token = await AsyncStorage.getItem('moodly_token');
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchWithLog(`${API_BASE}/cards`, { headers });
  if (!res.ok) throw new Error('getCards failed: ' + res.status);
  return res.json();
}

// Get only the user's custom cards
export async function getMyCards(): Promise<Card[]> {
  const token = await AsyncStorage.getItem('moodly_token');
  if (!token) return [];
  const res = await fetchWithLog(`${API_BASE}/cards/mine`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('getMyCards failed: ' + res.status);
  return res.json();
}

// Create a new custom card
export async function createCard(card: CardCreate): Promise<Card> {
  const token = await AsyncStorage.getItem('moodly_token');
  if (!token) throw new Error('Not authenticated');
  const res = await fetchWithLog(`${API_BASE}/cards`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(card),
  });
  if (!res.ok) throw new Error('createCard failed: ' + res.status);
  return res.json();
}

// Delete a custom card
export async function deleteCard(cardId: number): Promise<void> {
  const token = await AsyncStorage.getItem('moodly_token');
  if (!token) throw new Error('Not authenticated');
  const res = await fetchWithLog(`${API_BASE}/cards/${cardId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('deleteCard failed: ' + res.status);
}


// Get entries for the current or provided user (reads token from storage)
export async function getEntriesForUser(user_id?: string) {
  if (!user_id) user_id = (await AsyncStorage.getItem('moodly_user_id')) || '';
  const token = await AsyncStorage.getItem('moodly_token');
  if (!token) throw new Error('no token');
  const res = await fetchWithLog(`${API_BASE}/entries/${user_id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`getEntries failed: ${res.status} ${txt}`);
  }
  return res.json();
}

// Queue helpers: store pending entries in AsyncStorage under key 'moodly_queue'
async function queueEntry(payload: { user_id?: string; date: string; answers: Answer[]; notes?: string }) {
  try {
    const raw = (await AsyncStorage.getItem('moodly_queue')) || '[]';
    const arr = JSON.parse(raw) as Array<typeof payload>;
    arr.push(payload);
    await AsyncStorage.setItem('moodly_queue', JSON.stringify(arr));
  } catch (e) {
    console.warn('queueEntry failed', e);
  }
}

// Try to flush queued entries (called after successful auth)
export async function flushQueue() {
  const raw = (await AsyncStorage.getItem('moodly_queue')) || '[]';
  const arr = JSON.parse(raw) as Array<{ user_id?: string; date: string; answers: Answer[]; notes?: string }>;
  if (!arr.length) return { flushed: 0 };
  let flushed = 0;
  for (const item of arr) {
    try {
      await postEntry(item as any); // postEntry will read token and send
      flushed++;
    } catch (e) {
      console.warn('flushQueue: failed to post item', e);
      // stop on first failure to avoid infinite loops
      break;
    }
  }
  // remove flushed items
  if (flushed > 0) {
    const remaining = arr.slice(flushed);
    await AsyncStorage.setItem('moodly_queue', JSON.stringify(remaining));
  }
  return { flushed };
}

let _bgInterval: number | null = null;

// Start a background sync that periodically ensures auth and flushes the queue.
export function startBackgroundSync(intervalMs = 30_000) {
  if (_bgInterval) return;
  _bgInterval = window.setInterval(async () => {
    try {
      await ensureAuth();
      await flushQueue();
    } catch (e) {
      // silent: will retry next tick
      // console.debug('background sync cycle failed', e);
    }
  }, intervalMs);
}

export function stopBackgroundSync() {
  if (_bgInterval) {
    clearInterval(_bgInterval);
    _bgInterval = null;
  }
}

// Clear auth data and force re-auth
export async function clearAuth() {
  await AsyncStorage.removeItem('moodly_token');
  await AsyncStorage.removeItem('moodly_user_id');
  await AsyncStorage.removeItem('moodly_email');
}

// ==================== Email Authentication ====================

export type UserProfile = {
  user_id: string;
  email: string | null;
  anonymous: boolean;
  is_pro: boolean;
};

export async function register(email: string, password: string): Promise<{ user_id: string; token: string }> {
  // Get current anonymous user_id to link data
  const anonymousUserId = await AsyncStorage.getItem('moodly_user_id');

  const res = await fetchWithLog(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password,
      anonymous_user_id: anonymousUserId,
    }),
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Registration failed: ${res.status} ${txt}`);
  }

  const json = await res.json();
  await AsyncStorage.setItem('moodly_user_id', json.user_id);
  await AsyncStorage.setItem('moodly_token', json.token);
  await AsyncStorage.setItem('moodly_email', email);
  return json;
}

export async function login(email: string, password: string): Promise<{ user_id: string; token: string }> {
  const res = await fetchWithLog(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Login failed: ${res.status} ${txt}`);
  }

  const json = await res.json();
  await AsyncStorage.setItem('moodly_user_id', json.user_id);
  await AsyncStorage.setItem('moodly_token', json.token);
  await AsyncStorage.setItem('moodly_email', email);
  return json;
}

export async function getProfile(): Promise<UserProfile | null> {
  const token = await AsyncStorage.getItem('moodly_token');
  if (!token) return null;

  try {
    const res = await fetchWithLog(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) return null;
    return res.json();
  } catch (e) {
    console.warn('getProfile failed', e);
    return null;
  }
}

export async function logout() {
  await clearAuth();
}

export async function isLoggedIn(): Promise<boolean> {
  // Check if user is registered (has email AND token stored)
  const email = await AsyncStorage.getItem('moodly_email');
  const token = await AsyncStorage.getItem('moodly_token');
  return !!(email && token);
}

export async function getStoredEmail(): Promise<string | null> {
  return AsyncStorage.getItem('moodly_email');
}
