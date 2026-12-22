import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, type Location } from 'react-router'
import { Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { login, getCurrentUser } from '@/features/auth/api/authApi'
import { useAuthStore } from '@/features/auth/store/authStore'
import { ApiError } from '@/shared/api/http'
import { LoginRequestSchema } from '@/shared/types/contracts'
import { fieldClass } from '@/shared/ui/field'

/** A plan of lamp-lit streets, in the same colors as the live map. */
function StreetPlan() {
  return (
    <svg
      viewBox="0 0 600 900"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 size-full"
      aria-hidden="true"
    >
      <path
        d="M395-20C350 160 455 300 405 470S330 740 395 920h95C425 740 455 620 505 480S450 170 495-20Z"
        fill="#163a4d"
      />
      <g fill="none" stroke="#2b2c2a" strokeWidth="2">
        <path d="M-20 90 370 40M-20 210 385 175M-20 390 405 350M-20 540 390 560M-20 690 360 705M-20 810 370 850M60-20 95 920M150-20 175 920M310-20 290 920M560-20 575 920M500 90 620 110M480 260 620 240M500 420 620 440M470 600 620 580M440 760 620 780" />
      </g>
      <g fill="none" stroke="#4a4032" strokeWidth="3">
        <path d="M-20 300C120 280 260 320 400 270M225-20C240 200 215 620 235 920M-20 620 360 635M455 700 620 670" />
      </g>
      <g fill="none" stroke="#7d6240" strokeWidth="4">
        <path d="M-20 140C120 230 300 420 620 350M-20 760C150 700 280 590 620 520" />
      </g>
      <path
        d="M-20 470C160 440 220 480 350 455S520 180 620 170M350 455C340 620 330 780 345 920"
        fill="none"
        stroke="#b98a4c"
        strokeWidth="6"
      />
      <g stroke="#15191b" strokeWidth="3">
        <circle cx="126" cy="455" r="8" fill="#7fdba6" />
        <circle cx="344" cy="620" r="8" fill="#7fdba6" />
        <circle cx="230" cy="303" r="8" fill="#82bdf0" />
        <circle cx="560" cy="205" r="8" fill="#7fdba6" />
      </g>
    </svg>
  )
}

export function LoginPage() {
  const location = useLocation()
  const { accessToken, user, bootstrapped, sessionEnd, setAccessToken, setUser, finishBootstrap } =
    useAuthStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [invalid, setInvalid] = useState({ email: false, password: false })

  if (!bootstrapped) {
    return (
      <main className="grid min-h-svh place-items-center text-[15px] text-muted-foreground">
        Restoring your session
      </main>
    )
  }
  // Signing in lands here too, so a deep link keeps its filters.
  if (accessToken && user) {
    const from = (location.state as { from?: Location } | null)?.from
    return <Navigate to={from ?? '/dashboards'} replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const parsed = LoginRequestSchema.safeParse({ email: email.trim(), password })
    const wrong = new Set(parsed.error?.issues.map((issue) => issue.path[0]))
    setInvalid({ email: wrong.has('email'), password: wrong.has('password') })
    if (!parsed.success) return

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
    <main className="grid min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <section className="flex items-center px-4 py-12 sm:px-8 lg:px-16">
        <div className="mx-auto w-full max-w-[24rem]">
          <p className="flex items-center gap-2.5 text-[17px] font-semibold">
            <img src="/favicon.svg" alt="" className="size-7" />
            Fleet Mission
          </p>
          <h1 className="mt-10 text-[2rem] leading-[1.12] font-semibold tracking-[-0.025em]">
            Sign in to see your fleet
          </h1>
          {sessionEnd === 'expired' && (
            <p role="status" className="mt-3 text-[15px] text-lamp">
              Your session ended. Sign in again to continue.
            </p>
          )}

          <form className="mt-8 grid gap-5" onSubmit={handleSubmit} noValidate>
            <div className="grid gap-2">
              <label htmlFor="email" className="text-[15px] font-medium">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                autoFocus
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
                  className="absolute top-1.5 right-1.5 grid size-9 place-items-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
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
          <p className="mt-6 text-[13px] text-muted-foreground">
            No account? Ask your fleet administrator to create one.
          </p>
        </div>
      </section>
      <div className="relative hidden overflow-hidden border-l border-border lg:block">
        <StreetPlan />
      </div>
    </main>
  )
}
