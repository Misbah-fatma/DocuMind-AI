import type { User } from '@/types'
import { api } from './api'

export interface RegisterInput {
  name: string
  email: string
  password: string
}

export interface LoginInput {
  email: string
  password: string
}

export const authService = {
  async register(input: RegisterInput) {
    const { data } = await api.post<{ user: User }>('/auth/register', input)
    return data.user
  },
  async login(input: LoginInput) {
    const { data } = await api.post<{ user: User }>('/auth/login', input)
    return data.user
  },
  async logout() {
    await api.post('/auth/logout')
  },
  async me() {
    const { data } = await api.get<{ user: User }>('/auth/me')
    return data.user
  },
  async updateProfile(input: { name?: string; avatar?: string }) {
    const { data } = await api.patch<{ user: User }>('/users/me', input)
    return data.user
  },
  async changePassword(input: { currentPassword: string; newPassword: string }) {
    await api.patch('/users/me/password', input)
  },
}
