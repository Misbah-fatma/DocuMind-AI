import { describe, expect, it } from 'vitest'
import { validateFile } from './files'
import { formatBytes, formatRelativeTime, initials, pluralize } from './format'

describe('formatBytes', () => {
  it.each([
    [0, '0 B'],
    [512, '512 B'],
    [1536, '1.5 KB'],
    [20 * 1024 * 1024, '20 MB'],
  ])('formats %i as %s', (bytes, expected) => {
    expect(formatBytes(bytes)).toBe(expected)
  })
})

describe('formatRelativeTime', () => {
  const now = new Date('2026-01-10T12:00:00Z')
  it('handles recent, minutes and days', () => {
    expect(formatRelativeTime('2026-01-10T11:59:50Z', now)).toBe('just now')
    expect(formatRelativeTime('2026-01-10T11:55:00Z', now)).toBe('5 minutes ago')
    expect(formatRelativeTime('2026-01-08T12:00:00Z', now)).toBe('2 days ago')
  })
})

describe('initials / pluralize', () => {
  it('builds initials', () => {
    expect(initials('Ada Lovelace')).toBe('AL')
    expect(initials('')).toBe('?')
  })
  it('pluralizes', () => {
    expect(pluralize(1, 'page')).toBe('1 page')
    expect(pluralize(12, 'page')).toBe('12 pages')
  })
})

describe('validateFile', () => {
  const file = (name: string, size: number) => new File([new Uint8Array(size)], name)

  it('accepts supported types', () => {
    expect(validateFile(file('paper.pdf', 100))).toBeNull()
    expect(validateFile(file('notes.TXT', 100))).toBeNull()
  })
  it('rejects unsupported, empty and oversized files', () => {
    expect(validateFile(file('image.png', 100))).toMatch(/Unsupported/)
    expect(validateFile(file('empty.pdf', 0))).toMatch(/empty/)
    expect(validateFile(file('huge.pdf', 21 * 1024 * 1024))).toMatch(/limit/)
  })
})
