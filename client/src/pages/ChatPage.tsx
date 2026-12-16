import { zodResolver } from '@hookform/resolvers/zod'
import { FileText, Files, MoreHorizontal, Pencil, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { ChatInput } from '@/components/chat/ChatInput'
import { ChatMessage, TypingIndicator } from '@/components/chat/ChatMessage'
import { DocumentScopePicker } from '@/components/chat/DocumentScopePicker'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { EmptyState, ErrorState, FullPageLoader } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  useAskQuestion,
  useChat,
  useCreateChat,
  useDeleteChat,
  useIsAnswering,
  useMessages,
  useRenameChat,
} from '@/hooks/useChats'
import { useDocuments } from '@/hooks/useDocuments'
import { useCurrentWorkspace } from '@/hooks/useWorkspaces'
import { getErrorMessage } from '@/services/api'
import type { Chat, DocumentRef } from '@/types'

const SUGGESTIONS = [
  'Summarize the key points',
  'What is the main objective?',
  'Explain the methodology',
  'What are the limitations?',
]

function Suggestions({ onPick }: { onPick: (q: string) => void }) {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {SUGGESTIONS.map((q) => (
        <button
          key={q}
          type="button"
          onClick={() => onPick(q)}
          className="rounded-md border border-input px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:border-ring/60 hover:text-foreground"
        >
          {q}
        </button>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* New chat: choose scope, ask first question                          */
/* ------------------------------------------------------------------ */

function NewChat() {
  const navigate = useNavigate()
  const { workspace } = useCurrentWorkspace()
  const documents = useDocuments(workspace?._id)
  const createChat = useCreateChat()
  const ask = useAskQuestion()
  const [selected, setSelected] = useState<string[]>([])
  const [draft, setDraft] = useState('')

  const ready = documents.data?.filter((d) => d.status === 'ready') ?? []
  const processing = documents.data?.filter((d) => d.status === 'uploaded' || d.status === 'processing') ?? []

  const submit = async (content: string) => {
    if (!workspace) return
    try {
      const chat = await createChat.mutateAsync({ workspaceId: workspace._id, documentIds: selected })
      ask.mutate({ chatId: chat._id, content })
      navigate(`/chat/${chat._id}`)
    } catch (error) {
      setDraft(content)
      toast.error(getErrorMessage(error, 'Could not start a chat'))
    }
  }

  if (documents.isLoading) return <FullPageLoader />
  if (documents.isError) {
    return (
      <div className="p-8">
        <ErrorState message={getErrorMessage(documents.error)} onRetry={() => documents.refetch()} />
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center gap-8 p-4 sm:p-8">
      <div>
        <h1 className="text-4xl">What do you want to know?</h1>
        <p className="mt-2 text-sm text-muted-foreground">Every answer cites the page it came from.</p>
      </div>

      {ready.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={processing.length ? 'Your documents are still processing' : 'No documents ready yet'}
          description={
            processing.length
              ? `${processing.length} document(s) are being indexed. This usually takes under a minute.`
              : 'Upload a document first — then come back to ask questions about it.'
          }
          action={
            !processing.length && (
              <Button asChild>
                <Link to="/documents">
                  <Upload /> Upload documents
                </Link>
              </Button>
            )
          }
        />
      ) : (
        <>
          <div>
            <p className="label-mono mb-2">Search in</p>
            <DocumentScopePicker documents={ready} selected={selected} onChange={setSelected} />
          </div>
          <div className="space-y-4">
            <ChatInput onSubmit={submit} disabled={createChat.isPending} autoFocus value={draft} onValueChange={setDraft} />
            <Suggestions onPick={(q) => void submit(q)} />
          </div>
        </>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Existing chat                                                       */
/* ------------------------------------------------------------------ */

const renameSchema = z.object({ title: z.string().trim().min(1, 'Title is required').max(120) })

function RenameDialog({ chat, open, onOpenChange }: { chat: Chat; open: boolean; onOpenChange: (v: boolean) => void }) {
  const rename = useRenameChat()
  const form = useForm<{ title: string }>({ resolver: zodResolver(renameSchema), values: { title: chat.title } })
  const onSubmit = form.handleSubmit(({ title }) =>
    rename.mutate(
      { id: chat._id, title },
      { onSuccess: () => onOpenChange(false), onError: (e) => toast.error(getErrorMessage(e)) },
    ),
  )
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <form onSubmit={onSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Rename chat</DialogTitle>
          </DialogHeader>
          <Input autoFocus aria-label="Chat title" {...form.register('title')} />
          {form.formState.errors.title && <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={rename.isPending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ScopeBadges({ documents }: { documents: (string | DocumentRef)[] }) {
  const refs = documents.filter((d): d is DocumentRef => typeof d === 'object')
  if (!refs.length) {
    return (
      <Badge variant="secondary">
        <Files /> All documents
      </Badge>
    )
  }
  return (
    <div className="flex min-w-0 flex-wrap gap-1.5">
      {refs.slice(0, 3).map((d) => (
        <Link key={d._id} to={`/documents/${d._id}`}>
          <Badge variant="secondary" className="max-w-48 hover:bg-secondary/70">
            <FileText /> <span className="truncate">{d.title}</span>
          </Badge>
        </Link>
      ))}
      {refs.length > 3 && <Badge variant="secondary">+{refs.length - 3} more</Badge>}
    </div>
  )
}

function ExistingChat({ chatId }: { chatId: string }) {
  const navigate = useNavigate()
  const chat = useChat(chatId)
  const messages = useMessages(chatId)
  const ask = useAskQuestion()
  const remove = useDeleteChat()
  const [renameOpen, setRenameOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  const list = messages.data ?? []
  const waiting = useIsAnswering(chatId)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [list.length, waiting])

  if (chat.isLoading || messages.isLoading) return <FullPageLoader />
  if (chat.isError || !chat.data) {
    return (
      <div className="mx-auto max-w-2xl p-8">
        <ErrorState message={getErrorMessage(chat.error, 'Chat not found')} onRetry={() => chat.refetch()} />
      </div>
    )
  }

  const send = (content: string) =>
    ask.mutate({ chatId, content }, { onError: () => setDraft(content) })

  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 items-center gap-3 border-b px-4 py-3 sm:px-6">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg">{chat.data.title}</h1>
          <div className="mt-1">
            <ScopeBadges documents={chat.data.documentIds} />
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Chat options">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setRenameOpen(true)}>
              <Pencil /> Rename
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
              <Trash2 /> Delete chat
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6">
          {messages.isError && <ErrorState message={getErrorMessage(messages.error)} onRetry={() => messages.refetch()} />}
          {list.length === 0 && !messages.isError && (
            <div className="py-12 text-center">
              <p className="mb-4 text-sm text-muted-foreground">Ask anything about the documents in this chat.</p>
              <Suggestions onPick={send} />
            </div>
          )}
          {list.map((message) => (
            <ChatMessage key={message._id} message={message} />
          ))}
          {waiting && <TypingIndicator />}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="shrink-0 border-t bg-background px-4 pt-3 pb-4 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <ChatInput onSubmit={send} disabled={waiting} autoFocus value={draft} onValueChange={setDraft} />
        </div>
      </div>

      <RenameDialog chat={chat.data} open={renameOpen} onOpenChange={setRenameOpen} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete chat?"
        description="This conversation and all its messages will be permanently deleted."
        confirmLabel="Delete chat"
        loading={remove.isPending}
        onConfirm={() =>
          remove.mutate(chatId, {
            onSuccess: () => {
              toast.success('Chat deleted')
              navigate('/chats', { replace: true })
            },
            onError: (e) => toast.error(getErrorMessage(e)),
          })
        }
      />
    </div>
  )
}

export default function ChatPage() {
  const { chatId } = useParams<{ chatId: string }>()
  return chatId ? <ExistingChat key={chatId} chatId={chatId} /> : <NewChat />
}
