import type { Chat, Message } from '@/types'
import { api } from './api'

export interface AskResponse {
  userMessage: Message
  assistantMessage: Message
  chat: Chat
}

export const chatService = {
  async list(workspaceId: string, search?: string) {
    const { data } = await api.get<{ chats: Chat[] }>('/chats', { params: { workspaceId, search: search || undefined } })
    return data.chats
  },
  async get(id: string) {
    const { data } = await api.get<{ chat: Chat }>(`/chats/${id}`)
    return data.chat
  },
  async create(input: { workspaceId: string; documentIds?: string[]; title?: string }) {
    const { data } = await api.post<{ chat: Chat }>('/chats', input)
    return data.chat
  },
  async rename(id: string, title: string) {
    const { data } = await api.patch<{ chat: Chat }>(`/chats/${id}`, { title })
    return data.chat
  },
  async remove(id: string) {
    await api.delete(`/chats/${id}`)
  },
  async messages(id: string) {
    const { data } = await api.get<{ messages: Message[] }>(`/chats/${id}/messages`)
    return data.messages
  },
  async ask(id: string, content: string) {
    const { data } = await api.post<AskResponse>(`/chats/${id}/messages`, { content })
    return data
  },
}
