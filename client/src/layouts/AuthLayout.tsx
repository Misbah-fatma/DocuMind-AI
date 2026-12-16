import type { ReactNode } from 'react'
import { Logo } from '@/components/common/Logo'

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>

      <aside className="hidden flex-col justify-between bg-primary p-14 text-primary-foreground lg:flex">
        <p className="label-mono text-primary-foreground/60">Search · Read · Cite</p>
        <figure className="max-w-lg">
          <blockquote className="font-display text-4xl leading-tight">
            “The renewal term is twelve months, unless either party gives notice in writing.”
          </blockquote>
          <figcaption className="mt-6 flex items-center gap-3 font-mono text-xs text-primary-foreground/60">
            <span className="rounded-sm bg-accent-foreground px-1.5 py-0.5 text-primary-foreground">1</span>
            lease-agreement.pdf, page 4
          </figcaption>
        </figure>
        <p className="max-w-sm text-sm text-primary-foreground/70">
          Upload your PDFs, Word files and notes. Ask a question and every answer points back to the page it came from.
        </p>
      </aside>
    </div>
  )
}
