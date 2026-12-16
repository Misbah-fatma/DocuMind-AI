import { AlertTriangle, ArrowLeft, Check, Download, FileQuestion, Loader2, MessageSquare, RotateCw } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { EmptyState, ErrorState, FullPageLoader } from '@/components/common/States'
import { DocumentActions } from '@/components/documents/DocumentActions'
import { DocumentStatusBadge } from '@/components/documents/DocumentStatusBadge'
import { FileTypeIcon } from '@/components/documents/FileTypeIcon'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useDocument, useReprocessDocument } from '@/hooks/useDocuments'
import { useStartChat } from '@/hooks/useStartChat'
import { cn } from '@/lib/utils'
import { getErrorMessage } from '@/services/api'
import { documentService } from '@/services/documentService'
import type { DocumentItem, DocumentStatus } from '@/types'
import { formatBytes, formatDate } from '@/utils/format'

const STEPS: { label: string; description: string }[] = [
  { label: 'Uploaded', description: 'File stored securely' },
  { label: 'Processing', description: 'Extracting text, chunking and generating embeddings' },
  { label: 'Ready', description: 'Indexed and searchable' },
]

function stepState(status: DocumentStatus, index: number): 'done' | 'active' | 'pending' | 'failed' {
  const current = { uploaded: 0, processing: 1, ready: 2, failed: 1 }[status]
  if (status === 'ready') return 'done'
  if (status === 'failed' && index === 1) return 'failed'
  if (index < current) return 'done'
  if (index === current) return 'active'
  return 'pending'
}

function ProcessingTimeline({ document }: { document: DocumentItem }) {
  return (
    <ol className="space-y-4">
      {STEPS.map((step, i) => {
        const state = stepState(document.status, i)
        return (
          <li key={step.label} className="flex gap-3">
            <span
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
                state === 'done' && 'border-success bg-success text-white',
                state === 'active' && 'border-accent-foreground text-accent-foreground',
                state === 'failed' && 'border-destructive bg-destructive text-white',
                state === 'pending' && 'text-muted-foreground',
              )}
            >
              {state === 'done' ? (
                <Check className="size-3.5" />
              ) : state === 'active' ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : state === 'failed' ? (
                <AlertTriangle className="size-3.5" />
              ) : (
                i + 1
              )}
            </span>
            <div>
              <p className={cn('text-sm font-medium', state === 'pending' && 'text-muted-foreground')}>
                {state === 'failed' ? 'Processing failed' : step.label}
              </p>
              <p className="text-xs text-muted-foreground">{state === 'failed' ? document.errorMessage : step.description}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function Preview({ document, page }: { document: DocumentItem; page: string | null }) {
  const url = documentService.fileUrl(document._id)
  if (document.fileType === 'docx') {
    return (
      <EmptyState
        icon={FileQuestion}
        title="Preview not available for Word documents"
        description="Download the file to view it, or ask questions about it in a chat."
        action={
          <Button variant="outline" asChild>
            <a href={url} download={document.originalName}>
              <Download /> Download
            </a>
          </Button>
        }
        className="h-full min-h-[24rem]"
      />
    )
  }
  const src = document.fileType === 'pdf' && page ? `${url}#page=${encodeURIComponent(page)}` : url
  return (
    <iframe
      key={src}
      src={src}
      title={`Preview of ${document.title}`}
      className="h-[75vh] min-h-[28rem] w-full rounded-md border bg-white"
    />
  )
}

export default function DocumentDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { data: document, isLoading, isError, error, refetch } = useDocument(id)
  const reprocess = useReprocessDocument()
  const { start, isPending: startingChat } = useStartChat()

  if (isLoading) return <FullPageLoader />
  if (isError || !document) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-8">
        <ErrorState message={getErrorMessage(error, 'Document not found')} onRetry={() => refetch()} />
      </div>
    )
  }

  const uploader = typeof document.uploadedBy === 'object' ? document.uploadedBy.name : undefined
  const meta = [
    ['Type', document.fileType.toUpperCase()],
    ['Size', formatBytes(document.fileSize)],
    ['Pages', document.totalPages ? document.totalPages.toLocaleString() : '—'],
    ['Chunks indexed', document.totalChunks ? document.totalChunks.toLocaleString() : '—'],
    ['Uploaded', formatDate(document.createdAt)],
    ...(uploader ? [['Uploaded by', uploader]] : []),
  ]

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-8">
      <Link to="/documents" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Documents
      </Link>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <FileTypeIcon type={document.fileType} className="size-12" />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold tracking-tight">{document.title}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <DocumentStatusBadge status={document.status} />
              <span className="truncate">{document.originalName}</span>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {document.status === 'failed' && (
            <Button
              variant="outline"
              loading={reprocess.isPending}
              onClick={() =>
                reprocess.mutate(document._id, {
                  onSuccess: () => toast.success('Processing restarted'),
                  onError: (e) => toast.error(getErrorMessage(e)),
                })
              }
            >
              <RotateCw /> Retry
            </Button>
          )}
          <Button
            disabled={document.status !== 'ready'}
            loading={startingChat}
            onClick={() => start(document.workspaceId, [document._id], document.title)}
          >
            <MessageSquare /> Chat with document
          </Button>
          <DocumentActions document={document} onDeleted={() => navigate('/documents', { replace: true })} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          <Preview document={document} page={params.get('page')} />
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Processing status</CardTitle>
            </CardHeader>
            <CardContent>
              <ProcessingTimeline document={document} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2.5 text-sm">
                {meta.map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="truncate font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
