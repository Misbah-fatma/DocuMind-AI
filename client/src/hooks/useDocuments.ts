import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { documentService } from '@/services/documentService'
import type { DocumentItem, DocumentStatus } from '@/types'
import { queryKeys } from './queryKeys'

const POLL_MS = 2500
export const isInProgress = (status: DocumentStatus) => status === 'uploaded' || status === 'processing'

export function useDocuments(workspaceId: string | undefined, search = '', status: DocumentStatus | '' = '') {
  return useQuery({
    queryKey: queryKeys.documentList(workspaceId ?? '', search, status),
    queryFn: () => documentService.list({ workspaceId: workspaceId!, search: search || undefined, status: status || undefined }),
    enabled: !!workspaceId,
    // Poll while anything is still being processed.
    refetchInterval: (query) => (query.state.data?.some((d) => isInProgress(d.status)) ? POLL_MS : false),
  })
}

export function useDocument(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.document(id ?? ''),
    queryFn: () => documentService.get(id!),
    enabled: !!id,
    refetchInterval: (query) => (query.state.data && isInProgress(query.state.data.status) ? POLL_MS : false),
  })
}

function useInvalidateDocuments() {
  const queryClient = useQueryClient()
  return (doc?: Pick<DocumentItem, '_id' | 'workspaceId'>) => {
    queryClient.invalidateQueries({ queryKey: ['documents'] })
    queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    if (doc) queryClient.invalidateQueries({ queryKey: queryKeys.document(doc._id) })
  }
}

export function useUploadDocument() {
  const invalidate = useInvalidateDocuments()
  return useMutation({
    mutationFn: ({ workspaceId, file, onProgress }: { workspaceId: string; file: File; onProgress?: (p: number) => void }) =>
      documentService.upload(workspaceId, file, onProgress),
    onSuccess: (doc) => invalidate(doc),
  })
}

export function useReprocessDocument() {
  const invalidate = useInvalidateDocuments()
  return useMutation({
    mutationFn: documentService.reprocess,
    onSuccess: (doc) => invalidate(doc),
  })
}

export function useDeleteDocument() {
  const queryClient = useQueryClient()
  const invalidate = useInvalidateDocuments()
  return useMutation({
    mutationFn: documentService.remove,
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.document(id) })
      queryClient.invalidateQueries({ queryKey: ['chats'] })
      invalidate()
    },
  })
}
