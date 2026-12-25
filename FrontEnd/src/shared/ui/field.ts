/** One look for every text field and select. 16px on phones, or iOS zooms the page on focus. */
export const fieldClass =
  'h-10 min-w-0 rounded-lg border border-input bg-card px-3 text-base text-foreground sm:text-[15px] transition-colors outline-none placeholder:text-muted-foreground/80 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 aria-invalid:border-destructive'

export const labelClass = 'grid gap-1.5 text-[13px] text-muted-foreground'

/** The surface for charts, forms and dashboard widgets. Lists sit straight on the page. */
export const panelClass = 'overflow-hidden rounded-2xl border border-border bg-card/60'

/** Pages of text and tables stop here; maps run to the window edge. */
export const pageClass = 'max-w-[1440px]'

export const sectionHeadingClass = 'text-lg leading-tight font-medium'

/** A row in such a list. */
export const rowClass =
  'transition-colors outline-none hover:bg-white/4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset'

export const textButtonClass =
  'inline-flex min-h-9 items-center text-[14px] text-muted-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring'
