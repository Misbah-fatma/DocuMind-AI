import { useCallback, useRef, useState } from 'react'
import { getErrorMessage } from '@/services/api'
import type { DocumentItem } from '@/types'
import { validateFile } from '@/utils/files'
import { useUploadDocument } from './useDocuments'

export interface UploadItem {
  id: string
  file: File
  progress: number
  state: 'queued' | 'uploading' | 'done' | 'error'
  error?: string
  document?: DocumentItem
}

/** Uploads files one at a time with per-file progress and client-side validation. */
export function useUploadQueue(workspaceId: string | undefined) {
  const [items, setItems] = useState<UploadItem[]>([])
  const upload = useUploadDocument()
  const running = useRef(false)
  const queue = useRef<UploadItem[]>([])

  const patch = (id: string, changes: Partial<UploadItem>) =>
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...changes } : item)))

  const run = useCallback(async () => {
    if (running.current || !workspaceId) return
    running.current = true
    while (queue.current.length) {
      const item = queue.current.shift()!
      patch(item.id, { state: 'uploading' })
      try {
        const document = await upload.mutateAsync({
          workspaceId,
          file: item.file,
          onProgress: (progress) => patch(item.id, { progress }),
        })
        patch(item.id, { state: 'done', progress: 100, document })
      } catch (error) {
        patch(item.id, { state: 'error', error: getErrorMessage(error, 'Upload failed') })
      }
    }
    running.current = false
  }, [upload, workspaceId])

  const addFiles = useCallback(
    (files: File[]) => {
      const created: UploadItem[] = files.map((file) => {
        const error = validateFile(file)
        return {
          id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
          file,
          progress: 0,
          state: error ? 'error' : 'queued',
          error: error ?? undefined,
        }
      })
      setItems((prev) => [...prev, ...created])
      queue.current.push(...created.filter((i) => i.state === 'queued'))
      void run()
    },
    [run],
  )

  const clearFinished = useCallback(() => setItems((prev) => prev.filter((i) => i.state === 'queued' || i.state === 'uploading')), [])

  const isUploading = items.some((i) => i.state === 'uploading' || i.state === 'queued')
  return { items, addFiles, clearFinished, isUploading }
}
