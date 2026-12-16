import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

export function Logo({ to = '/', className }: { to?: string; className?: string }) {
  return (
    <Link to={to} className={cn('flex items-baseline gap-2', className)}>
      <span className="font-display text-xl font-medium tracking-tight">DocuMind</span>
      <span className="size-1.5 rounded-full bg-accent-foreground" aria-hidden />
    </Link>
  )
}
