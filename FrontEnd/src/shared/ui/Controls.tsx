import type { ReactNode } from 'react'
import { Select } from '@base-ui/react/select'
import { Switch } from '@base-ui/react/switch'
import { Check, ChevronDown } from 'lucide-react'
import { capitalize } from '@/shared/lib/format'
import type { VehicleStatus } from '@/shared/types/contracts'
import { fieldClass, labelClass } from '@/shared/ui/field'
import { StatusDot } from '@/shared/ui/StatusDot'

export type Option = { value: string; label: string; disabled?: boolean }

export function SelectField({
  label,
  value,
  options,
  onChange,
  className = 'w-44',
  hideLabel = false,
}: {
  label: string
  /** For filter bars, where the chosen value already says what it is. */
  hideLabel?: boolean
  value: string
  options: Option[]
  onChange: (value: string) => void
  className?: string
}) {
  return (
    <Select.Root items={options} value={value} onValueChange={(next) => onChange(next ?? '')}>
      <div className={hideLabel ? 'relative' : labelClass}>
        <Select.Label className={hideLabel ? 'sr-only' : undefined}>{label}</Select.Label>
        <Select.Trigger
          className={`${fieldClass} flex cursor-pointer items-center justify-between gap-2 hover:border-foreground/40 data-[popup-open]:border-ring ${className}`}
        >
          <Select.Value className="truncate" />
          <Select.Icon className="text-muted-foreground transition-transform data-[popup-open]:rotate-180">
            <ChevronDown className="size-4" />
          </Select.Icon>
        </Select.Trigger>
      </div>
      <Select.Portal>
        <Select.Positioner
          sideOffset={6}
          alignItemWithTrigger={false}
          className="z-50 outline-none select-none"
        >
          <Select.Popup className="popup max-h-[min(20rem,var(--available-height))] min-w-[var(--anchor-width)] overflow-y-auto rounded-xl border border-border bg-popover p-1.5 text-popover-foreground outline-none">
            {options.map((option) => (
              <Select.Item
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                className="flex min-h-9 cursor-pointer items-center justify-between gap-6 rounded-md px-2.5 text-[15px] outline-none data-[disabled]:cursor-default data-[disabled]:opacity-50 data-[highlighted]:bg-white/8"
              >
                <Select.ItemText>{option.label}</Select.ItemText>
                <Select.ItemIndicator className="text-lamp">
                  <Check className="size-4" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}

export function SwitchField({
  checked,
  onChange,
  children,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
}) {
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-3 text-[15px]">
      <Switch.Root
        checked={checked}
        onCheckedChange={onChange}
        className="flex h-6 w-10 shrink-0 items-center rounded-full bg-input p-0.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background data-[checked]:bg-primary"
      >
        <Switch.Thumb className="size-5 rounded-full bg-foreground transition-transform data-[checked]:translate-x-4 data-[checked]:bg-primary-foreground" />
      </Switch.Root>
      {children}
    </label>
  )
}

/** A few choices that are worth seeing at once. */
export function Segmented({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: Option[]
  onChange: (value: string) => void
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex max-w-full overflow-x-auto rounded-lg border border-border bg-card p-0.5"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="h-8 grow rounded-md px-3 text-[14px] font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-pressed:bg-secondary aria-pressed:text-foreground"
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

const statusOrder: VehicleStatus[] = ['active', 'idle', 'charging', 'offline', 'fault']

/** Status buttons with their counts; pressing the chosen one again shows everything. */
export function StatusFilter({
  value,
  statuses,
  onChange,
}: {
  value?: VehicleStatus
  /** The status of every vehicle that the other filters let through. */
  statuses?: VehicleStatus[]
  onChange: (value?: VehicleStatus) => void
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Show only one status">
      {statusOrder.map((status) => (
        <button
          key={status}
          type="button"
          aria-pressed={value === status}
          onClick={() => onChange(value === status ? undefined : status)}
          className="flex h-8 items-center gap-2 rounded-lg border border-border px-2.5 text-[14px] text-muted-foreground transition-colors outline-none hover:border-foreground/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:bg-secondary aria-pressed:text-foreground"
        >
          <StatusDot status={status} />
          {capitalize(status)}
          {statuses && (
            <span className="font-medium text-foreground tabular-nums">
              {statuses.filter((item) => item === status).length}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
