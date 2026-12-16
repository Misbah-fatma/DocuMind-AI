import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import type { Message } from '@/types'
import { stripCitations } from '@/utils/citations'
import { MessageContent } from './MessageContent'
import { SourceList } from './SourceList'

export function ChatMessage({ message }: { message: Message }) {
  const [activeSource, setActiveSource] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div
          className={cn(
            'max-w-[80%] rounded-md bg-secondary px-4 py-2.5 text-[0.94rem] whitespace-pre-wrap',
            message.pending && 'opacity-70',
          )}
        >
          {message.content}
        </div>
      </div>
    )
  }

  const toggleSource = (id: string) => setActiveSource((cur) => (cur === id ? null : id))
  const copy = async () => {
    await navigator.clipboard.writeText(stripCitations(message.content))
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="group border-l-2 border-accent-foreground/50 pl-5">
      <MessageContent
        content={message.content}
        sources={message.sources}
        activeSourceId={activeSource}
        onCitationClick={toggleSource}
      />
      <SourceList sources={message.sources} activeSourceId={activeSource} onSelect={toggleSource} />
      <button
        type="button"
        onClick={copy}
        className="mt-2 inline-flex items-center gap-1 text-xs text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-foreground focus:opacity-100"
      >
        {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}

export function TypingIndicator() {
  return (
    <div
      className="flex items-center gap-2 border-l-2 border-accent-foreground/50 py-1 pl-5 text-sm text-muted-foreground"
      aria-live="polite"
    >
      <span className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <span key={i} className="typing-dot size-1.5 rounded-full bg-accent-foreground" style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
      </span>
      Reading your documents…
    </div>
  )
}
