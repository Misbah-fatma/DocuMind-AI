import { History, MessageSquare, MessageSquarePlus, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useChats, useDeleteChat } from '@/hooks/useChats'
import { useDebounce } from '@/hooks/useDebounce'
import { useCurrentWorkspace } from '@/hooks/useWorkspaces'
import { getErrorMessage } from '@/services/api'
import type { Chat } from '@/types'
import { formatRelativeTime } from '@/utils/format'

function scopeLabel(chat: Chat) {
  const titles = chat.documentIds.map((d) => (typeof d === 'object' ? d.title : null)).filter(Boolean)
  if (!titles.length) return 'All documents'
  return titles.length === 1 ? titles[0] : `${titles[0]} +${titles.length - 1} more`
}

export default function ChatHistoryPage() {
  const { workspace } = useCurrentWorkspace()
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search.trim())
  const { data, isLoading, isError, error, refetch } = useChats(workspace?._id, debounced)
  const remove = useDeleteChat()
  const [toDelete, setToDelete] = useState<Chat | null>(null)

  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-8">
      <PageHeader
        title="Chat history"
        description="Your past conversations in this workspace."
        actions={
          <Button asChild>
            <Link to="/chat">
              <MessageSquarePlus /> New chat
            </Link>
          </Button>
        }
      />

      <div className="relative mb-4">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search chats…" className="pl-9" aria-label="Search chats" />
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
      ) : !data?.length ? (
        debounced ? (
          <EmptyState icon={Search} title="No matching chats" description="Try a different search term." />
        ) : (
          <EmptyState
            icon={History}
            title="No conversations yet"
            description="Start a chat to ask questions about your documents."
            action={
              <Button asChild>
                <Link to="/chat">Start a chat</Link>
              </Button>
            }
          />
        )
      ) : (
        <Card className="divide-y overflow-hidden">
          {data.map((chat) => (
            <div key={chat._id} className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
                <MessageSquare className="size-4" />
              </span>
              <Link to={`/chat/${chat._id}`} className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium group-hover:text-accent-foreground">{chat.title}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {scopeLabel(chat)} · {formatRelativeTime(chat.updatedAt)}
                </p>
              </Link>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete ${chat.title}`}
                onClick={() => setToDelete(chat)}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 />
              </Button>
            </div>
          ))}
        </Card>
      )}

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Delete chat?"
        description={`“${toDelete?.title}” and all its messages will be permanently deleted.`}
        confirmLabel="Delete chat"
        loading={remove.isPending}
        onConfirm={() =>
          toDelete &&
          remove.mutate(toDelete._id, {
            onSuccess: () => {
              toast.success('Chat deleted')
              setToDelete(null)
            },
            onError: (e) => toast.error(getErrorMessage(e)),
          })
        }
      />
    </div>
  )
}
