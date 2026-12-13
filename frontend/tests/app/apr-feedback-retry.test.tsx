import { StrictMode } from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { AprLessonPlayer } from '@/components/apr/AprLessonPlayer'
import {
  day9Feedback,
  day9Manifest,
  endpoint,
  feedbackId,
  jsonResponse,
} from './apr-day9-fixtures'

const { mockApiFetch } = vi.hoisted(() => ({ mockApiFetch: vi.fn() }))
vi.mock('@/lib/api', () => ({ apiFetch: mockApiFetch }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/components/apr/AprAudioRecorder', () => ({
  AprAudioRecorder: ({
    hasOriginalAttempt,
    onCapture,
  }: {
    hasOriginalAttempt: boolean
    onCapture: (capture: {
      blob: Blob
      mimeType: string
      durationSeconds: number
    }) => void
  }) => (
    <button
      type="button"
      onClick={() =>
        onCapture({
          blob: new Blob([hasOriginalAttempt ? 'retry' : 'original'], {
            type: 'audio/webm',
          }),
          mimeType: 'audio/webm',
          durationSeconds: 1,
        })
      }
    >
      {hasOriginalAttempt ? 'Grabar otro intento' : 'Comenzar grabación'}
    </button>
  ),
}))

beforeEach(() => {
  mockApiFetch.mockReset()
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  vi.stubGlobal('URL', {
    createObjectURL: vi.fn(() => 'blob:audio'),
    revokeObjectURL: vi.fn(),
  })
})
async function openPractice(strict = false) {
  mockApiFetch.mockImplementation((url) =>
    url === endpoint
      ? Promise.resolve(jsonResponse(day9Manifest()))
      : Promise.reject(new Error('Unexpected request'))
  )
  const view = <AprLessonPlayer endpoint={endpoint} />
  const result = render(strict ? <StrictMode>{view}</StrictMode> : view)
  await screen.findByText('Entrar en la conexión')
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  fireEvent.click(
    screen.getByLabelText('Comparte algo verdadero y termina con E você?')
  )
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  return result
}
const renderRecording = openPractice
async function originalWithDraft(text = 'unconfirmed machine draft') {
  await openPractice()
  await captureDraft(text)
}
async function captureDraft(text: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Comenzar grabación' }))
  mockApiFetch.mockResolvedValueOnce(jsonResponse({ draft_text: text }))
  fireEvent.click(
    screen.getByRole('button', { name: 'Solicitar transcripción' })
  )
  await screen.findByText('Borrador automático')
}
async function confirmOriginal(text = 'olá confirmado') {
  await captureDraft(text)
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar este texto' }))
}
function deferredResponse() {
  let resolve!: (res: Response) => void
  const promise = new Promise<Response>((done) => {
    resolve = done
  })
  return { promise, resolve }
}
function feedbackResponse(
  revision = 1,
  overrides: Record<string, unknown> = {}
) {
  return {
    ...day9Feedback,
    source_confirmation_revision: revision,
    ...overrides,
  }
}
function latestFeedbackBody() {
  return JSON.parse(String(feedbackCalls().at(-1)?.[1]?.body)) as Record<
    string,
    unknown
  >
}
async function flushMicrotasks() {
  await Promise.resolve()
  await Promise.resolve()
}
function feedbackCalls() {
  return mockApiFetch.mock.calls.filter(([url]) =>
    String(url).endsWith('/feedback-drafts')
  )
}

