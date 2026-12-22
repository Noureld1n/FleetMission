import { useEffect, useRef, type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/app/queryClient'
import { getCurrentUser } from '@/features/auth/api/authApi'
import { useAuthStore } from '@/features/auth/store/authStore'
import { ApiError } from '@/shared/api/http'
import { ToastProvider } from '@/shared/ui/Feedback'

function AuthBootstrap() {
  const accessToken = useAuthStore((state) => state.accessToken)
  const setUser = useAuthStore((state) => state.setUser)
  const finishBootstrap = useAuthStore((state) => state.finishBootstrap)
  const checked = useRef(false)

  useEffect(() => {
    if (checked.current) return
    checked.current = true
    if (!accessToken) {
      finishBootstrap()
      return
    }
    // A refused token has already ended the session. Anything else is worth another try.
    void getCurrentUser().then(
      (user) => {
        setUser(user)
        finishBootstrap()
      },
      (error) => finishBootstrap(!(error instanceof ApiError && error.status === 401)),
    )
  }, [accessToken, finishBootstrap, setUser])

  // Cached data belongs to the account that loaded it.
  useEffect(
    () =>
      useAuthStore.subscribe((state, previous) => {
        if (previous.accessToken && !state.accessToken) queryClient.clear()
      }),
    [],
  )

  return null
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthBootstrap />
        {children}
      </ToastProvider>
    </QueryClientProvider>
  )
}
