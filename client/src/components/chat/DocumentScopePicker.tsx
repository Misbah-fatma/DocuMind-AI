import { Check, Files } from 'lucide-react'
import { FileTypeIcon } from '@/components/documents/FileTypeIcon'
import { cn } from '@/lib/utils'
import type { DocumentItem } from '@/types'

interface DocumentScopePickerProps {
  documents: DocumentItem[]
  selected: string[]
  onChange: (ids: string[]) => void
}

/** Choose which ready documents a new chat searches. Empty selection = all documents. */
export function DocumentScopePicker({ documents, selected, onChange }: DocumentScopePickerProps) {
  const ready = documents.filter((d) => d.status === 'ready')
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id])
  const allSelected = selected.length === 0

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => onChange([])}
        className={cn(
          'flex w-full items-center gap-3 rounded-md border p-3 text-left transition-colors',
          allSelected ? 'border-accent-foreground bg-accent/50' : 'hover:bg-muted',
        )}
        aria-pressed={allSelected}
      >
        <span className="flex size-10 items-center justify-center rounded-md bg-accent text-accent-foreground">
          <Files className="size-5" />
        </span>
        <span className="flex-1">
          <span className="block text-sm font-medium">All documents</span>
          <span className="block text-xs text-muted-foreground">Search every ready document in this workspace ({ready.length})</span>
        </span>
        {allSelected && <Check className="size-4 text-accent-foreground" />}
      </button>

      <div className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2">
        {ready.map((doc) => {
          const isSelected = selected.includes(doc._id)
          return (
            <button
              key={doc._id}
              type="button"
              onClick={() => toggle(doc._id)}
              aria-pressed={isSelected}
              className={cn(
                'flex items-center gap-3 rounded-md border p-2.5 text-left transition-colors',
                isSelected ? 'border-accent-foreground bg-accent/50' : 'hover:bg-muted',
              )}
            >
              <FileTypeIcon type={doc.fileType} className="size-8" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{doc.title}</span>
                <span className="block text-xs text-muted-foreground">{doc.totalPages} pages</span>
              </span>
              {isSelected && <Check className="size-4 shrink-0 text-accent-foreground" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
