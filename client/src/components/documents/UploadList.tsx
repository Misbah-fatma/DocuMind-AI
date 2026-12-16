import { AlertCircle, CheckCircle2, FileText, Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Progress } from '@/components/ui/progress'
import type { UploadItem } from '@/hooks/useUploadQueue'
import { formatBytes } from '@/utils/format'

export function UploadList({ items, onNavigate }: { items: UploadItem[]; onNavigate?: () => void }) {
  if (!items.length) return null
  return (
    <ul className="space-y-2" aria-label="Uploads">
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-3 rounded-md border bg-card p-3">
          <FileText className="size-5 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              {item.document ? (
                <Link
                  to={`/documents/${item.document._id}`}
                  onClick={onNavigate}
                  className="truncate text-sm font-medium hover:text-accent-foreground hover:underline"
                >
                  {item.file.name}
                </Link>
              ) : (
                <p className="truncate text-sm font-medium">{item.file.name}</p>
              )}
              <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(item.file.size)}</span>
            </div>
            {item.state === 'uploading' && <Progress value={item.progress} className="mt-2" />}
            {item.state === 'queued' && <p className="mt-1 text-xs text-muted-foreground">Waiting…</p>}
            {item.state === 'done' && (
              <p className="mt-1 text-xs text-muted-foreground">Uploaded — AI processing has started</p>
            )}
            {item.state === 'error' && <p className="mt-1 text-xs text-destructive">{item.error}</p>}
          </div>
          {item.state === 'uploading' && <Loader2 className="size-4 shrink-0 animate-spin text-accent-foreground" />}
          {item.state === 'done' && <CheckCircle2 className="size-4 shrink-0 text-success" />}
          {item.state === 'error' && <AlertCircle className="size-4 shrink-0 text-destructive" />}
        </li>
      ))}
    </ul>
  )
}
