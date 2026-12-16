import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getErrorMessage } from '@/services/api'
import { chatService } from '@/services/chatService'
import type { Chat, Message } from '@/types'
import { queryKeys } from './queryKeys'

export function useChats(workspaceId: string | undefined, search = '') {
  return useQuery({
    queryKey: queryKeys.chatList(workspaceId ?? '', search),
    queryFn: () => chatService.list(workspaceId!, search),
    enabled: !!workspaceId,
  })
}

export function useChat(id: string | undefined) {
  return useQuery({ queryKey: queryKeys.chat(id ?? ''), queryFn: () => chatService.get(id!), enabled: !!id })
}

export function useMessages(chatId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.messages(chatId ?? ''),
    queryFn: () => chatService.messages(chatId!),
    enabled: !!chatId,
  })
}

export function useCreateChat() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: chatService.create,
    onSuccess: (chat) => queryClient.invalidateQueries({ queryKey: queryKeys.chats(chat.workspaceId) }),
  })
}

export function useRenameChat() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => chatService.rename(id, title),
    onSuccess: (chat) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.chat(chat._id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.chats(chat.workspaceId) })
    },
  })
}

export function useDeleteChat() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: chatService.remove,
    onSuccess: (_d, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.chat(id) })
      queryClient.invalidateQueries({ queryKey: ['chats'] })
    },
  })
}

const ASK_MUTATION_KEY = ['ask'] as const
interface AskVariables {
  chatId: string
  content: string
}

/** True while a question is in flight for this chat — survives remounts and navigation. */
export function useIsAnswering(chatId: string) {
  const pending = useMutationState({
    filters: { mutationKey: ASK_MUTATION_KEY, status: 'pending' },
    select: (mutation) => (mutation.state.variables as AskVariables | undefined)?.chatId,
  })
  return pending.includes(chatId)
}

/**
 * Sends a question with an optimistic user message; rolls back if the request fails.
 * The chat id is passed per call so it works for a chat created moments earlier.
 * Hook-level callbacks still run if the component unmounts (e.g. after navigation).
 */
export function useAskQuestion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationKey: ASK_MUTATION_KEY,
    mutationFn: ({ chatId, content }: AskVariables) => chatService.ask(chatId, content),
    onMutate: async ({ chatId, content }) => {
      const key = queryKeys.messages(chatId)
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<Message[]>(key)
      const optimistic: Message = {
        _id: `pending-${Date.now()}`,
        chatId,
        role: 'user',
        content,
        sources: [],
        createdAt: new Date().toISOString(),
        pending: true,
      }
      queryClient.setQueryData<Message[]>(key, (old = []) => [...old, optimistic])
      return { previous, key }
    },
    onError: (error, _vars, context) => {
      if (context) queryClient.setQueryData(context.key, context.previous ?? [])
      toast.error(getErrorMessage(error, 'Could not get an answer. Please try again.'))
    },
    onSuccess: (data, { chatId }) => {
      const fresh = [data.userMessage, data.assistantMessage]
      const freshIds = new Set(fresh.map((m) => m._id))
      // A refetch may already contain the user message, so dedupe by id.
      queryClient.setQueryData<Message[]>(queryKeys.messages(chatId), (old = []) => [
        ...old.filter((m) => !m.pending && !freshIds.has(m._id)),
        ...fresh,
      ])
      queryClient.setQueryData<Chat>(queryKeys.chat(chatId), (old) =>
        old ? { ...old, title: data.chat.title, updatedAt: data.chat.updatedAt } : old,
      )
      queryClient.invalidateQueries({ queryKey: queryKeys.chats(data.chat.workspaceId) })
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },
  })
}
