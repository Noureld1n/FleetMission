import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useCreateDashboard, useDashboards } from '@/features/dashboards/hooks/useDashboards'
import { LayoutThumbnail } from '@/features/dashboards/components/LayoutThumbnail'
import type { DashboardResponse } from '@/shared/types/contracts'
import { ApiError } from '@/shared/api/http'
import { SwitchField } from '@/shared/ui/Controls'
import { ErrorState } from '@/shared/ui/Feedback'
import { fieldClass, rowClass, sectionHeadingClass } from '@/shared/ui/field'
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
        <h3 id="dashboards-heading" className={sectionHeadingClass}>
          Dashboards
        </h3>
        {canCreate && (
          <Button
            variant="outline"
            aria-expanded={creating}
            onClick={() => {
              setFormError('')
              setCreating((value) => !value)
            }}
          >
            <Plus />
            New dashboard
          </Button>
        )}
      </div>

      <div className="mt-4 border-t border-border">
        {creating && (
          <form onSubmit={submit} className="grid gap-4 border-b border-border py-5">
            <div className="grid gap-2">
              <label htmlFor="dashboard-name" className="text-[15px] font-medium">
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
            <SwitchField checked={shared} onChange={setShared}>
              Share with everyone in {user?.tenantName}
            </SwitchField>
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
          <div>
            <ErrorState
              title="Dashboards could not load"
              description="Your saved dashboards did not arrive."
              onRetry={() => void dashboards.refetch()}
            />
          </div>
        ) : dashboards.data.length === 0 ? (
          <p className="py-4 text-[15px] text-muted-foreground">
            {canCreate
              ? 'No dashboards yet. Create one to arrange your own map, charts and alerts.'
              : 'No dashboards yet. One appears here when an operator shares it with you.'}
          </p>
        ) : (
          <ul>
            {dashboards.data.map((dashboard) => (
              <li key={dashboard.id} className="border-b border-border">
                <Link
                  viewTransition
                  to={`/dashboards/${dashboard.id}`}
                  className={`flex items-center gap-4 rounded-lg py-3 ${rowClass}`}
                >
                  <LayoutThumbnail
                    widgets={dashboard.widgets}
                    className="h-10 w-14 rounded-md bg-card"
                  />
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
