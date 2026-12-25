import { Navigate, Outlet, useLocation } from 'react-router'
import { NightScene } from '@/features/auth/components/NightScene'
import { useAuthStore } from '@/features/auth/store/authStore'
import { ErrorState } from '@/shared/ui/Feedback'

export function RequireAuth() {
  const location = useLocation()
  const { bootstrapped, bootstrapFailed, accessToken, user, sessionEnd } = useAuthStore()

  if (!bootstrapped)
    return (
      <main className="grid min-h-svh place-items-center text-[15px] text-muted-foreground">
        Restoring your session
      </main>
    )
  if (bootstrapFailed && accessToken && !user)
    return (
      <NightScene>
        <ErrorState
          title="The server did not answer"
          description="You are still signed in. Check that the server is running, then try again."
          onRetry={() => window.location.reload()}
        />
      </NightScene>
    )
  if (!accessToken || !user) {
    // After signing out, the next person starts at the overview, not at this page.
    const from = sessionEnd === 'signed-out' ? undefined : location
    return <Navigate to="/login" replace state={{ from }} />
  }
  return <Outlet />
}
