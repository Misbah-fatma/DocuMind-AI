import { Download, ExternalLink, MessageSquare, MoreHorizontal, RotateCw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useDeleteDocument, useReprocessDocument } from '@/hooks/useDocuments'
import { useStartChat } from '@/hooks/useStartChat'
import { getErrorMessage } from '@/services/api'
import { documentService } from '@/services/documentService'
import type { DocumentItem } from '@/types'

export function DocumentActions({ document, onDeleted }: { document: DocumentItem; onDeleted?: () => void }) {
  const navigate = useNavigate()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const remove = useDeleteDocument()
  const reprocess = useReprocessDocument()
  const { start } = useStartChat()

  const handleDelete = () =>
    remove.mutate(document._id, {
      onSuccess: () => {
        toast.success(`Deleted “${document.title}”`)
        setConfirmOpen(false)
        onDeleted?.()
      },
      onError: (error) => toast.error(getErrorMessage(error, 'Could not delete the document')),
    })

  const handleRetry = () =>
    reprocess.mutate(document._id, {
      onSuccess: () => toast.success('Processing restarted'),
      onError: (error) => toast.error(getErrorMessage(error)),
    })

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${document.title}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => navigate(`/documents/${document._id}`)}>
            <ExternalLink /> Open details
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={document.status !== 'ready'}
            onSelect={() => start(document.workspaceId, [document._id], document.title)}
          >
            <MessageSquare /> Chat with document
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <a href={documentService.fileUrl(document._id)} download={document.originalName}>
              <Download /> Download original
            </a>
          </DropdownMenuItem>
          {document.status === 'failed' && (
            <DropdownMenuItem onSelect={handleRetry}>
              <RotateCw /> Retry processing
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirmOpen(true)}>
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete document?"
        description={
          <>
            “{document.title}” and its indexed content will be permanently removed. Past answers that cited it will keep
            their text.
          </>
        }
        confirmLabel="Delete document"
        loading={remove.isPending}
        onConfirm={handleDelete}
      />
    </>
  )
}
