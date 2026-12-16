import { UploadCloud } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import { cn } from '@/lib/utils'
import { ACCEPT_ATTRIBUTE, MAX_FILE_SIZE_MB } from '@/utils/files'

interface UploadDropzoneProps {
  onFiles: (files: File[]) => void
  disabled?: boolean
  className?: string
}

export function UploadDropzone({ onFiles, disabled, className }: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const handleDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    if (disabled) return
    const files = Array.from(event.dataTransfer.files)
    if (files.length) onFiles(files)
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-disabled={disabled}
      aria-label="Upload documents"
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
          e.preventDefault()
          inputRef.current?.click()
        }
      }}
      onDragOver={(e) => {
        e.preventDefault()
        if (!disabled) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={cn(
        'group flex cursor-pointer items-center gap-4 rounded-md border border-dashed border-input bg-card px-6 py-8 text-left transition-colors outline-none',
        'hover:border-accent-foreground/60 focus-visible:border-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/25',
        dragging && 'border-accent-foreground bg-accent/50',
        disabled && 'pointer-events-none opacity-60',
        className,
      )}
    >
      <UploadCloud className="size-6 shrink-0 text-accent-foreground" strokeWidth={1.5} />
      <div>
        <p className="font-medium">
          {dragging ? 'Let go to upload' : 'Drag files here, or '}
          {!dragging && <span className="text-accent-foreground underline underline-offset-4">browse</span>}
        </p>
        <p className="mt-0.5 font-mono text-xs text-muted-foreground">PDF · DOCX · TXT — up to {MAX_FILE_SIZE_MB} MB each</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT_ATTRIBUTE}
        className="hidden"
        data-testid="file-input"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          if (files.length) onFiles(files)
          e.target.value = ''
        }}
      />
    </div>
  )
}
