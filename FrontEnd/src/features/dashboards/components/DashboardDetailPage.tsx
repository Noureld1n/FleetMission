import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useBlocker, useNavigate, useParams } from 'react-router'
import { Plus } from 'lucide-react'
import { GridLayout, verticalCompactor, type Layout } from 'react-grid-layout'
import 'react-grid-layout/css/styles.css'
import 'react-resizable/css/styles.css'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/features/auth/store/authStore'
import { DashboardWidgetPanel } from '@/features/dashboards/components/DashboardWidgets'
import {
  useDashboard,
  useDeleteDashboard,
  useUpdateDashboard,
} from '@/features/dashboards/hooks/useDashboards'
import {
  GRID_MIN_WIDTH,
  gridLayout,
  newWidget,
  stackOrder,
  tidyLayout,
  toRequest,
  type WidgetDraft,
} from '@/features/dashboards/lib/layout'
import { ApiError } from '@/shared/api/http'
import { formatDateTime } from '@/shared/lib/format'
import type { DashboardResponse, WidgetType } from '@/shared/types/contracts'
import { ConfirmDialog, EmptyState, ErrorState, PageSkeleton } from '@/shared/ui/Feedback'
import { BackLink } from '@/shared/ui/BackLink'
import { SelectField, SwitchField } from '@/shared/ui/Controls'
import { fieldClass, labelClass, pageClass, panelClass } from '@/shared/ui/field'
import { PageHeading } from '@/shared/ui/PageHeading'
import { useToast } from '@/shared/ui/useToast'

const widgetNames: Record<WidgetType, string> = {
  live_chart: 'Battery chart',
  map: 'Live map',
  status_tiles: 'Fleet status',
  alert_list: 'Open alerts',
}

const gridConfig = {
  cols: 12,
  rowHeight: 38,
  margin: [24, 24] as const,
  containerPadding: [0, 0] as const,
}
const dragConfig = {
  handle: '.dashboard-widget-handle',
  cancel: 'button, a, input, select, textarea, .dashboard-widget-map',
  bounded: true,
}
/** Maps and charts need a height of their own; lists are as tall as their rows. */
const stackedHeight: Record<WidgetType, string> = {
  map: 'h-[60svh]',
  live_chart: 'h-72',
  status_tiles: '',
  alert_list: '',
}

