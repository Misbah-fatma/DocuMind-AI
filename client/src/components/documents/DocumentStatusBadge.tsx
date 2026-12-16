import { AlertCircle, CheckCircle2, Clock, Loader2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { DocumentStatus } from '@/types'

const CONFIG = {
  uploaded: { label: 'Queued', variant: 'secondary', Icon: Clock, spin: false },
  processing: { label: 'Processing', variant: 'warning', Icon: Loader2, spin: true },
  ready: { label: 'Ready', variant: 'success', Icon: CheckCircle2, spin: false },
  failed: { label: 'Failed', variant: 'destructive', Icon: AlertCircle, spin: false },
} as const

export function DocumentStatusBadge({ status }: { status: DocumentStatus }) {
  const { label, variant, Icon, spin } = CONFIG[status]
  return (
    <Badge variant={variant}>
      <Icon className={spin ? 'animate-spin' : undefined} />
      {label}
    </Badge>
  )
}
