import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, type RenderOptions } from '@testing-library/react'
import type { ReactElement } from 'react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { makeStore, type RootState } from '@/store'

interface Options extends RenderOptions {
  route?: string
  preloadedState?: Partial<RootState>
}

export function renderWithProviders(ui: ReactElement, { route = '/', preloadedState, ...options }: Options = {}) {
  const store = makeStore(preloadedState)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const result = render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </QueryClientProvider>
    </Provider>,
    options,
  )
  return { ...result, store, queryClient }
}
