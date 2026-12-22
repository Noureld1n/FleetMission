import { ChevronLeft } from 'lucide-react'
import { Link } from 'react-router'

export function BackLink({ to, children }: { to: string; children: string }) {
  return (
    <Link
      viewTransition
      to={to}
      className="-ml-2 inline-flex h-9 items-center gap-1 rounded-full pr-3 pl-1.5 text-[14px] font-medium text-muted-foreground transition-colors outline-none hover:bg-white/6 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ChevronLeft className="size-4" aria-hidden="true" />
      {children}
    </Link>
  )
}
