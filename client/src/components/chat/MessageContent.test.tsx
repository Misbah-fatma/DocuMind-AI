import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Source } from '@/types'
import { linkifyCitations, stripCitations } from '@/utils/citations'
import { MessageContent } from './MessageContent'

const sources: Source[] = [
  { sourceId: 'S1', documentId: 'd1', documentTitle: 'Research Paper', pageNumber: 4, excerpt: 'We use ImageNet.' },
  { sourceId: 'S2', documentId: 'd1', documentTitle: 'Research Paper', pageNumber: 9, excerpt: 'Limitations…' },
]

describe('MessageContent', () => {
  it('converts citation markers to links', () => {
    expect(linkifyCitations('A [S1][S2].')).toBe('A [S1](#cite-S1)[S2](#cite-S2).')
    expect(stripCitations('A claim [S1][S2].')).toBe('A claim.')
  })

  it('renders citations as accessible buttons and reports clicks', async () => {
    const onClick = vi.fn()
    render(<MessageContent content="The dataset is **ImageNet** [S1]." sources={sources} onCitationClick={onClick} />)

    expect(screen.getByText('ImageNet').tagName).toBe('STRONG')
    const citation = screen.getByRole('button', { name: 'Source 1: Research Paper, page 4' })
    await userEvent.click(citation)
    expect(onClick).toHaveBeenCalledWith('S1')
  })

  it('drops citations that have no matching source', () => {
    render(<MessageContent content="Claim [S7]." sources={sources} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('does not render raw HTML from the model', () => {
    const { container } = render(<MessageContent content={'<img src=x onerror="alert(1)">'} sources={[]} />)
    expect(container.querySelector('img')).toBeNull()
  })
})
