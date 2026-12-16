export interface User {
  _id: string
  name: string
  email: string
  avatar?: string
  createdAt: string
}

export type WorkspaceRole = 'owner' | 'admin' | 'member'

export interface Workspace {
  _id: string
  name: string
  ownerId: string
  role: WorkspaceRole
  memberCount: number
  createdAt: string
}

export interface WorkspaceMember {
  user: Pick<User, '_id' | 'name' | 'email' | 'avatar'>
  role: WorkspaceRole
}

export interface WorkspaceDetail extends Workspace {
  members: WorkspaceMember[]
}

export interface WorkspaceStats {
  documents: number
  readyDocuments: number
  processingDocuments: number
  failedDocuments: number
  totalPages: number
  totalChunks: number
  storageBytes: number
  chats: number
  questions: number
}

export type DocumentStatus = 'uploaded' | 'processing' | 'ready' | 'failed'
export type FileType = 'pdf' | 'docx' | 'txt'

export interface DocumentItem {
  _id: string
  workspaceId: string
  uploadedBy: { _id: string; name: string; email: string } | string
  title: string
  originalName: string
  fileUrl: string
  fileType: FileType
  fileSize: number
  status: DocumentStatus
  totalPages: number
  totalChunks: number
  errorMessage?: string
  createdAt: string
  processedAt?: string
}

export interface DocumentRef {
  _id: string
  title: string
  status?: DocumentStatus
  fileType?: FileType
  totalPages?: number
}

export interface Chat {
  _id: string
  workspaceId: string
  userId: string
  documentIds: (string | DocumentRef)[]
  title: string
  lastMessageAt?: string
  createdAt: string
  updatedAt: string
}

export interface Source {
  sourceId: string
  documentId: string
  documentTitle: string
  pageNumber: number
  chunkId?: string
  excerpt: string
  score?: number
}

export interface Message {
  _id: string
  chatId: string
  role: 'user' | 'assistant'
  content: string
  sources: Source[]
  createdAt: string
  /** Client-only: optimistic message awaiting the server. */
  pending?: boolean
}
