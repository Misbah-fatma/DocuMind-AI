import { Link } from 'react-router-dom'
import { Logo } from '@/components/common/Logo'
import { useAuth } from '@/hooks/useAuth'

export default function NotFoundPage() {
  const { isAuthenticated } = useAuth()
  return (
    <div className="flex min-h-dvh flex-col px-6 py-8 sm:px-12">
      <Logo />
      <main className="flex flex-1 flex-col justify-center pb-24">
        <p className="label-mono">Error 404</p>
        <h1 className="mt-2 text-5xl">This page isn’t in the index.</h1>
        <p className="mt-4 max-w-md text-muted-foreground">It may have been moved or deleted.</p>
        <Link
          to={isAuthenticated ? '/documents' : '/login'}
          className="mt-8 text-sm text-accent-foreground underline underline-offset-4"
        >
          {isAuthenticated ? 'Back to your documents' : 'Back to login'}
        </Link>
      </main>
    </div>
  )
}
