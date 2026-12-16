export const queryKeys = {
  workspaces: ['workspaces'] as const,
  workspace: (id: string) => ['workspaces', id] as const,
  workspaceStats: (id: string) => ['workspaces', id, 'stats'] as const,
  documents: (workspaceId: string) => ['documents', workspaceId] as const,
  documentList: (workspaceId: string, search: string, status: string) =>
    ['documents', workspaceId, { search, status }] as const,
  document: (id: string) => ['document', id] as const,
  chats: (workspaceId: string) => ['chats', workspaceId] as const,
  chatList: (workspaceId: string, search: string) => ['chats', workspaceId, { search }] as const,
  chat: (id: string) => ['chat', id] as const,
  messages: (chatId: string) => ['chat', chatId, 'messages'] as const,
}
