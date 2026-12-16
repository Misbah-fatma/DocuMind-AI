import { ChevronDown, FileText } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'
import type { Source } from '@/types'

function SourceCard({ source, active, onSelect }: { source: Source; active: boolean; onSelect: () => void }) {
  const ref = useRef<HTMLLIElement>(null)
  const [open, setOpen] = useState(false)
  // A card is expanded when opened manually or when its citation is active.
  const expanded = open || active

  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [active])

  const toggle = () => {
    if (expanded) {
      setOpen(false)
      if (active) onSelect()
    } else {
      setOpen(true)
    }
  }

  return (
    <li
      ref={ref}
      className={cn(
        'rounded-md border bg-card text-sm transition-shadow',
        active && 'border-ring/60 ring-2 ring-ring/15',
      )}
    >
      <button
        type="button"
        onClick={toggle}
        className="flex w-full items-center gap-2.5 px-3 py-2 text-left"
        aria-expanded={expanded}
      >
        <span className="flex size-5 shrink-0 items-center justify-center rounded-sm bg-accent font-mono text-[0.68rem] font-medium text-accent-foreground">
          {source.sourceId.slice(1)}
        </span>
        <FileText className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate font-medium">{source.documentTitle}</span>
        <span className="shrink-0 font-mono text-xs text-muted-foreground">p. {source.pageNumber}</span>
        <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', expanded && 'rotate-180')} />
      </button>
      {expanded && (
        <div className="border-t px-3 py-2.5">
          <p className="text-[0.83rem] leading-relaxed whitespace-pre-line text-muted-foreground">“{source.excerpt}”</p>
          <Link
            to={`/documents/${source.documentId}?page=${source.pageNumber}`}
            className="mt-2 inline-block text-xs font-medium text-accent-foreground hover:underline"
          >
            Open page {source.pageNumber} →
          </Link>
        </div>
      )}
    </li>
  )
}

export function SourceList({
  sources,
  activeSourceId,
  onSelect,
}: {
  sources: Source[]
  activeSourceId?: string | null
  onSelect: (id: string) => void
}) {
  if (!sources.length) return null
  return (
    <div className="mt-3">
      <p className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">Sources</p>
      <ul className="space-y-1.5">
        {sources.map((source) => (
          <SourceCard
            key={source.sourceId}
            source={source}
            active={activeSourceId === source.sourceId}
            onSelect={() => onSelect(source.sourceId)}
          />
        ))}
      </ul>
    </div>
  )
}
