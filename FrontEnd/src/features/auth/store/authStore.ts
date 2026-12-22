import { create } from 'zustand'
import type { MeResponse } from '@/shared/types/contracts'

const SESSION_TOKEN_KEY = 'fleet-mission.access-token'

function readSessionToken(): string | null {
  try {
    return window.sessionStorage.getItem(SESSION_TOKEN_KEY)
  } catch {
    return null
  }
}

type SessionEnd = 'expired' | 'signed-out'

type AuthState = {
  accessToken: string | null
  user: MeResponse | null
  bootstrapped: boolean
  /** The stored session could not be checked, for example because the server is down. */
  bootstrapFailed: boolean
  sessionEnd: SessionEnd | null
  setAccessToken: (token: string) => void
  setUser: (user: MeResponse) => void
  finishBootstrap: (failed?: boolean) => void
  clearSession: (reason?: SessionEnd) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: readSessionToken(),
  user: null,
  bootstrapped: false,
  bootstrapFailed: false,
  sessionEnd: null,
  setAccessToken: (token) => {
    try {
      window.sessionStorage.setItem(SESSION_TOKEN_KEY, token)
    } catch {
      // Keep the current tab session usable when storage is disabled.
    }
    set({ accessToken: token })
  },
  setUser: (user) => set({ user, sessionEnd: null }),
  finishBootstrap: (failed = false) => set({ bootstrapped: true, bootstrapFailed: failed }),
  clearSession: (sessionEnd) => {
    try {
      window.sessionStorage.removeItem(SESSION_TOKEN_KEY)
    } catch {
      // Storage may be unavailable in privacy-restricted contexts.
    }
    set({
      accessToken: null,
      user: null,
      bootstrapped: true,
      bootstrapFailed: false,
      sessionEnd: sessionEnd ?? null,
    })
  },
}))
