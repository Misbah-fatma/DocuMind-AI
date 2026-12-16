import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { workspaceService } from '@/services/workspaceService'
import { useAppDispatch, useAppSelector } from '@/store'
import { setCurrentWorkspace } from '@/store/workspaceSlice'
import type { WorkspaceRole } from '@/types'
import { queryKeys } from './queryKeys'

export function useWorkspaces() {
  return useQuery({ queryKey: queryKeys.workspaces, queryFn: workspaceService.list })
}

/** The active workspace: the stored selection if still valid, otherwise the first one. */
export function useCurrentWorkspace() {
  const dispatch = useAppDispatch()
  const storedId = useAppSelector((s) => s.workspace.currentWorkspaceId)
  const query = useWorkspaces()
  const workspaces = query.data ?? []
  const workspace = workspaces.find((w) => w._id === storedId) ?? workspaces[0] ?? null

  useEffect(() => {
    if (workspace && workspace._id !== storedId) dispatch(setCurrentWorkspace(workspace._id))
  }, [dispatch, storedId, workspace])

  return { workspace, workspaces, isLoading: query.isLoading, error: query.error, refetch: query.refetch }
}

export function useWorkspaceDetail(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.workspace(id ?? ''),
    queryFn: () => workspaceService.get(id!),
    enabled: !!id,
  })
}

export function useWorkspaceStats(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.workspaceStats(id ?? ''),
    queryFn: () => workspaceService.stats(id!),
    enabled: !!id,
  })
}

export function useCreateWorkspace() {
  const queryClient = useQueryClient()
  const dispatch = useAppDispatch()
  return useMutation({
    mutationFn: workspaceService.create,
    onSuccess: (workspace) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces })
      dispatch(setCurrentWorkspace(workspace._id))
    },
  })
}

export function useUpdateWorkspace(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => workspaceService.update(id, name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.workspaces }),
  })
}

export function useDeleteWorkspace() {
  const queryClient = useQueryClient()
  const dispatch = useAppDispatch()
  return useMutation({
    mutationFn: workspaceService.remove,
    onSuccess: () => {
      dispatch(setCurrentWorkspace(null))
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'workspaces' })
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces })
    },
  })
}

type MemberRole = Exclude<WorkspaceRole, 'owner'>

export function useMemberMutations(workspaceId: string) {
  const queryClient = useQueryClient()
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.workspace(workspaceId) })
    queryClient.invalidateQueries({ queryKey: queryKeys.workspaces })
  }
  return {
    add: useMutation({
      mutationFn: ({ email, role }: { email: string; role: MemberRole }) =>
        workspaceService.addMember(workspaceId, email, role),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ userId, role }: { userId: string; role: MemberRole }) =>
        workspaceService.updateMember(workspaceId, userId, role),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (userId: string) => workspaceService.removeMember(workspaceId, userId),
      onSuccess: invalidate,
    }),
  }
}
