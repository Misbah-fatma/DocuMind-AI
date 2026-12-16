import { useState } from 'react'
import { cn } from '@/lib/utils'
import { initials } from '@/utils/format'

export function UserAvatar({ name, src, className }: { name: string; src?: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  const showImage = src && !failed

  return (
    <span
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary font-mono text-xs font-medium text-secondary-foreground ring-1 ring-border',
        className,
      )}
    >
      {showImage ? (
        <img src={src} alt={name} className="size-full object-cover" onError={() => setFailed(true)} referrerPolicy="no-referrer" />
      ) : (
        initials(name)
      )}
    </span>
  )
}
