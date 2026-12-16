import { zodResolver } from '@hookform/resolvers/zod'
import { LogOut, Plus, Trash2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { ErrorState, FullPageLoader } from '@/components/common/States'
import { UserAvatar } from '@/components/common/UserAvatar'
import { CreateWorkspaceDialog } from '@/components/layout/WorkspaceSwitcher'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/hooks/useAuth'
import {
  useCurrentWorkspace,
  useDeleteWorkspace,
  useMemberMutations,
  useUpdateWorkspace,
  useWorkspaceDetail,
} from '@/hooks/useWorkspaces'
import { getErrorMessage } from '@/services/api'
import type { WorkspaceDetail, WorkspaceMember, WorkspaceRole } from '@/types'

const nameSchema = z.object({ name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80) })
const memberSchema = z.object({
  email: z.email('Enter a valid email address'),
  role: z.enum(['member', 'admin']),
})

const selectClass =
  'h-9 rounded-md border border-input bg-card px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 disabled:opacity-60'

function GeneralSection({ workspace, canEdit }: { workspace: WorkspaceDetail; canEdit: boolean }) {
  const update = useUpdateWorkspace(workspace._id)
  const form = useForm<{ name: string }>({ resolver: zodResolver(nameSchema), values: { name: workspace.name } })
  const onSubmit = form.handleSubmit(({ name }) =>
    update.mutate(name, {
      onSuccess: () => toast.success('Workspace renamed'),
      onError: (e) => toast.error(getErrorMessage(e)),
    }),
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>General</CardTitle>
        <CardDescription>Your role: <span className="font-medium capitalize text-foreground">{workspace.role}</span></CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="grid flex-1 gap-2">
            <Label htmlFor="ws-name">Workspace name</Label>
            <Input id="ws-name" disabled={!canEdit} {...form.register('name')} aria-invalid={!!form.formState.errors.name} />
            {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
          </div>
          {canEdit && (
            <Button type="submit" loading={update.isPending} disabled={!form.formState.isDirty}>
              Save
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  )
}

function MembersSection({ workspace }: { workspace: WorkspaceDetail }) {
  const { user } = useAuth()
  const members = useMemberMutations(workspace._id)
  const [toRemove, setToRemove] = useState<WorkspaceMember | null>(null)
  const isOwner = workspace.role === 'owner'
  const canManage = workspace.role === 'owner' || workspace.role === 'admin'
  const form = useForm<z.infer<typeof memberSchema>>({
    resolver: zodResolver(memberSchema),
    defaultValues: { email: '', role: 'member' },
  })

  const onAdd = form.handleSubmit((values) =>
    members.add.mutate(values, {
      onSuccess: () => {
        toast.success(`Added ${values.email}`)
        form.reset()
      },
      onError: (e) => toast.error(getErrorMessage(e)),
    }),
  )

  const canRemove = (m: WorkspaceMember) => {
    if (m.role === 'owner' || m.user._id === user?._id) return false
    if (isOwner) return true
    return workspace.role === 'admin' && m.role === 'member'
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Members</CardTitle>
        <CardDescription>People with access to this workspace’s documents and chats.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {canManage && (
          <form onSubmit={onAdd} className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <div className="flex-1">
              <Input placeholder="colleague@example.com" type="email" aria-label="Member email" {...form.register('email')} aria-invalid={!!form.formState.errors.email} />
              {form.formState.errors.email && <p className="mt-1 text-xs text-destructive">{form.formState.errors.email.message}</p>}
            </div>
            <select className={selectClass} aria-label="Role" {...form.register('role')}>
              <option value="member">Member</option>
              {isOwner && <option value="admin">Admin</option>}
            </select>
            <Button type="submit" loading={members.add.isPending}>
              <UserPlus /> Add
            </Button>
          </form>
        )}

        <ul className="divide-y rounded-md border">
          {workspace.members.map((m) => (
            <li key={m.user._id} className="flex items-center gap-3 px-3 py-2.5">
              <UserAvatar name={m.user.name} src={m.user.avatar} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {m.user.name} {m.user._id === user?._id && <span className="text-muted-foreground">(you)</span>}
                </p>
                <p className="truncate text-xs text-muted-foreground">{m.user.email}</p>
              </div>
              {isOwner && m.role !== 'owner' ? (
                <select
                  className={selectClass}
                  value={m.role}
                  aria-label={`Role for ${m.user.name}`}
                  disabled={members.update.isPending}
                  onChange={(e) =>
                    members.update.mutate(
                      { userId: m.user._id, role: e.target.value as Exclude<WorkspaceRole, 'owner'> },
                      {
                        onSuccess: () => toast.success('Role updated'),
                        onError: (err) => toast.error(getErrorMessage(err)),
                      },
                    )
                  }
                >
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              ) : (
                <Badge variant={m.role === 'owner' ? 'default' : 'secondary'} className="capitalize">
                  {m.role}
                </Badge>
              )}
              {canRemove(m) && (
                <Button variant="ghost" size="icon-sm" aria-label={`Remove ${m.user.name}`} onClick={() => setToRemove(m)}>
                  <Trash2 />
                </Button>
              )}
            </li>
          ))}
        </ul>
      </CardContent>

      <ConfirmDialog
        open={!!toRemove}
        onOpenChange={(open) => !open && setToRemove(null)}
        title="Remove member?"
        description={`${toRemove?.user.name} will lose access to this workspace.`}
        confirmLabel="Remove"
        loading={members.remove.isPending}
        onConfirm={() =>
          toRemove &&
          members.remove.mutate(toRemove.user._id, {
            onSuccess: () => {
              toast.success('Member removed')
              setToRemove(null)
            },
            onError: (e) => toast.error(getErrorMessage(e)),
          })
        }
      />
    </Card>
  )
}

function DangerZone({ workspace, workspaceCount }: { workspace: WorkspaceDetail; workspaceCount: number }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const remove = useDeleteWorkspace()
  const members = useMemberMutations(workspace._id)
  const [confirm, setConfirm] = useState<'delete' | 'leave' | null>(null)
  const isOwner = workspace.role === 'owner'

  const done = (message: string) => {
    toast.success(message)
    setConfirm(null)
    navigate('/dashboard', { replace: true })
  }

  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle className="text-destructive">Danger zone</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {isOwner ? (
          <>
            <p className="text-sm text-muted-foreground">
              Delete this workspace, including all documents, indexed content and chats.
              {workspaceCount <= 1 && ' You need at least one other workspace first.'}
            </p>
            <Button variant="destructive" disabled={workspaceCount <= 1} onClick={() => setConfirm('delete')}>
              <Trash2 /> Delete workspace
            </Button>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">Leave this workspace. You’ll lose access to its documents.</p>
            <Button variant="destructive" onClick={() => setConfirm('leave')}>
              <LogOut /> Leave workspace
            </Button>
          </>
        )}
      </CardContent>

      <ConfirmDialog
        open={confirm === 'delete'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Delete “${workspace.name}”?`}
        description="All documents, embeddings and chats in this workspace will be permanently deleted. This cannot be undone."
        confirmLabel="Delete workspace"
        loading={remove.isPending}
        onConfirm={() =>
          remove.mutate(workspace._id, { onSuccess: () => done('Workspace deleted'), onError: (e) => toast.error(getErrorMessage(e)) })
        }
      />
      <ConfirmDialog
        open={confirm === 'leave'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Leave “${workspace.name}”?`}
        description="You’ll need to be invited again to regain access."
        confirmLabel="Leave"
        loading={members.remove.isPending}
        onConfirm={() =>
          members.remove.mutate(user!._id, {
            onSuccess: () => done('You left the workspace'),
            onError: (e) => toast.error(getErrorMessage(e)),
          })
        }
      />
    </Card>
  )
}

export default function WorkspaceSettingsPage() {
  const { workspace: current, workspaces } = useCurrentWorkspace()
  const { data: workspace, isLoading, isError, error, refetch } = useWorkspaceDetail(current?._id)
  const [createOpen, setCreateOpen] = useState(false)

  if (isLoading || !current) return <FullPageLoader />
  if (isError || !workspace) return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />

  const canEdit = workspace.role === 'owner' || workspace.role === 'admin'

  return (
    <div className="space-y-6">
      <GeneralSection workspace={workspace} canEdit={canEdit} />
      <MembersSection workspace={workspace} />
      <Card>
        <CardHeader>
          <CardTitle>Workspaces</CardTitle>
          <CardDescription>You belong to {workspaces.length} workspace(s). Switch between them from the sidebar.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={() => setCreateOpen(true)}>
            <Plus /> Create workspace
          </Button>
        </CardContent>
      </Card>
      <DangerZone workspace={workspace} workspaceCount={workspaces.length} />
      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  )
}
