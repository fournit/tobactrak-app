import { useAuth } from '@/context/auth';

const API_BASE = 'https://app.tobactrak.com';

export function useApi() {
  const { token, logout } = useAuth();

  async function apiFetch(path: string, options: RequestInit = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });

    if (res.status === 401) {
      await logout();
      return null;
    }

    return res;
  }

  return { apiFetch };
}