/** Width of an element that may appear, or be replaced, after the first render. */
function useElementWidth() {
  const [width, setWidth] = useState(0)
  const measure = useCallback((element: HTMLElement | null) => {
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [width, measure] as const
}

function DashboardWorkspace({ dashboard }: { dashboard: DashboardResponse }) {
  const user = useAuthStore((state) => state.user)
  const canEdit = user?.role === 'operator' && user.id === dashboard.ownerId
  const [saved, setSaved] = useState(dashboard)
  const [widgets, setWidgets] = useState(dashboard.widgets)
  const [layout, setLayout] = useState<Layout>(() => gridLayout(dashboard.widgets))
  const [name, setName] = useState(dashboard.name)
  const [shared, setShared] = useState(dashboard.shared)
  const [editing, setEditing] = useState(false)
  const [choice, setChoice] = useState<WidgetType>('live_chart')
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState<'discard' | 'delete' | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const update = useUpdateDashboard()
  const remove = useDeleteDashboard()
  const toast = useToast()
  const navigate = useNavigate()
  const [width, measure] = useElementWidth()
  const movable = editing && width >= GRID_MIN_WIDTH
  const draft = toRequest(name, shared, widgets, layout)
  const isDirty =
    editing &&
    JSON.stringify(draft) !==
      JSON.stringify(toRequest(saved.name, saved.shared, saved.widgets, gridLayout(saved.widgets)))
  // A session that ended has to reach the sign-in page, saved or not.
  const blocker = useBlocker(
    () => isDirty && !update.isPending && Boolean(useAuthStore.getState().accessToken),
  )
  const mapId = widgets.find((widget) => widget.type === 'map')?.id
  const hasMap = Boolean(mapId)

  useEffect(() => {
    if (!isDirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isDirty])

  function load(source: DashboardResponse) {
    setSaved(source)
    setWidgets(source.widgets)
    setLayout(gridLayout(source.widgets))
    setName(source.name)
    setShared(source.shared)
    setError('')
    setEditing(false)
    setConfirming(null)
  }

  function addWidget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const widget = newWidget(choice, layout)
    setWidgets((current) => [...current, widget])
    setLayout((current) => [...current, ...gridLayout([widget])])
    if (choice === 'map') setChoice('live_chart')
    setError('')
  }

  function removeWidget(id: string) {
    setWidgets((current) => current.filter((widget) => widget.id !== id))
    setLayout((current) => current.filter((item) => item.i !== id))
  }

  async function save() {
    if (!draft.name) {
      setError('Enter a name for the dashboard.')
      return
    }
    setError('')
    try {
      const updated = await update.mutateAsync({ id: dashboard.id, request: draft })
      load(updated)
      toast({ kind: 'success', title: 'Dashboard saved', description: updated.name })
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : 'The dashboard could not be saved. Try again.',
      )
    }
  }

  async function removeDashboard() {
    setDeleteError('')
    try {
      await remove.mutateAsync(dashboard.id)
      toast({ kind: 'success', title: 'Dashboard deleted', description: saved.name })
      void navigate('/dashboards', { replace: true, viewTransition: true })
    } catch (cause) {
      setDeleteError(
        cause instanceof ApiError
          ? cause.message
          : 'The dashboard could not be deleted. Try again.',
      )
    }
  }

  const panel = (widget: WidgetDraft) => (
    <DashboardWidgetPanel
      widget={widget}
      editing={editing}
      movable={movable}
      duplicateMap={widget.type === 'map' && widget.id !== mapId}
      onRemove={removeWidget}
    />
  )
  const access = saved.shared ? 'Shared with your team' : 'Only you can see this'
  return (
    <section className={pageClass}>
      <BackLink to="/dashboards">Overview</BackLink>
      {editing ? (
        <div className="mt-2 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="flex min-w-0 flex-1 flex-wrap items-end gap-x-6 gap-y-3">
            <label className={`${labelClass} w-full max-w-md`}>
              Dashboard name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={120}
                className={fieldClass}
              />
            </label>
            <SwitchField checked={shared} onChange={setShared}>
              Share with everyone in {user?.tenantName}
            </SwitchField>
          </div>
          <div className="flex gap-3">
            <Button onClick={() => void save()} disabled={update.isPending || !isDirty}>
              {update.isPending ? 'Saving…' : 'Save changes'}
            </Button>
            <Button
              variant="ghost"
              disabled={update.isPending}
              onClick={() => (isDirty ? setConfirming('discard') : load(saved))}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-2">
          <PageHeading
            title={saved.name}
            description={`${access}. Updated ${formatDateTime(saved.updatedAt)}`}
            action={
              canEdit && (
                <div className="flex gap-3">
                  <Button variant="outline" onClick={() => setEditing(true)}>
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setDeleteError('')
                      setConfirming('delete')
                    }}
                  >
                    Delete
                  </Button>
                </div>
              )
            }
          />
        </div>
      )}
      {error && (
        <p role="alert" className="mt-4 text-[15px] text-destructive">
          {error}
        </p>
      )}

      {editing && (
        <form
          onSubmit={addWidget}
          className="mt-6 flex flex-wrap items-end gap-3 border-t border-border pt-5"
        >
          <SelectField
            label="Add to this dashboard"
            value={choice}
            onChange={(value) => setChoice(value as WidgetType)}
            className="w-64"
            options={(Object.keys(widgetNames) as WidgetType[]).map((type) => {
              const taken = type === 'map' && hasMap
              return {
                value: type,
                label: `${widgetNames[type]}${taken ? ' (already added)' : ''}`,
                disabled: taken,
              }
            })}
          />
          <Button type="submit" variant="outline">
            <Plus />
            Add
          </Button>
          {widgets.length > 1 && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setLayout((current) => tidyLayout(widgets, current))}
            >
              Tidy up
            </Button>
          )}
          <p className="basis-full text-[13px] text-muted-foreground lg:basis-auto lg:py-2">
            {movable
              ? 'Drag a panel by its title. Resize it from the lower right corner.'
              : 'To move or resize panels, open this page in a wider window.'}
          </p>
        </form>
      )}

      {widgets.length === 0 ? (
        <div className={`mt-6 ${panelClass}`}>
          <EmptyState
            title="Nothing on this dashboard yet"
            description={
              editing
                ? 'Add a map, chart, status list or alert list above.'
                : canEdit
                  ? 'Edit it to add a map, chart, status list or alert list.'
                  : 'Its owner has not added anything.'
            }
          />
        </div>
      ) : (
        <div ref={measure} className="mt-8 min-h-24">
          {width >= GRID_MIN_WIDTH ? (
            <GridLayout
              width={width}
              layout={layout}
              gridConfig={gridConfig}
              compactor={verticalCompactor}
              dragConfig={{ ...dragConfig, enabled: editing }}
              resizeConfig={{ enabled: editing, handles: ['se'] }}
              onLayoutChange={(next) => {
                if (editing) setLayout(next)
              }}
            >
              {widgets.map((widget) => (
                <div key={widget.id}>{panel(widget)}</div>
              ))}
            </GridLayout>
          ) : (
            width > 0 && (
              <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
                {stackOrder(widgets, layout).map((widget) => (
                  <div key={widget.id} className={stackedHeight[widget.type]}>
                    {panel(widget)}
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirming === 'discard'}
        destructive
        title="Discard your changes?"
        description="The dashboard goes back to how it was last saved."
        confirmLabel="Discard changes"
        onCancel={() => setConfirming(null)}
        onConfirm={() => load(saved)}
      />
      <ConfirmDialog
        open={confirming === 'delete'}
        destructive
        title={`Delete ${saved.name}?`}
        description={
          saved.shared
            ? 'It disappears for everyone it is shared with. This cannot be undone.'
            : 'This cannot be undone.'
        }
        confirmLabel={remove.isPending ? 'Deleting…' : 'Delete dashboard'}
        busy={remove.isPending}
        error={deleteError}
        onCancel={() => setConfirming(null)}
        onConfirm={() => void removeDashboard()}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        destructive
        title="Leave without saving?"
        description="Your changes to this dashboard will be lost."
        confirmLabel="Leave page"
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      />
    </section>
  )
}

export function DashboardDetailPage() {
  const { id = '' } = useParams()
  const dashboard = useDashboard(id)
  if (dashboard.isPending) return <PageSkeleton rows={3} />
  if (dashboard.isError && !dashboard.data) {
    const missing =
      dashboard.error instanceof ApiError && [400, 404].includes(dashboard.error.status)
    return (
      <>
        <ErrorState
          title={missing ? 'There is no such dashboard' : 'This dashboard could not load'}
          description={
            missing
              ? 'It may have been deleted, or it is not shared with you.'
              : 'The dashboard did not arrive.'
          }
          onRetry={missing ? undefined : () => void dashboard.refetch()}
        />
        <BackLink to="/dashboards">Overview</BackLink>
      </>
    )
  }
  return <DashboardWorkspace key={dashboard.data.id} dashboard={dashboard.data} />
}
