import { cn } from '@/lib/utils'
import type { FileType } from '@/types'

const STYLES: Record<FileType, string> = {
  pdf: 'text-accent-foreground',
  docx: 'text-[oklch(0.45_0.08_240)]',
  txt: 'text-muted-foreground',
}

export function FileTypeIcon({ type, className }: { type: FileType; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-11 w-9 shrink-0 items-end justify-center rounded-sm border border-input bg-card pb-1.5 font-mono text-[0.6rem] font-medium uppercase',
        STYLES[type],
        className,
      )}
      aria-label={`${type.toUpperCase()} file`}
    >
      {type}
    </span>
  )
}
