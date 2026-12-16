import type { DocumentItem, DocumentStatus } from '@/types'
import { api } from './api'

export interface ListDocumentsParams {
  workspaceId: string
  search?: string
  status?: DocumentStatus
}

export const documentService = {
  async list(params: ListDocumentsParams) {
    const { data } = await api.get<{ documents: DocumentItem[] }>('/documents', { params })
    return data.documents
  },
  async get(id: string) {
    const { data } = await api.get<{ document: DocumentItem }>(`/documents/${id}`)
    return data.document
  },
  async upload(workspaceId: string, file: File, onProgress?: (percent: number) => void) {
    const form = new FormData()
    form.append('workspaceId', workspaceId)
    form.append('file', file)
    const { data } = await api.post<{ document: DocumentItem }>('/documents/upload', form, {
      onUploadProgress: (event) => {
        if (event.total) onProgress?.(Math.round((event.loaded / event.total) * 100))
      },
    })
    return data.document
  },
  async reprocess(id: string) {
    const { data } = await api.post<{ document: DocumentItem }>(`/documents/${id}/reprocess`)
    return data.document
  },
  async remove(id: string) {
    await api.delete(`/documents/${id}`)
  },
  fileUrl(id: string) {
    return `${api.defaults.baseURL}/documents/${id}/file`
  },
}
