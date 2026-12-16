import { History, LayoutDashboard, LogOut, MessageSquarePlus, Settings, Upload, UserRound } from 'lucide-react'
import { useMemo } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Logo } from '@/components/common/Logo'
import { UserAvatar } from '@/components/common/UserAvatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth, useLogout } from '@/hooks/useAuth'
import { useChats } from '@/hooks/useChats'
import { useCurrentWorkspace } from '@/hooks/useWorkspaces'
import { cn } from '@/lib/utils'
import type { Chat } from '@/types'
import { WorkspaceSwitcher } from './WorkspaceSwitcher'

const NAV = [
  { to: '/documents', label: 'Upload documents', icon: Upload },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/chats', label: 'All chats', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const DAY = 24 * 60 * 60 * 1000

/** Groups chats (newest first) into Today / Yesterday / Previous 7 days / Older. */
function groupChats(chats: Chat[]) {
  const startOfToday = new Date().setHours(0, 0, 0, 0)
  const groups: { label: string; chats: Chat[] }[] = [
    { label: 'Today', chats: [] },
    { label: 'Yesterday', chats: [] },
    { label: 'Previous 7 days', chats: [] },
    { label: 'Older', chats: [] },
  ]
  const sorted = [...chats].sort(
    (a, b) => Date.parse(b.lastMessageAt ?? b.updatedAt) - Date.parse(a.lastMessageAt ?? a.updatedAt),
  )
  for (const chat of sorted) {
    const time = Date.parse(chat.lastMessageAt ?? chat.updatedAt)
    const index = time >= startOfToday ? 0 : time >= startOfToday - DAY ? 1 : time >= startOfToday - 7 * DAY ? 2 : 3
    groups[index].chats.push(chat)
  }
  return groups.filter((g) => g.chats.length)
}

const navClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex items-center gap-3 rounded-md px-3 py-1.5 text-sm transition-colors',
    isActive ? 'bg-card text-foreground ring-1 ring-border' : 'text-muted-foreground hover:text-foreground',
  )

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const logout = useLogout()
  const { workspace } = useCurrentWorkspace()
  const { data: chats, isLoading: chatsLoading } = useChats(workspace?._id)
  const groups = useMemo(() => groupChats(chats ?? []), [chats])

  return (
    <div className="flex h-full flex-col gap-4 bg-sidebar p-4">
      <Logo to="/documents" className="px-1" />
      <WorkspaceSwitcher />

      <Button
        onClick={() => {
          navigate('/chat')
          onNavigate?.()
        }}
        className="w-full"
      >
        <MessageSquarePlus /> New chat
      </Button>

      <nav className="flex flex-col gap-0.5" aria-label="Main">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={navClass} onClick={onNavigate}>
            <Icon className="size-4" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="flex min-h-0 flex-1 flex-col border-t pt-3">
        <p className="label-mono mb-2 px-3">History</p>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {chatsLoading ? (
            <p className="px-3 py-1.5 text-sm text-muted-foreground">Loading…</p>
          ) : !groups.length ? (
            <p className="px-3 py-1.5 text-sm text-muted-foreground">No chats yet. Start one with “New chat”.</p>
          ) : (
            groups.map((group) => (
              <div key={group.label} className="mb-3">
                <p className="px-3 pb-1 text-xs text-muted-foreground italic">{group.label}</p>
                <div className="flex flex-col gap-0.5">
                  {group.chats.map((chat) => (
                    <NavLink
                      key={chat._id}
                      to={`/chat/${chat._id}`}
                      onClick={onNavigate}
                      title={chat.title}
                      className={({ isActive }) =>
                        cn(
                          'block rounded-md px-3 py-1 text-sm transition-colors',
                          isActive
                            ? 'bg-card text-foreground ring-1 ring-border'
                            : 'text-muted-foreground hover:text-foreground',
                        )
                      }
                    >
                      <span className="truncate">{chat.title}</span>
                    </NavLink>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="border-t pt-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="flex w-full items-center gap-3 rounded-md p-2 text-left transition-colors hover:bg-muted">
              <UserAvatar name={user?.name ?? ''} src={user?.avatar} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{user?.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{user?.email}</span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-56">
            <DropdownMenuLabel>My account</DropdownMenuLabel>
            <DropdownMenuItem asChild>
              <Link to="/settings/profile" onClick={onNavigate}>
                <UserRound /> Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/settings/workspace" onClick={onNavigate}>
                <Settings /> Workspace settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void logout()}>
              <LogOut /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}
