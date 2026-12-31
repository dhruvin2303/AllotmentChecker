import { Platform } from 'react-native';

export interface ServerUser {
  id: string;
  name: string;
  phone: string;
  phoneDigits: string;
  createdAt: string;
  lastLoginAt: string;
  updatedAt: string;
  loginCount: number;
}

function getUsersEndpoint(): string | null {
  if (Platform.OS === 'web') return '/users';
  const rawBase = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (!rawBase) return null;
  try {
    const parsed = new URL(rawBase);
    if (parsed.protocol !== 'https:' && !(__DEV__ && parsed.protocol === 'http:')) {
      return null;
    }
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}/users`;
  } catch {
    return null;
  }
}

async function sendUserRequest(
  method: 'POST' | 'PATCH',
  payload: { name: string; phone: string }
): Promise<ServerUser | null> {
  const url = getUsersEndpoint();
  if (!url) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      credentials: 'omit',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`User API HTTP ${response.status}`);
    }
    const data = (await response.json()) as { user?: ServerUser };
    return data.user ?? null;
  } finally {
    clearTimeout(timer);
  }
}

export async function saveUserLogin(payload: {
  name: string;
  phone: string;
}): Promise<ServerUser | null> {
  return sendUserRequest('POST', payload);
}

export async function updateUserOnServer(payload: {
  name: string;
  phone: string;
}): Promise<ServerUser | null> {
  return sendUserRequest('PATCH', payload);
}
