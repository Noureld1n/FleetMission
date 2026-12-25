import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, type Location } from 'react-router'
import { Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { NightScene } from '@/features/auth/components/NightScene'
import { login, getCurrentUser } from '@/features/auth/api/authApi'
import { useAuthStore } from '@/features/auth/store/authStore'
import { ApiError } from '@/shared/api/http'
import { LoginRequestSchema } from '@/shared/types/contracts'
import { fieldClass } from '@/shared/ui/field'
import { useMediaQuery } from '@/shared/ui/useMediaQuery'

export function LoginPage() {
  const location = useLocation()
  const { accessToken, user, bootstrapped, sessionEnd, setAccessToken, setUser, finishBootstrap } =
    useAuthStore()
  // On a phone, focus would open the keyboard over the page before anyone has seen it.
  const roomy = useMediaQuery('(min-width: 768px)')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [invalid, setInvalid] = useState({ email: false, password: false })

  if (!bootstrapped) {
    return (
      <NightScene>
        <p role="status" className="text-[15px] text-muted-foreground">
          Restoring your session
        </p>
      </NightScene>
    )
  }
  // Signing in lands here too, so a deep link keeps its filters.
  if (accessToken && user) {
    const from = (location.state as { from?: Location } | null)?.from
    return <Navigate to={from ?? '/dashboards'} replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setError('')
    const parsed = LoginRequestSchema.safeParse({ email: email.trim(), password })
    const wrong = new Set(parsed.error?.issues.map((issue) => issue.path[0]))
    setInvalid({ email: wrong.has('email'), password: wrong.has('password') })
    if (!parsed.success) {
      form.querySelector<HTMLInputElement>(wrong.has('email') ? '#email' : '#password')?.focus()
      return
    }

    setSubmitting(true)
    try {
      const session = await login(parsed.data)
      setAccessToken(session.accessToken)
      const currentUser = await getCurrentUser()
      setUser(currentUser)
      finishBootstrap()
    } catch (cause) {
      // A token without a user would leave the app half signed in.
      useAuthStore.getState().clearSession()
      setError(
        cause instanceof ApiError
          ? cause.message
          : 'The server did not answer. Check your connection and try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <NightScene>
      <h1 className="text-[1.75rem] leading-[1.15] font-medium tracking-[-0.015em]">
        Sign in to see your fleet
      </h1>
      {sessionEnd === 'expired' && (
        <p role="status" className="mt-3 text-[15px] text-lamp">
          Your session ended. Sign in again to continue.
        </p>
      )}

      <form className="mt-6 grid gap-5" onSubmit={handleSubmit} noValidate>
        <div className="grid gap-2">
          <label htmlFor="email" className="text-[15px] font-medium">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            autoFocus={roomy}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={invalid.email}
            aria-describedby={invalid.email ? 'email-error' : undefined}
            className={`${fieldClass} h-12`}
          />
          {invalid.email && (
            <p id="email-error" className="text-[13px] text-destructive">
              Enter an email address, like name@company.com.
            </p>
          )}
        </div>
        <div className="grid gap-2">
          <label htmlFor="password" className="text-[15px] font-medium">
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={invalid.password}
              aria-describedby={invalid.password ? 'password-error' : undefined}
              className={`${fieldClass} h-12 w-full pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute top-1 right-1 grid size-10 place-items-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <EyeOff className="size-[18px]" strokeWidth={1.75} />
              ) : (
                <Eye className="size-[18px]" strokeWidth={1.75} />
              )}
            </button>
          </div>
          {invalid.password && (
            <p id="password-error" className="text-[13px] text-destructive">
              Enter your password.
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="text-[15px] text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={submitting} className="h-12 text-[15px]">
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      <p className="mt-6 text-[13px] text-balance text-muted-foreground">
        No account? Ask your fleet administrator to create one.
      </p>
    </NightScene>
  )
}
