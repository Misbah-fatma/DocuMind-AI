import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { authService } from '@/services/authService'
import { renderWithProviders } from '@/test/utils'
import LoginPage from './LoginPage'

vi.mock('@/services/authService', () => ({
  authService: { login: vi.fn() },
}))

function renderLogin() {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/documents" element={<p>Documents</p>} />
    </Routes>,
    { route: '/login' },
  )
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.mocked(authService.login).mockReset()
  })

  it('validates the form before submitting', async () => {
    renderLogin()
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()
    expect(screen.getByText('Password is required')).toBeInTheDocument()
    expect(authService.login).not.toHaveBeenCalled()
  })

  it('shows the server error for wrong credentials', async () => {
    // Shaped like an axios error (axios.isAxiosError checks the isAxiosError flag).
    const error = Object.assign(new Error('Request failed with status code 401'), {
      isAxiosError: true,
      response: { status: 401, data: { message: 'Invalid email or password' } },
    })
    vi.mocked(authService.login).mockRejectedValue(error)
    renderLogin()

    await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
  })

  it('logs in, stores the user and redirects to the documents page', async () => {
    const user = { _id: '1', name: 'Ada', email: 'ada@example.com', createdAt: '' }
    vi.mocked(authService.login).mockResolvedValue(user)
    const { store } = renderLogin()

    await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'correct-horse')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByText('Documents')).toBeInTheDocument()
    await waitFor(() => expect(store.getState().auth).toMatchObject({ status: 'authenticated', user }))
  })
})
