import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, Check, Info, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/features/auth/store/authStore'
import { ToastContext, type ToastItem } from '@/shared/ui/toastContext'

const MAX_TOASTS = 3
const toastIcons = { success: Check, error: AlertTriangle, info: Info }
const toastPaint = { success: 'text-live', error: 'text-fault', info: 'text-charge' }

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const nextId = useRef(0)
  const dismiss = (id: number) => setItems((current) => current.filter((item) => item.id !== id))
  const toast = useCallback((item: Omit<ToastItem, 'id'>) => {
    const id = ++nextId.current
    // An action and the live stream can both report the same change; say it once.
    setItems((current) =>
      current.some(
        ({ title, description }) => title === item.title && description === item.description,
      )
        ? current
        : [...current, { ...item, id }].slice(-MAX_TOASTS),
    )
    window.setTimeout(() => dismiss(id), 5000)
  }, [])

  useEffect(
    () =>
      useAuthStore.subscribe((state, previous) => {
        if (previous.accessToken && !state.accessToken) setItems([])
      }),
    [],
  )

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        className="fixed right-4 bottom-20 z-[100] grid w-[min(24rem,calc(100vw-2rem))] gap-2 md:bottom-4"
        aria-live="polite"
        aria-relevant="additions"
      >
        {items.map((item) => {
          const Icon = toastIcons[item.kind]
          return (
            <div
              key={item.id}
              role={item.kind === 'error' ? 'alert' : 'status'}
              className="flex gap-3 rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-[0_12px_32px_rgb(0_0_0/45%)] motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in motion-safe:slide-in-from-bottom-3"
            >
              <Icon
                className={`mt-0.5 size-4 shrink-0 ${toastPaint[item.kind]}`}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] leading-snug font-medium">{item.title}</p>
                {item.description && (
                  <p className="mt-1 text-[13px] text-muted-foreground">{item.description}</p>
                )}
              </div>
              <button
                type="button"
                className="-mt-1 -mr-1 grid size-7 place-items-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Dismiss notification"
                onClick={() => dismiss(item.id)}
              >
                <X className="size-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

const connectionLabels = {
  live: 'Live',
  reconnecting: 'Reconnecting',
  stale: 'Data may be stale',
  standby: 'Waiting to connect',
  connecting: 'Connecting',
  authenticating: 'Connecting',
  closed: 'Offline',
}
const connectionPaint = {
  live: 'bg-live',
  reconnecting: 'bg-lamp',
  stale: 'bg-lamp',
  standby: 'bg-muted-foreground',
  connecting: 'bg-muted-foreground',
  authenticating: 'bg-muted-foreground',
  closed: 'bg-fault',
}

export function ConnectionBadge({
  status,
  detail,
}: {
  detail?: string
  status: keyof typeof connectionLabels
}) {
  return (
    <div
      className="inline-flex items-center gap-2 text-[13px] font-medium whitespace-nowrap text-muted-foreground"
      role="status"
      title={detail}
    >
      <span className={`size-2 rounded-full ${connectionPaint[status]}`} aria-hidden="true" />
      <span>{connectionLabels[status]}</span>
      {detail && <span className="sr-only">{detail}</span>}
    </div>
  )
}

/** Stands in for a list while it loads. */
export function RowsSkeleton({ rows = 4, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <div className="motion-safe:animate-pulse" aria-label={label} aria-busy="true">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3.5 px-4 py-3.5">
          <div className="size-9 shrink-0 rounded-full bg-secondary" />
          <div className="grow">
            <div className="h-3.5 w-2/5 rounded-full bg-secondary" />
            <div className="mt-2 h-3 w-1/4 rounded-full bg-secondary" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function PageSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-label="Loading page" aria-busy="true">
      <div className="mb-8 h-8 w-64 max-w-full rounded-sm bg-card motion-safe:animate-pulse" />
      <RowsSkeleton rows={rows} />
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="px-5 py-10">
      <h3 className="text-[15px] font-medium">{title}</h3>
      <p className="mt-1 max-w-prose text-[15px] text-muted-foreground">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({
  title = 'Something went wrong',
  description,
  onRetry,
}: {
  title?: string
  description: string
  onRetry?: () => void
}) {
  return (
    <div className="flex gap-3 p-4" role="alert">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-fault" aria-hidden="true" />
      <div>
        <h3 className="text-[15px] leading-snug font-medium">{title}</h3>
        <p className="mt-1 text-[15px] text-muted-foreground">{description}</p>
        {onRetry && (
          <Button variant="outline" className="mt-3" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Continue',
  destructive = false,
  busy = false,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  destructive?: boolean
  /** The action is running, so the dialog can neither repeat nor abandon it. */
  busy?: boolean
  error?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onCancel()
      }}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-border bg-popover p-6 text-popover-foreground shadow-[0_24px_64px_rgb(0_0_0/55%)] backdrop:bg-black/65 motion-safe:open:animate-in motion-safe:open:duration-200 motion-safe:open:fade-in motion-safe:open:zoom-in-95"
    >
      <h2 className="text-lg leading-tight font-semibold">{title}</h2>
      <p className="mt-2 text-[15px] leading-normal text-muted-foreground">{description}</p>
      {error && (
        <p role="alert" className="mt-3 text-[15px] text-destructive">
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button
          variant={destructive ? 'destructive' : 'default'}
          onClick={onConfirm}
          disabled={busy}
        >
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
