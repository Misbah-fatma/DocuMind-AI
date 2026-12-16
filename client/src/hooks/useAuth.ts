import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { authService } from '@/services/authService'
import { useAppDispatch, useAppSelector } from '@/store'
import { signedOut } from '@/store/authSlice'
import { setCurrentWorkspace } from '@/store/workspaceSlice'

export function useAuth() {
  const { user, status } = useAppSelector((s) => s.auth)
  return { user, status, isAuthenticated: status === 'authenticated' }
}

export function useLogout() {
  const dispatch = useAppDispatch()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return useCallback(async () => {
    try {
      await authService.logout()
    } finally {
      dispatch(signedOut())
      dispatch(setCurrentWorkspace(null))
      queryClient.clear()
      navigate('/login', { replace: true })
    }
  }, [dispatch, navigate, queryClient])
}