describe('APR Day 9 controlled feedback and retry', () => {
  it('never sends an unconfirmed machine draft and uses static self-check without backend feedback', async () => {
    await originalWithDraft()
    expect(feedbackCalls()).toHaveLength(0)
    fireEvent.click(
      screen.getByRole('button', { name: 'Usar lista de auto-revisión' })
    )
    expect(
      screen.getByText(/No podemos verificar con seguridad qué dijiste/)
    ).toBeDefined()
    expect(feedbackCalls()).toHaveLength(0)
  })

  it('sends only learner-confirmed Original transcript with revision and renders non-scoring guidance', async () => {
    await originalWithDraft()
    fireEvent.change(screen.getByLabelText('Texto revisado'), {
      target: { value: 'Oi! Eu sou Ana. Gosto de café. E você?' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar este texto' })
    )
    mockApiFetch.mockResolvedValueOnce(jsonResponse(day9Feedback))
    fireEvent.click(
      screen.getByRole('button', { name: 'Pedir ayuda controlada' })
    )
    expect(await screen.findByText('Guía controlada')).toBeDefined()
    const body = JSON.parse(feedbackCalls()[0][1]?.body as string)
    expect(body).toEqual({
      feedback_id: feedbackId,
      attempt_role: 'original',
      transcript_confirmation_revision: 1,
      confirmed_transcript: 'Oi! Eu sou Ana. Gosto de café. E você?',
    })
    expect(screen.getByText(/No evalúa pronunciación/)).toBeDefined()
    expect(
      screen.queryByText(/score|fluency|confidence|improvement/i)
    ).toBeNull()
  })

  it('treats feedback failure as technical and keeps retry optional and separate', async () => {
    await originalWithDraft()
    fireEvent.change(screen.getByLabelText('Texto revisado'), {
      target: { value: 'Oi! Eu sou Ana. Gosto de café. E você?' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar este texto' })
    )
    mockApiFetch.mockResolvedValueOnce(new Response('', { status: 503 }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Pedir ayuda controlada' })
    )
    expect(
      await screen.findByText(/La ayuda técnica no estuvo disponible/)
    ).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Grabar otro intento' }))
    expect(screen.getByText('Último intento')).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(await screen.findByText('Reflexiona')).toBeDefined()
  })

  it('increments revisions and invalidates stale feedback after re-confirmation', async () => {
    await renderRecording()
    await confirmOriginal('primeiro')
    mockApiFetch.mockResolvedValueOnce(jsonResponse(day9Feedback))
    fireEvent.click(
      screen.getByRole('button', { name: 'Pedir ayuda controlada' })
    )
    await screen.findByText('Guía controlada')
    fireEvent.change(screen.getByLabelText('Texto revisado'), {
      target: { value: 'segundo' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar este texto' })
    )
    expect(screen.queryByText('Guía controlada')).not.toBeInTheDocument()
  })

  it('aborts active feedback on confirmed restart and unmount', async () => {
    const pending = deferredResponse()
    await renderRecording()
    await confirmOriginal()
    mockApiFetch.mockReturnValueOnce(pending.promise)
    fireEvent.click(
      screen.getByRole('button', { name: 'Pedir ayuda controlada' })
    )
    const signal = feedbackCalls()[0][1]?.signal as AbortSignal
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar' }))
    expect(signal.aborted).toBe(true)
    pending.resolve(jsonResponse(day9Feedback))
    await waitFor(() =>
      expect(screen.queryByText('Guía controlada')).not.toBeInTheDocument()
    )
  })

  it('blocks rapid duplicate feedback activation while a request is pending', async () => {
    const pending = deferredResponse()
    await renderRecording()
    await confirmOriginal()
    mockApiFetch.mockReturnValueOnce(pending.promise)

    const feedbackButton = screen.getByRole('button', {
      name: 'Pedir ayuda controlada',
    })
    fireEvent.click(feedbackButton)
    fireEvent.click(feedbackButton)
    fireEvent.click(feedbackButton)

    expect(feedbackCalls()).toHaveLength(1)
    pending.resolve(jsonResponse(feedbackResponse()))
    await screen.findByText('Guía controlada')
  })

  it('attaches one successful feedback response in Strict Mode with revision 1', async () => {
    const pending = deferredResponse()
    await renderRecording(true)
    await confirmOriginal()
    mockApiFetch.mockReturnValueOnce(pending.promise)

    fireEvent.click(
      screen.getByRole('button', { name: 'Pedir ayuda controlada' })
    )
    expect(feedbackCalls()).toHaveLength(1)
    expect(latestFeedbackBody().transcript_confirmation_revision).toBe(1)
    pending.resolve(jsonResponse(feedbackResponse()))

    await screen.findByText('Guía controlada')
  })

  it('ignores a pending feedback response after unmount without a state-update warning', async () => {
    const pending = deferredResponse()
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const view = await renderRecording()
    await confirmOriginal()
    mockApiFetch.mockReturnValueOnce(pending.promise)
    fireEvent.click(
      screen.getByRole('button', { name: 'Pedir ayuda controlada' })
    )
    const signal = feedbackCalls()[0][1]?.signal as AbortSignal

    screen.getByText('Preparando ayuda controlada…')
    view.unmount()
    expect(signal.aborted).toBe(true)
    pending.resolve(jsonResponse(feedbackResponse()))
    await flushMicrotasks()
    expect(consoleError).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it('aborts and ignores a pending old revision response, then attaches revision 2 feedback', async () => {
    const pendingRevisionOne = deferredResponse()
    await renderRecording()
    await confirmOriginal('primeiro')
    mockApiFetch.mockReturnValueOnce(pendingRevisionOne.promise)
    fireEvent.click(
      screen.getByRole('button', { name: 'Pedir ayuda controlada' })
    )
    const oldSignal = feedbackCalls()[0][1]?.signal as AbortSignal
    expect(latestFeedbackBody().transcript_confirmation_revision).toBe(1)

    fireEvent.change(screen.getByLabelText('Texto revisado'), {
      target: { value: 'segundo' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar este texto' })
    )
    expect(oldSignal.aborted).toBe(true)
    pendingRevisionOne.resolve(jsonResponse(feedbackResponse(1)))
    await flushMicrotasks()
    expect(screen.queryByText('Guía controlada')).not.toBeInTheDocument()

    mockApiFetch.mockResolvedValueOnce(jsonResponse(feedbackResponse(2)))
    fireEvent.click(
      screen.getByRole('button', { name: 'Pedir ayuda controlada' })
    )
    expect(latestFeedbackBody().transcript_confirmation_revision).toBe(2)
    await screen.findByText('Guía controlada')
  })

  it('does not allow an older response to overwrite newer feedback after valid re-request', async () => {
    const older = deferredResponse()
    await renderRecording()
    await confirmOriginal('primeiro')
    mockApiFetch.mockReturnValueOnce(older.promise)
    fireEvent.click(
      screen.getByRole('button', { name: 'Pedir ayuda controlada' })
    )

    fireEvent.change(screen.getByLabelText('Texto revisado'), {
      target: { value: 'segundo' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar este texto' })
    )
    mockApiFetch.mockResolvedValueOnce(
      jsonResponse(
        feedbackResponse(2, { acknowledgement: 'new revision acknowledgement' })
      )
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Pedir ayuda controlada' })
    )
    await screen.findByText('new revision acknowledgement')

    older.resolve(
      jsonResponse(
        feedbackResponse(1, { acknowledgement: 'old revision acknowledgement' })
      )
    )
    await flushMicrotasks()
    expect(screen.getByText('new revision acknowledgement')).toBeInTheDocument()
    expect(
      screen.queryByText('old revision acknowledgement')
    ).not.toBeInTheDocument()
  })

  it('keeps confirmation revisions exact for unchanged, changed, empty, and Strict Mode confirmations', async () => {
    await renderRecording(true)
    await confirmOriginal('primeiro')
    mockApiFetch.mockResolvedValueOnce(jsonResponse(feedbackResponse(1)))
    fireEvent.click(
      screen.getByRole('button', { name: 'Pedir ayuda controlada' })
    )
    expect(latestFeedbackBody().transcript_confirmation_revision).toBe(1)
    await screen.findByText('Guía controlada')

    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar este texto' })
    )
    expect(screen.getByText('Guía controlada')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Texto revisado'), {
      target: { value: '' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar este texto' })
    )
    expect(
      screen.getByText('Escribe el texto revisado antes de confirmar.')
    ).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Texto revisado'), {
      target: { value: 'segundo' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar este texto' })
    )
    mockApiFetch.mockResolvedValueOnce(jsonResponse(feedbackResponse(2)))
    fireEvent.click(
      screen.getByRole('button', { name: 'Pedir ayuda controlada' })
    )
    expect(latestFeedbackBody().transcript_confirmation_revision).toBe(2)
  })

  it('rejects malformed or mismatched feedback responses without attaching feedback', async () => {
    const invalidResponses = [
      { feedback_id: 'wrong-id' },
      { attempt_role: 'latest_retry' },
      { source_confirmation_revision: 2 },
      { authorized_as_academic_feedback: true },
      { authorized_as_evidence: true },
      { acknowledgement: '' },
      { status: 'ready' },
      { storage_status: 'database' },
    ]

    for (const override of invalidResponses) {
      cleanup()
      mockApiFetch.mockReset()
      await renderRecording()
      await confirmOriginal()
      mockApiFetch.mockResolvedValueOnce(
        jsonResponse(feedbackResponse(1, override))
      )
      fireEvent.click(
        screen.getByRole('button', { name: 'Pedir ayuda controlada' })
      )
      await screen.findByText(
        'La ayuda técnica no estuvo disponible. Esto no es un resultado sobre tu portugués. Puedes escuchar tu grabación, usar la lista de cuatro movimientos e intentar de nuevo.'
      )
      expect(screen.queryByText('Guía controlada')).not.toBeInTheDocument()
      expect(
        screen.queryByText('Waiting for an optional post-feedback retry.')
      ).not.toBeInTheDocument()
      screen.getByText('Primera grabación')
    }
  })
  it('preserves the first recording while replacing only the most recent retry', async () => {
    await originalWithDraft()
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar este texto' })
    )
    vi.mocked(URL.createObjectURL).mockReturnValueOnce('blob:prior-retry')
    fireEvent.click(screen.getByRole('button', { name: 'Grabar otro intento' }))
    mockApiFetch.mockResolvedValueOnce(jsonResponse(day9Feedback))
    fireEvent.click(
      screen.getByRole('button', { name: 'Pedir ayuda controlada' })
    )
    expect(
      await screen.findByText('Puedes intentarlo de nuevo si te sirve.')
    ).toBeInTheDocument()
    vi.mocked(URL.createObjectURL).mockReturnValueOnce('blob:new-retry')
    fireEvent.click(screen.getByRole('button', { name: 'Grabar otro intento' }))
    expect(screen.getByText('Tu nuevo intento está listo.')).toBeInTheDocument()
    expect(
      screen.getByLabelText('Escuchar la primera grabación')
    ).toHaveAttribute('src', 'blob:audio')
    expect(screen.getByLabelText('Escuchar el último intento')).toHaveAttribute(
      'src',
      'blob:new-retry'
    )
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith(
      'blob:prior-retry'
    )
    expect(feedbackCalls()).toHaveLength(1)
  })
})
