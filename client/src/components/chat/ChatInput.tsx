import { ArrowUp } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const MAX_LENGTH = 2000

interface ChatInputProps {
  onSubmit: (value: string) => void
  disabled?: boolean
  placeholder?: string
  autoFocus?: boolean
  /** Lets parents prefill the box (e.g. suggested questions). */
  value?: string
  onValueChange?: (value: string) => void
}

export function ChatInput({ onSubmit, disabled, placeholder = 'Ask a question about your documents…', autoFocus, value, onValueChange }: ChatInputProps) {
  const [internal, setInternal] = useState('')
  const text = value ?? internal
  const setText = onValueChange ?? setInternal
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`
  }, [text])

  const submit = (event?: FormEvent) => {
    event?.preventDefault()
    const trimmed = text.trim()
    if (!trimmed || disabled || trimmed.length > MAX_LENGTH) return
    onSubmit(trimmed)
    setText('')
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

  const tooLong = text.length > MAX_LENGTH

  return (
    <form onSubmit={submit} className="relative">
      <div
        className={cn(
          'flex items-end gap-2 rounded-md border border-input bg-card p-2 pl-4 transition-shadow focus-within:border-ring/60 focus-within:ring-[3px] focus-within:ring-ring/15',
          tooLong && 'border-destructive',
        )}
      >
        <textarea
          ref={ref}
          rows={1}
          value={text}
          autoFocus={autoFocus}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          aria-label="Your question"
          className="max-h-[200px] min-h-[2.25rem] flex-1 resize-none bg-transparent py-2 text-[0.94rem] outline-none placeholder:text-muted-foreground"
        />
        <Button type="submit" size="icon" disabled={disabled || !text.trim() || tooLong} aria-label="Send question">
          <ArrowUp />
        </Button>
      </div>
      <p className={cn('mt-1.5 px-1 text-[0.7rem] text-muted-foreground', tooLong && 'text-destructive')}>
        {tooLong
          ? `Question is too long (${text.length}/${MAX_LENGTH})`
          : 'Answers are generated from your documents and may contain mistakes. Check the cited sources.'}
      </p>
    </form>
  )
}
