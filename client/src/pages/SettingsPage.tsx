import { NavLink, Outlet } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { cn } from '@/lib/utils'

const TABS = [
  { to: '/settings/workspace', label: 'Workspace' },
  { to: '/settings/profile', label: 'Profile' },
]

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-8">
      <PageHeader title="Settings" description="Manage your workspace and account." />
      <nav className="mb-6 flex gap-1 border-b" aria-label="Settings sections">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              cn(
                '-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors',
                isActive ? 'border-accent-foreground text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
              )
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  )
}
