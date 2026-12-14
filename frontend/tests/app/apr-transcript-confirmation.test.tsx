import { act } from '@testing-library/react'
import { day9Manifest, endpoint } from './apr-day9-fixtures'
import { StrictMode } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { mockApiFetch, recorderConfig } = vi.hoisted(() => ({
  mockApiFetch: vi.fn(),
  recorderConfig: { nextMimeType: 'audio/webm' },
}))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/lib/api', () => ({ apiFetch: mockApiFetch }))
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
      onClick={() => {
        const text = hasOriginalAttempt ? 'retry' : 'original'
        const mimeType = recorderConfig.nextMimeType
        const blob = mimeType
          ? new Blob([text], { type: mimeType })
          : new Blob([text])
        onCapture({
          blob,
          mimeType: mimeType || 'unknown',
          durationSeconds: hasOriginalAttempt ? 2 : 1,
        })
      }}
    >
      {hasOriginalAttempt ? 'Grabar otro intento' : 'Comenzar grabación'}
    </button>
  ),
}))

import { AprLessonPlayer } from '@/components/apr/AprLessonPlayer'

const forbiddenEndpointPattern =
  /\/api\/(stt|tts|conversation|conversations|assessment|progress|billing|llm)/

function deferredResponse() {
  let resolve!: (value: Response) => void
  const promise = new Promise<Response>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const manifest = day9Manifest()

async function renderAtRecordingStep(options: { strict?: boolean } = {}) {
  mockApiFetch.mockImplementation((url) =>
    url === endpoint
      ? Promise.resolve(jsonResponse(manifest))
      : Promise.reject(new Error('Unexpected request'))
  )
  const ui = <AprLessonPlayer endpoint={endpoint} />
  const result = render(options.strict ? <StrictMode>{ui}</StrictMode> : ui)
  await screen.findByText('Entrar en la conexión')
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  fireEvent.click(
    screen.getByLabelText('Comparte algo verdadero y termina con E você?')
  )
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  return result
}

function captureOriginal() {
  fireEvent.click(screen.getByRole('button', { name: 'Comenzar grabación' }))
}

function captureRetry(mimeType = 'audio/webm') {
  recorderConfig.nextMimeType = mimeType
  fireEvent.click(screen.getByRole('button', { name: 'Grabar otro intento' }))
}

function generateButtons() {
  return screen.getAllByRole('button', {
    name: /Solicitar transcripción|Generar otra transcripción/,
  })
}

function generateOriginal() {
  fireEvent.click(generateButtons()[0])
}

function generateRetry() {
  fireEvent.click(generateButtons()[1])
}

function latestRequest() {
  return mockApiFetch.mock.calls.at(-1) as [string, RequestInit]
}

function requestForm(callIndex = mockApiFetch.mock.calls.length - 1) {
  return mockApiFetch.mock.calls[callIndex][1].body as FormData
}

function expectNoForbiddenCalls() {
  const urls = mockApiFetch.mock.calls.map(([url]) => String(url))
  expect(urls.every((url) => !forbiddenEndpointPattern.test(url))).toBe(true)
}

describe('APR transcript confirmation', () => {
  beforeEach(() => {
    mockApiFetch.mockReset()
    recorderConfig.nextMimeType = 'audio/webm'
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => `blob:apr-${Math.random()}`),
      revokeObjectURL: vi.fn(),
    })
  })

  it('does not request transcription on render or capture, then uses only the APR endpoint after explicit action', async () => {
    await renderAtRecordingStep()
    expect(mockApiFetch).toHaveBeenCalledTimes(1)
    captureOriginal()
    expect(mockApiFetch).toHaveBeenCalledTimes(1)

    mockApiFetch.mockResolvedValueOnce(jsonResponse({ draft_text: 'máquina' }))
    generateOriginal()

    const [url, options] = latestRequest()
    expect(url).toBe(`${endpoint}/transcription-drafts`)
    expect(url).not.toBe('/api/stt')
    expect(options.headers).toBeUndefined()
    expectNoForbiddenCalls()
    await screen.findByText('Borrador automático')
  })

  it('sends original FormData with the selected Blob and known MIME filename', async () => {
    await renderAtRecordingStep()
    captureOriginal()
    mockApiFetch.mockResolvedValueOnce(
      jsonResponse({ draft_text: 'original draft' })
    )
    generateOriginal()

    const formData = requestForm()
    const audio = formData.get('audio') as File
    expect(formData.get('attempt_role')).toBe('original')
    expect(audio).toBeInstanceOf(File)
    expect(audio.name).toBe('apr-recording.webm')
    expect(audio.type).toBe('audio/webm')
    expect(await audio.text()).toBe('original')
  })

  it('uses latest_retry role and .bin filename for unknown browser audio', async () => {
    await renderAtRecordingStep()
    captureOriginal()
    captureRetry('')
    mockApiFetch.mockResolvedValueOnce(
      jsonResponse({ draft_text: 'retry draft' })
    )
    generateRetry()

    const formData = requestForm()
    const audio = formData.get('audio') as File
    expect(formData.get('attempt_role')).toBe('latest_retry')
    expect(audio.name).toBe('apr-recording.bin')
    expect(audio.type).toBe('')
    expect(await audio.text()).toBe('retry')
  })

  it('announces processing and blocks rapid duplicate requests synchronously', async () => {
    const pending = deferredResponse()
    await renderAtRecordingStep()
    captureOriginal()
    mockApiFetch.mockReturnValueOnce(pending.promise)

    generateOriginal()
    generateOriginal()
    generateOriginal()

    expect(mockApiFetch).toHaveBeenCalledTimes(2)
    expect(screen.getByText(/Generando la transcripción/)).toBeInTheDocument()
    pending.resolve(jsonResponse({ draft_text: 'one request' }))
    await screen.findByDisplayValue('one request')
  })

  it('preserves machine draft separately, blocks empty confirmation, and allows reconfirmation', async () => {
    await renderAtRecordingStep()
    captureOriginal()
    mockApiFetch.mockResolvedValueOnce(
      jsonResponse({ draft_text: 'rascunho da máquina' })
    )
    generateOriginal()
    await screen.findByText('Borrador automático')

    const textarea = screen.getByLabelText('Texto revisado')
    expect(textarea).toHaveValue('rascunho da máquina')
    fireEvent.change(textarea, { target: { value: '   ' } })
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar este texto' })
    )
    expect(
      screen.getByText('Escribe el texto revisado antes de confirmar.')
    ).toBeInTheDocument()

    fireEvent.change(textarea, { target: { value: 'fala revisada' } })
    expect(screen.getAllByText('rascunho da máquina').length).toBeGreaterThan(0)
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar este texto' })
    )
    expect(screen.getByText('Texto confirmado por ti')).toBeInTheDocument()
    expect(screen.getAllByText('fala revisada').length).toBeGreaterThan(0)

    fireEvent.change(textarea, { target: { value: 'fala reconfirmada' } })
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar este texto' })
    )
    expect(screen.getAllByText('fala reconfirmada').length).toBeGreaterThan(0)
    expect(screen.queryByText('fala revisada')).not.toBeInTheDocument()
  })

  it('clears stale confirmation when a new draft succeeds and disables editing while pending', async () => {
    const pending = deferredResponse()
    await renderAtRecordingStep()
    captureOriginal()
    mockApiFetch.mockResolvedValueOnce(
      jsonResponse({ draft_text: 'draft one' })
    )
    generateOriginal()
    await screen.findByDisplayValue('draft one')
    const textarea = screen.getByLabelText('Texto revisado')
    fireEvent.change(textarea, { target: { value: 'confirmed one' } })
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar este texto' })
    )
    expect(screen.getAllByText('confirmed one').length).toBeGreaterThan(0)

    mockApiFetch.mockReturnValueOnce(pending.promise)
    fireEvent.click(
      screen.getByRole('button', { name: 'Generar otra transcripción' })
    )
    expect(textarea).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Confirmar este texto' })
    ).toBeDisabled()
    pending.resolve(jsonResponse({ draft_text: 'draft two' }))

    await screen.findByDisplayValue('draft two')
    expect(screen.queryByText('confirmed one')).not.toBeInTheDocument()
    expect(
      screen.getByLabelText('Escuchar la primera grabación')
    ).toBeInTheDocument()
  })

  it('keeps original and retry transcript states separate and retry replacement clears only retry state', async () => {
    await renderAtRecordingStep()
    captureOriginal()
    captureRetry('audio/mp4')
    mockApiFetch
      .mockResolvedValueOnce(jsonResponse({ draft_text: 'original draft' }))
      .mockResolvedValueOnce(jsonResponse({ draft_text: 'retry draft' }))
    generateOriginal()
    await screen.findByDisplayValue('original draft')
    generateRetry()
    await screen.findByDisplayValue('retry draft')

    captureRetry('audio/wav')

    expect(screen.getAllByText('original draft').length).toBeGreaterThan(0)
    expect(screen.queryByText('retry draft')).not.toBeInTheDocument()
    expect(
      screen.getByLabelText('Escuchar la primera grabación')
    ).toBeInTheDocument()
    expect(
      screen.getByLabelText('Escuchar el último intento')
    ).toBeInTheDocument()
  })

  it('preserves transcripts through Back/Continue and cancelled Restart, then clears them on confirmed Restart', async () => {
    await renderAtRecordingStep()
    captureOriginal()
    mockApiFetch.mockResolvedValueOnce(jsonResponse({ draft_text: 'keep me' }))
    generateOriginal()
    await screen.findByDisplayValue('keep me')

    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    await screen.findByText('Reflexiona')
    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }))
    expect(screen.getAllByText('keep me').length).toBeGreaterThan(0)

    vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar' }))
    expect(screen.getAllByText('keep me').length).toBeGreaterThan(0)

    vi.spyOn(window, 'confirm').mockReturnValueOnce(true)
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar' }))
    expect(screen.queryByText('keep me')).not.toBeInTheDocument()
    expect(screen.getByText('Entrar en la conexión')).toBeInTheDocument()
  })

  it('ignores stale retry responses after retry replacement', async () => {
    const stale = deferredResponse()
    await renderAtRecordingStep()
    captureOriginal()
    captureRetry('audio/webm')
    mockApiFetch.mockReturnValueOnce(stale.promise)
    generateRetry()
    captureRetry('audio/webm')
    await act(async () => {
      stale.resolve(jsonResponse({ draft_text: 'stale retry' }))
    })
    await waitFor(() =>
      expect(screen.queryByText('stale retry')).not.toBeInTheDocument()
    )
  })

  it('ignores stale responses after Restart and unmount', async () => {
    const afterRestart = deferredResponse()
    const firstRender = await renderAtRecordingStep()
    captureOriginal()
    mockApiFetch.mockReturnValueOnce(afterRestart.promise)
    generateOriginal()
    vi.spyOn(window, 'confirm').mockReturnValueOnce(true)
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar' }))
    await act(async () => {
      afterRestart.resolve(jsonResponse({ draft_text: 'after restart' }))
    })
    await waitFor(() =>
      expect(screen.queryByText('after restart')).not.toBeInTheDocument()
    )
    firstRender.unmount()

    const afterUnmount = deferredResponse()
    const { unmount } = await renderAtRecordingStep()
    captureOriginal()
    mockApiFetch.mockReturnValueOnce(afterUnmount.promise)
    generateOriginal()
    unmount()
    await act(async () => {
      afterUnmount.resolve(jsonResponse({ draft_text: 'after unmount' }))
    })
    await waitFor(() =>
      expect(screen.queryByText('after unmount')).not.toBeInTheDocument()
    )
  })

  it('keeps React StrictMode mounted state valid for an explicit transcript response', async () => {
    await renderAtRecordingStep({ strict: true })
    captureOriginal()
    mockApiFetch.mockResolvedValueOnce(
      jsonResponse({ draft_text: 'strict draft' })
    )
    generateOriginal()
    await screen.findByDisplayValue('strict draft')
  })

  it('preserves audio and allows Continue when transcription fails without requiring success or confirmation', async () => {
    await renderAtRecordingStep()
    captureOriginal()
    mockApiFetch.mockResolvedValueOnce(new Response('{}', { status: 502 }))
    generateOriginal()
    await screen.findByText(
      'No pudimos generar la transcripción. Esto es un problema técnico, no un resultado sobre tu portugués.'
    )
    expect(
      screen.getByLabelText('Escuchar la primera grabación')
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() =>
      expect(screen.getByText('Reflexiona')).toBeInTheDocument()
    )
  })

  it('requires only original audio for Continue and keeps completion non-academic', async () => {
    await renderAtRecordingStep()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(
      screen.getByText(
        'Graba un primer intento o completa la práctica escrita antes de continuar.'
      )
    ).toBeInTheDocument()
    captureOriginal()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    await screen.findByText('Reflexiona')
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(screen.getAllByText('Tu práctica de hoy')[0]).toBeInTheDocument()
    expect(screen.getByText(/Esto no genera una nota/)).toBeInTheDocument()
    expect(
      screen.queryByText(/CEFR|fluency|grade|XP|streak|pronunciation result/i)
    ).not.toBeInTheDocument()
    expectNoForbiddenCalls()
  })
})
