import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'

const { mockApiFetch, mockPush } = vi.hoisted(() => ({
  mockApiFetch: vi.fn(),
  mockPush: vi.fn(),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
}))

vi.mock('@/lib/api', () => ({
  apiFetch: mockApiFetch,
}))

import AprLayout from '@/app/(apr)/layout'
import AprPrimeiraConexaoPage from '@/app/(apr)/apr/primeira-conexao/page'
import { useAuthStore } from '@/store/auth'

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const meWithNullLearningGoals = {
  id: 1,
  username: 'apr-user',
  display_name: 'APR User',
  email: 'apr@example.com',
  native_language: 'es',
  target_language: 'en-GB',
  ui_locale: 'en',
  role: 'user',
  conversation_max_duration: 1800,
  conversation_inactivity_timeout: 180,
  avatar: null,
  is_verified: true,
  bio: null,
  learning_goals: null,
  subscription_status: 'none',
  subscription_ends_at: null,
}

describe('AprPrimeiraConexaoPage', () => {
  beforeEach(() => {
    mockApiFetch.mockReset()
    mockPush.mockReset()
    vi.unstubAllGlobals()
    useAuthStore.setState({ accessToken: null, user: null })
  })

  it('shows the private practice link only after the module API succeeds', async () => {
    mockApiFetch.mockResolvedValueOnce(
      jsonResponse({ status: 'internal-instructional-vertical-slice' })
    )
    render(<AprPrimeiraConexaoPage />)
    expect(screen.getByRole('status')).toHaveTextContent('Cargando la práctica')
    expect(
      screen.queryByRole('link', { name: 'Empezar la práctica' })
    ).toBeNull()
    expect(
      await screen.findByRole('link', { name: 'Empezar la práctica' })
    ).toHaveAttribute(
      'href',
      '/apr/primeira-conexao/lessons/enter-the-connection'
    )
    expect(mockApiFetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/apr/modules/primeira-conexao',
    ])
    expect(
      screen.queryByText(
        /internal-instructional-vertical-slice|XP earned|streak count|CEFR result|fluent/i
      )
    ).toBeNull()
  })

  it.each([
    [404, 'Esta práctica no está disponible en este momento.'],
    [500, 'No pudimos abrir la práctica. Intenta de nuevo más tarde.'],
  ])(
    'shows a learner-facing error without exposing HTTP %s',
    async (status, message) => {
      mockApiFetch.mockResolvedValueOnce(jsonResponse({}, status))
      render(<AprPrimeiraConexaoPage />)
      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      expect(
        screen.queryByRole('link', { name: 'Empezar la práctica' })
      ).toBeNull()
    }
  )

  it('redirects unauthenticated APR users to login', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({}, 401)))

    render(
      <AprLayout>
        <div>APR child</div>
      </AprLayout>
    )

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/login'))
    expect(screen.queryByText('APR child')).toBeNull()
  })

  it('allows authenticated users without FreeLingo onboarding to render APR', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(jsonResponse({ access_token: 'token-1' }))
    )
    mockApiFetch.mockResolvedValueOnce(jsonResponse(meWithNullLearningGoals))

    render(
      <AprLayout>
        <div>APR child</div>
      </AprLayout>
    )

    expect(await screen.findByText('APR child')).toBeDefined()
    expect(mockPush).not.toHaveBeenCalledWith('/onboarding')
    expect(mockApiFetch).toHaveBeenCalledWith('/api/auth/me')
  })

  it('does not request inherited FreeLingo learning or billing endpoints', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(jsonResponse({ access_token: 'token-1' }))
    )
    mockApiFetch.mockResolvedValueOnce(jsonResponse(meWithNullLearningGoals))

    render(
      <AprLayout>
        <div>APR child</div>
      </AprLayout>
    )

    await screen.findByText('APR child')

    const requestedUrls = mockApiFetch.mock.calls.map(([url]) => String(url))
    expect(requestedUrls).toEqual(['/api/auth/me'])
    expect(requestedUrls).not.toContain('/api/feedback/unread-summary')
    expect(requestedUrls).not.toContain('/api/study-plan/today')
    expect(requestedUrls).not.toContain('/api/progress/summary')
    expect(requestedUrls).not.toContain('/api/billing/config')
    expect(requestedUrls).not.toContain('/api/assessment')
    expect(requestedUrls).not.toContain('/api/conversation')
  })
})
