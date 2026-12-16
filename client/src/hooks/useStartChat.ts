import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { getErrorMessage } from '@/services/api'
import { useCreateChat } from './useChats'

/** Creates a chat scoped to the given documents (empty = whole workspace) and opens it. */
export function useStartChat() {
  const navigate = useNavigate()
  const createChat = useCreateChat()

  const start = (workspaceId: string, documentIds: string[] = [], title?: string) =>
    createChat.mutate(
      { workspaceId, documentIds, title },
      {
        onSuccess: (chat) => navigate(`/chat/${chat._id}`),
        onError: (error) => toast.error(getErrorMessage(error, 'Could not start a chat')),
      },
    )

  return { start, isPending: createChat.isPending }
}
