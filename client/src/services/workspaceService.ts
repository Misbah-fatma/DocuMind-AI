import type { Workspace, WorkspaceDetail, WorkspaceRole, WorkspaceStats } from '@/types'
import { api } from './api'

export const workspaceService = {
  async list() {
    const { data } = await api.get<{ workspaces: Workspace[] }>('/workspaces')
    return data.workspaces
  },
  async get(id: string) {
    const { data } = await api.get<{ workspace: WorkspaceDetail }>(`/workspaces/${id}`)
    return data.workspace
  },
  async create(name: string) {
    const { data } = await api.post<{ workspace: Workspace }>('/workspaces', { name })
    return data.workspace
  },
  async update(id: string, name: string) {
    const { data } = await api.patch<{ workspace: Workspace }>(`/workspaces/${id}`, { name })
    return data.workspace
  },
  async remove(id: string) {
    await api.delete(`/workspaces/${id}`)
  },
  async stats(id: string) {
    const { data } = await api.get<{ stats: WorkspaceStats }>(`/workspaces/${id}/stats`)
    return data.stats
  },
  async addMember(id: string, email: string, role: Exclude<WorkspaceRole, 'owner'>) {
    await api.post(`/workspaces/${id}/members`, { email, role })
  },
  async updateMember(id: string, userId: string, role: Exclude<WorkspaceRole, 'owner'>) {
    await api.patch(`/workspaces/${id}/members/${userId}`, { role })
  },
  async removeMember(id: string, userId: string) {
    await api.delete(`/workspaces/${id}/members/${userId}`)
  },
}
