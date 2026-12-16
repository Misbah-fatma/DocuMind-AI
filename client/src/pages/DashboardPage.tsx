import { FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { DocumentStatusBadge } from '@/components/documents/DocumentStatusBadge'
import { FileTypeIcon } from '@/components/documents/FileTypeIcon'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hooks/useAuth'
import { useDocuments } from '@/hooks/useDocuments'
import { useCurrentWorkspace, useWorkspaceStats } from '@/hooks/useWorkspaces'
import { getErrorMessage } from '@/services/api'
import { formatBytes, formatRelativeTime, pluralize } from '@/utils/format'

function Stat({ label, value, note }: { label: string; value?: number | string; note?: string }) {
  return (
    <div className="px-5 py-4 first:pl-0">
      <p className="label-mono">{label}</p>
      {value === undefined ? (
        <Skeleton className="mt-2 h-8 w-14" />
      ) : (
        <p className="mt-1 font-display text-4xl">{value}</p>
      )}
      {note && <p className="mt-1 font-mono text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

function greeting() {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { workspace } = useCurrentWorkspace()
  const stats = useWorkspaceStats(workspace?._id)
  const documents = useDocuments(workspace?._id)
  const s = stats.data

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-10">
      <PageHeader
        title={`${greeting()}, ${user?.name.split(' ')[0] ?? ''}`}
        description={workspace && `An overview of ${workspace.name}.`}
      />

      {stats.isError ? (
        <ErrorState message={getErrorMessage(stats.error)} onRetry={() => stats.refetch()} className="mb-10" />
      ) : (
        <div className="mb-12 grid grid-cols-2 divide-x border-b lg:grid-cols-4">
          <Stat
            label="Documents"
            value={s?.documents}
            note={s && `${s.readyDocuments} ready${s.processingDocuments ? `, ${s.processingDocuments} processing` : ''}`}
          />
          <Stat label="Pages indexed" value={s?.totalPages.toLocaleString()} note={s && formatBytes(s.storageBytes)} />
          <Stat label="Chats" value={s?.chats} />
          <Stat label="Questions" value={s?.questions} />
        </div>
      )}

      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-xl">Latest documents</h2>
        <Link to="/documents" className="text-sm text-accent-foreground underline underline-offset-4">
          See all
        </Link>
      </div>

      {documents.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : documents.isError ? (
        <ErrorState message={getErrorMessage(documents.error)} onRetry={() => documents.refetch()} />
      ) : documents.data?.length ? (
        <ul className="divide-y border-y">
          {documents.data.slice(0, 6).map((doc) => (
            <li key={doc._id}>
              <Link to={`/documents/${doc._id}`} className="flex items-center gap-4 py-3 transition-colors hover:bg-muted/60">
                <FileTypeIcon type={doc.fileType} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{doc.title}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {doc.totalPages ? `${pluralize(doc.totalPages, 'page')} · ` : ''}
                    {formatBytes(doc.fileSize)} · {formatRelativeTime(doc.createdAt)}
                  </p>
                </div>
                <DocumentStatusBadge status={doc.status} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={FileText}
          title="Nothing here yet"
          description="Upload a PDF, DOCX or TXT file and it will show up here."
          action={
            <Link to="/documents" className="text-sm text-accent-foreground underline underline-offset-4">
              Go to uploads
            </Link>
          }
        />
      )}
    </div>
  )
}
