import type { ReactNode } from 'react'

/** Every page opens with one sentence on the current situation. */
export function PageHeading({
  title,
  description,
  action,
}: {
  title: string
  description?: ReactNode
  action?: ReactNode
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="min-w-0">
        <h2 className="text-[1.75rem] leading-[1.15] font-medium tracking-[-0.015em] text-balance break-words">
          {title}
        </h2>
        {description && (
          <p className="mt-2 max-w-prose text-[15px] text-muted-foreground">{description}</p>
        )}
      </div>
      {action}
    </header>
  )
}
