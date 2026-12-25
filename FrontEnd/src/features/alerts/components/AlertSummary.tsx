import { AlertIcon } from '@/features/alerts/components/AlertIcon'
import { alertAge, alertSince, alertTitle, severityPaint } from '@/features/alerts/lib/alertText'
import { capitalize } from '@/shared/lib/format'
import type { AlertResponse } from '@/shared/types/contracts'

/** What an alert looks like in any list: who it is about first, then what happened. */
export function AlertSummary({
  alert,
  subject,
  showSeverity = false,
}: {
  alert: AlertResponse
  subject: string
  /** For lists without severity headings; the icon's color must not be the only sign. */
  showSeverity?: boolean
}) {
  return (
    <>
      <AlertIcon alert={alert} />
      <span className="min-w-0 grow">
        <span className="flex items-baseline justify-between gap-3">
          <span className="truncate text-[15px] leading-snug font-medium">{subject}</span>
          <span
            className="shrink-0 text-[13px] text-muted-foreground tabular-nums"
            title={alertAge(alert)}
          >
            {alertSince(alert)}
          </span>
        </span>
        <span className="mt-0.5 block text-[13px] text-muted-foreground">
          <span className={showSeverity ? severityPaint[alert.severity] : 'sr-only'}>
            {capitalize(alert.severity)}.{' '}
          </span>
          {alert.status !== 'open' && `${capitalize(alert.status)}. `}
          {alertTitle(alert)}
        </span>
      </span>
    </>
  )
}
