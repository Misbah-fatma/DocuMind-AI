import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Source } from '@/types'
import { linkifyCitations } from '@/utils/citations'

interface MessageContentProps {
  content: string
  sources: Source[]
  activeSourceId?: string | null
  onCitationClick?: (sourceId: string) => void
}

export function MessageContent({ content, sources, activeSourceId, onCitationClick }: MessageContentProps) {
  const known = new Set(sources.map((s) => s.sourceId))

  const components: Components = {
    a({ href, children }) {
      if (href?.startsWith('#cite-')) {
        const id = href.slice('#cite-'.length)
        if (!known.has(id)) return null
        const source = sources.find((s) => s.sourceId === id)!
        return (
          <button
            type="button"
            onClick={() => onCitationClick?.(id)}
            title={`${source.documentTitle} — page ${source.pageNumber}`}
            aria-label={`Source ${id.slice(1)}: ${source.documentTitle}, page ${source.pageNumber}`}
            className={`mx-0.5 inline-flex h-[1.15rem] min-w-[1.15rem] -translate-y-px items-center justify-center rounded-sm px-1 align-middle font-mono text-[0.68rem] font-medium transition-colors ${
              activeSourceId === id
                ? 'bg-accent-foreground text-primary-foreground'
                : 'bg-accent text-accent-foreground hover:bg-accent/70'
            }`}
          >
            {id.slice(1)}
          </button>
        )
      }
      return (
        <a href={href} target="_blank" rel="noopener noreferrer">
          {children}
        </a>
      )
    },
  }

  return (
    <div className="prose-answer">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {linkifyCitations(content)}
      </ReactMarkdown>
    </div>
  )
}
