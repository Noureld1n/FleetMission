import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useCreateDashboard, useDashboards } from '@/features/dashboards/hooks/useDashboards'
import type { DashboardResponse } from '@/shared/types/contracts'
import { ApiError } from '@/shared/api/http'
import { ErrorState } from '@/shared/ui/Feedback'
import { fieldClass } from '@/shared/ui/field'
import { useToast } from '@/shared/ui/useToast'

export function DashboardIndex() {
  const user = useAuthStore((state) => state.user)
  const dashboards = useDashboards()
  const createDashboard = useCreateDashboard()
  const toast = useToast()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [shared, setShared] = useState(false)
  const [formError, setFormError] = useState('')
  const canCreate = user?.role === 'operator'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanName = name.trim()
    if (!cleanName || cleanName.length > 120) {
      setFormError('Enter a name between 1 and 120 characters.')
      return
    }
    setFormError('')
    try {
      const dashboard = await createDashboard.mutateAsync({ name: cleanName, shared, widgets: [] })
      setCreating(false)
      setName('')
      setShared(false)
      toast({ kind: 'success', title: 'Dashboard created', description: dashboard.name })
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : 'The dashboard could not be created. Try again.',
      )
    }
  }

  return (
    <section aria-labelledby="dashboards-heading">
      <div className="flex min-h-10 items-center justify-between gap-4">
        <h3 id="dashboards-heading" className="text-lg leading-tight font-semibold">
          Dashboards
        </h3>
        {canCreate && (
          <Button
            aria-expanded={creating}
            onClick={() => {
              setFormError('')
              setCreating((value) => !value)
            }}
          >
            <Plus strokeWidth={2.5} />
            New dashboard
          </Button>
        )}
      </div>

      <div className="mt-3 border-t border-border">
        {creating && (
          <form onSubmit={submit} className="grid gap-4 border-b border-border py-5">
            <div className="grid gap-2">
              <label htmlFor="dashboard-name" className="text-[15px] font-semibold">
                Dashboard name
              </label>
              <input
                id="dashboard-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={120}
                autoFocus
                placeholder="Morning operations"
                aria-invalid={Boolean(formError)}
                aria-describedby={formError ? 'dashboard-name-error' : undefined}
                className={fieldClass}
              />
              {formError && (
                <p id="dashboard-name-error" role="alert" className="text-[13px] text-destructive">
                  {formError}
                </p>
              )}
            </div>
            <label className="flex min-h-8 items-center gap-2.5 text-[15px]">
              <input
                type="checkbox"
                checked={shared}
                onChange={(event) => setShared(event.target.checked)}
                className="size-5 accent-primary"
              />
              Share with everyone in {user?.tenantName}
            </label>
            <div className="flex gap-3">
              <Button type="submit" disabled={createDashboard.isPending}>
                {createDashboard.isPending ? 'Creating…' : 'Create dashboard'}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setCreating(false)}>
                Cancel
              </Button>
            </div>
          </form>
        )}

        {dashboards.isPending ? (
          <div
            className="h-40 bg-card/60 motion-safe:animate-pulse"
            aria-label="Loading dashboards"
          />
        ) : dashboards.isError ? (
          <div className="mt-4">
            <ErrorState
              title="Dashboards could not load"
              description="Your saved dashboards did not arrive."
              onRetry={() => void dashboards.refetch()}
            />
          </div>
        ) : dashboards.data.length === 0 ? (
          <p className="py-6 text-[15px] text-muted-foreground">
            {canCreate
              ? 'No dashboards yet. Create one to arrange your own map, charts and alerts.'
              : 'No dashboards yet. One appears here when an operator shares it with you.'}
          </p>
        ) : (
          <ul>
            {dashboards.data.map((dashboard) => (
              <li key={dashboard.id} className="border-b border-border">
                <Link
                  to={`/dashboards/${dashboard.id}`}
                  className="flex items-center gap-4 py-3 outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <LayoutThumbnail widgets={dashboard.widgets} />
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] leading-snug font-medium">
                      {dashboard.name}
                    </span>
                    <span className="mt-1 block text-[13px] text-muted-foreground">
                      {describe(dashboard, user?.id)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

function describe(dashboard: DashboardResponse, userId?: string) {
  const owned = dashboard.ownerId === userId
  const access = owned
    ? dashboard.shared
      ? 'Yours, shared with the team'
      : 'Yours, private'
    : 'Shared with you'
  const updated = new Date(dashboard.updatedAt).toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
  })
  return `${access}. Updated ${updated}`
}

/** The dashboard's real widget grid, drawn small. */
function LayoutThumbnail({ widgets }: { widgets: DashboardResponse['widgets'] }) {
  const rows = Math.max(6, ...widgets.map((widget) => widget.gridY + widget.gridH))
  return (
    <svg
      viewBox={`0 0 12 ${rows}`}
      preserveAspectRatio="none"
      className="h-10 w-14 shrink-0 rounded-[3px] bg-card"
      role="img"
      aria-label={`${widgets.length} ${widgets.length === 1 ? 'widget' : 'widgets'}`}
    >
      {widgets.map((widget) => (
        <rect
          key={widget.id}
          x={widget.gridX}
          y={widget.gridY}
          width={widget.gridW}
          height={widget.gridH}
          vectorEffect="non-scaling-stroke"
          className={`stroke-background ${widget.type === 'map' ? 'fill-lamp/80' : 'fill-[#4b575a]'}`}
          strokeWidth={2}
        />
      ))}
    </svg>
  )
}
