import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Menu, X } from 'lucide-react'
import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { Logo } from '@/components/common/Logo'
import { FullPageLoader } from '@/components/common/States'
import { Sidebar } from '@/components/layout/Sidebar'
import { Button } from '@/components/ui/button'
import { useAppDispatch, useAppSelector } from '@/store'
import { setMobileSidebarOpen } from '@/store/uiSlice'

export function AppLayout() {
  const dispatch = useAppDispatch()
  const mobileOpen = useAppSelector((s) => s.ui.mobileSidebarOpen)
  const closeMobile = () => dispatch(setMobileSidebarOpen(false))

  return (
    <div className="flex h-dvh overflow-hidden">
      {/* Desktop sidebar */}
      <aside className="hidden w-68 shrink-0 border-r lg:block">
        <Sidebar />
      </aside>

      {/* Mobile sidebar (slide-over) */}
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={(open) => dispatch(setMobileSidebarOpen(open))}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/40 lg:hidden" />
          <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r shadow-xl lg:hidden">
            <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Main navigation menu</DialogPrimitive.Description>
            <Sidebar onNavigate={closeMobile} />
            <DialogPrimitive.Close className="absolute top-4 right-3 rounded-md p-1.5 text-muted-foreground hover:bg-muted" aria-label="Close menu">
              <X className="size-4" />
            </DialogPrimitive.Close>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-card px-4 lg:hidden">
          <Button variant="ghost" size="icon" onClick={() => dispatch(setMobileSidebarOpen(true))} aria-label="Open menu">
            <Menu />
          </Button>
          <Logo to="/documents" />
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">
          <Suspense fallback={<FullPageLoader />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}
