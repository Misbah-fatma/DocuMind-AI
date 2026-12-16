import { zodResolver } from '@hookform/resolvers/zod'
import { Check, ChevronsUpDown, Plus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useCreateWorkspace, useCurrentWorkspace } from '@/hooks/useWorkspaces'
import { getErrorMessage } from '@/services/api'
import { useAppDispatch } from '@/store'
import { setCurrentWorkspace } from '@/store/workspaceSlice'

const schema = z.object({ name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80) })
type FormValues = z.infer<typeof schema>

export function CreateWorkspaceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const create = useCreateWorkspace()
  const navigate = useNavigate()
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { name: '' } })

  const onSubmit = form.handleSubmit((values) =>
    create.mutate(values.name, {
      onSuccess: (ws) => {
        toast.success(`Created ${ws.name}`)
        form.reset()
        onOpenChange(false)
        navigate('/dashboard')
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    }),
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <form onSubmit={onSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Create workspace</DialogTitle>
            <DialogDescription>Workspaces keep documents and chats separate — e.g. one per team or project.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="workspace-name">Name</Label>
            <Input id="workspace-name" placeholder="Research team" autoFocus {...form.register('name')} aria-invalid={!!form.formState.errors.name} />
            {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={create.isPending}>
              Create
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function WorkspaceSwitcher() {
  const { workspace, workspaces, isLoading } = useCurrentWorkspace()
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const [createOpen, setCreateOpen] = useState(false)

  if (isLoading) return <Skeleton className="h-12 w-full rounded-md" />

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center gap-3 rounded-md border border-input bg-card px-3 py-2 text-left transition-colors hover:bg-muted"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-accent font-display text-base text-accent-foreground">
              {workspace?.name[0]?.toUpperCase() ?? '?'}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{workspace?.name ?? 'No workspace'}</span>
              <span className="block text-xs text-muted-foreground capitalize">{workspace?.role}</span>
            </span>
            <ChevronsUpDown className="size-4 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-56">
          <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
          {workspaces.map((ws) => (
            <DropdownMenuItem
              key={ws._id}
              onSelect={() => {
                dispatch(setCurrentWorkspace(ws._id))
                navigate('/dashboard')
              }}
            >
              <span className="flex size-5 items-center justify-center rounded bg-muted text-[0.65rem] font-bold">
                {ws.name[0]?.toUpperCase()}
              </span>
              <span className="flex-1 truncate">{ws.name}</span>
              {ws._id === workspace?._id && <Check className="!text-accent-foreground" />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setCreateOpen(true)}>
            <Plus /> Create workspace
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  )
}
