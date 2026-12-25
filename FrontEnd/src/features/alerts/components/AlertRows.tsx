import { Link } from 'react-router'
import { AlertSummary } from '@/features/alerts/components/AlertSummary'
import { useAlertSubject } from '@/features/alerts/hooks/useAlertSubject'
import { alertLink } from '@/features/alerts/lib/alertText'
import type { AlertResponse } from '@/shared/types/contracts'
import { rowClass } from '@/shared/ui/field'

/** Compact alert list; each row opens the vehicle or district it is about. */
export function AlertRows({ alerts }: { alerts: AlertResponse[] }) {
  const subjectOf = useAlertSubject()
  return (
    <ul>
      {alerts.map((alert) => (
        <li key={alert.id} className="border-b border-border last:border-b-0">
          <Link
            viewTransition
            to={alertLink(alert)}
            className={`flex gap-3 rounded-lg px-2 py-3 ${rowClass}`}
          >
            <AlertSummary alert={alert} subject={subjectOf(alert).name} showSeverity />
          </Link>
        </li>
      ))}
    </ul>
  )
}
