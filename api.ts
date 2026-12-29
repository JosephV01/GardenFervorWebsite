const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

export type SessionUser = {
  id: string
  email: string
  displayName: string
  role: 'player' | 'admin'
}

export type WorldSave = {
  worldId: string
  name?: string
  saveVersion: number
  updatedAt: string
  payload?: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...init.headers,
    },
  })

  const body: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    const message = isRecord(body)
      ? (typeof body.message === 'string' && body.message) ||
        (typeof body.error === 'string' && body.error)
      : undefined

    throw new Error(
      message ||
      (response.status === 404
        ? 'Cette fonction n’est pas encore disponible sur le serveur.'
        : `Erreur serveur (${response.status}).`)
    )
  }

  if (isRecord(body) && 'data' in body) {
    return body.data as T
  }

  return body as T
}

export const api = {
  health: () => request<{ status?: string }>('/health/ready'),

  me: () => request<SessionUser>('/api/auth/me'),

  register: (input: {
    email: string
    password: string
    displayName: string
  }) =>
    request<{ user: SessionUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  login: (input: {
    email: string
    password: string
  }) =>
    request<{ user: SessionUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  logout: () =>
    request<void>('/api/auth/logout', {
      method: 'POST',
    }),

  saves: () =>
    request<WorldSave[]>('/api/player/saves'),

  save: (worldId: string, payload: unknown) =>
    request<WorldSave>('/api/player/saves', {
      method: 'PUT',
      body: JSON.stringify({ worldId, payload }),
    }),

  adminUsers: () =>
    request<SessionUser[]>('/api/admin/users'),
}
