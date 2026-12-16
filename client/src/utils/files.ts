export const MAX_FILE_SIZE_MB = Number(import.meta.env.VITE_MAX_FILE_SIZE_MB ?? 20)
export const ACCEPTED_EXTENSIONS = ['.pdf', '.docx', '.txt'] as const
export const ACCEPT_ATTRIBUTE = ACCEPTED_EXTENSIONS.join(',')

/** Client-side pre-check; the server re-validates type, content and size. */
export function validateFile(file: File): string | null {
  const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  if (!(ACCEPTED_EXTENSIONS as readonly string[]).includes(ext)) {
    return 'Unsupported file type. Upload a PDF, DOCX, or TXT file.'
  }
  if (file.size === 0) return 'This file is empty.'
  if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) return `File exceeds the ${MAX_FILE_SIZE_MB} MB limit.`
  return null
}
