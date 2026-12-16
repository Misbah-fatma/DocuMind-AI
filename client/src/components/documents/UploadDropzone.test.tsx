import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DocumentStatusBadge } from './DocumentStatusBadge'
import { UploadDropzone } from './UploadDropzone'

describe('UploadDropzone', () => {
  it('passes selected files to onFiles', () => {
    const onFiles = vi.fn()
    render(<UploadDropzone onFiles={onFiles} />)
    const file = new File(['%PDF'], 'paper.pdf', { type: 'application/pdf' })

    fireEvent.change(screen.getByTestId('file-input'), { target: { files: [file] } })
    expect(onFiles).toHaveBeenCalledWith([file])
  })

  it('accepts dropped files', () => {
    const onFiles = vi.fn()
    render(<UploadDropzone onFiles={onFiles} />)
    const file = new File(['hello'], 'notes.txt', { type: 'text/plain' })

    fireEvent.drop(screen.getByRole('button', { name: 'Upload documents' }), { dataTransfer: { files: [file] } })
    expect(onFiles).toHaveBeenCalledWith([file])
  })

  it('ignores drops when disabled', () => {
    const onFiles = vi.fn()
    render(<UploadDropzone onFiles={onFiles} disabled />)
    fireEvent.drop(screen.getByRole('button', { name: 'Upload documents' }), {
      dataTransfer: { files: [new File(['x'], 'a.txt')] },
    })
    expect(onFiles).not.toHaveBeenCalled()
  })
})

describe('DocumentStatusBadge', () => {
  it.each([
    ['uploaded', 'Queued'],
    ['processing', 'Processing'],
    ['ready', 'Ready'],
    ['failed', 'Failed'],
  ] as const)('shows %s as %s', (status, label) => {
    render(<DocumentStatusBadge status={status} />)
    expect(screen.getByText(label)).toBeInTheDocument()
  })
})
