import { FileText, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { DocumentActions } from '@/components/documents/DocumentActions'
import { DocumentStatusBadge } from '@/components/documents/DocumentStatusBadge'
import { FileTypeIcon } from '@/components/documents/FileTypeIcon'
import { UploadDropzone } from '@/components/documents/UploadDropzone'
import { UploadList } from '@/components/documents/UploadList'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useDebounce } from '@/hooks/useDebounce'
import { useDocuments } from '@/hooks/useDocuments'
import { useUploadQueue } from '@/hooks/useUploadQueue'
import { useCurrentWorkspace } from '@/hooks/useWorkspaces'
import { cn } from '@/lib/utils'
import { getErrorMessage } from '@/services/api'
import type { DocumentStatus } from '@/types'
import { formatBytes, formatDate } from '@/utils/format'

const FILTERS: { value: DocumentStatus | ''; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'ready', label: 'Ready' },
  { value: 'processing', label: 'Processing' },
  { value: 'failed', label: 'Failed' },
]

export default function DocumentsPage() {
  const { workspace } = useCurrentWorkspace()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<DocumentStatus | ''>('')
  const debouncedSearch = useDebounce(search.trim())
  const { data, isLoading, isError, error, refetch, isFetching } = useDocuments(workspace?._id, debouncedSearch, status)
  const uploads = useUploadQueue(workspace?._id)
  const filtered = !!debouncedSearch || !!status

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-8">
      <PageHeader
        title="Upload documents"
        description="Add PDF, DOCX or TXT files, then chat with them using the sidebar."
      />

      <section className="mb-8 space-y-3" aria-label="Upload documents">
        <UploadDropzone onFiles={uploads.addFiles} disabled={!workspace} />
        <UploadList items={uploads.items} />
      </section>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents by title…"
            className="pl-9"
            aria-label="Search documents"
          />
        </div>
        <div className="flex gap-1 rounded-md border bg-card p-1" role="group" aria-label="Filter by status">
          {FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={() => setStatus(f.value)}
              aria-pressed={status === f.value}
              className={cn(
                'rounded-md px-3 py-1 text-sm font-medium transition-colors',
                status === f.value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <Card className="divide-y">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 p-4">
              <Skeleton className="size-10" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-1/4" />
              </div>
            </div>
          ))}
        </Card>
      ) : isError ? (
        <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
      ) : !data?.length ? (
        filtered ? (
          <EmptyState icon={Search} title="No matching documents" description="Try a different search or filter." />
        ) : (
          <EmptyState
            icon={FileText}
            title="No documents yet"
            description="Drop your first PDF, DOCX or TXT file above. We’ll index it so you can ask questions about it."
          />
        )
      ) : (
        <Card className={cn('overflow-hidden transition-opacity', isFetching && !isLoading && 'opacity-90')}>
          <div className="hidden grid-cols-[1fr_120px_90px_90px_120px_44px] gap-4 border-b bg-muted/40 px-4 py-2.5 text-xs font-medium tracking-wide text-muted-foreground uppercase md:grid">
            <span>Name</span>
            <span>Status</span>
            <span>Pages</span>
            <span>Size</span>
            <span>Uploaded</span>
            <span />
          </div>
          <ul className="divide-y">
            {data.map((doc) => (
              <li
                key={doc._id}
                className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-muted/40 md:grid-cols-[1fr_120px_90px_90px_120px_44px]"
              >
                <Link to={`/documents/${doc._id}`} className="flex min-w-0 items-center gap-3">
                  <FileTypeIcon type={doc.fileType} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium hover:text-accent-foreground">{doc.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {doc.status === 'failed' && doc.errorMessage ? (
                        <span className="text-destructive">{doc.errorMessage}</span>
                      ) : (
                        doc.originalName
                      )}
                    </span>
                    <span className="mt-1 flex items-center gap-2 md:hidden">
                      <DocumentStatusBadge status={doc.status} />
                      <span className="text-xs text-muted-foreground">
                        {formatBytes(doc.fileSize)} · {formatDate(doc.createdAt)}
                      </span>
                    </span>
                  </span>
                </Link>
                <span className="hidden md:block">
                  <DocumentStatusBadge status={doc.status} />
                </span>
                <span className="hidden text-sm text-muted-foreground md:block">{doc.totalPages || '—'}</span>
                <span className="hidden text-sm text-muted-foreground md:block">{formatBytes(doc.fileSize)}</span>
                <span className="hidden text-sm text-muted-foreground md:block">{formatDate(doc.createdAt)}</span>
                <DocumentActions document={doc} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
