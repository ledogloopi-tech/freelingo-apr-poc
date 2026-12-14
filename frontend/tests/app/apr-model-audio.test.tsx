import { StrictMode } from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AprLessonPlayer } from '@/components/apr/AprLessonPlayer'
import {
  day9Manifest,
  endpoint,
  jsonResponse,
  modelAudioId,
} from './apr-day9-fixtures'

const { mockApiFetch } = vi.hoisted(() => ({ mockApiFetch: vi.fn() }))
vi.mock('@/lib/api', () => ({ apiFetch: mockApiFetch }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/components/apr/AprAudioRecorder', () => ({
  AprAudioRecorder: () => <button type="button">Comenzar grabación</button>,
}))

beforeEach(() => {
  mockApiFetch.mockReset()
  vi.stubGlobal('URL', {
    createObjectURL: vi.fn((blob: Blob) => `blob:model:${blob.size}`),
    revokeObjectURL: vi.fn(),
  })
})
async function step2(strict = false) {
  mockApiFetch.mockImplementation((url) =>
    url === endpoint
      ? Promise.resolve(jsonResponse(day9Manifest()))
      : Promise.reject(new Error('Unexpected request'))
  )
  const lesson = <AprLessonPlayer endpoint={endpoint} />
  const view = render(strict ? <StrictMode>{lesson}</StrictMode> : lesson)
  await screen.findByText('Entrar en la conexión')
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  await screen.findByText('Escucha una apertura')
  return view
}

function deferredAudio() {
  let resolve!: (response: Response) => void
  const promise = new Promise<Response>((done) => {
    resolve = done
  })
  return { promise, resolve }
}
function audioResponse(text: string) {
  return new Response(text, { headers: { 'Content-Type': 'audio/mpeg' } })
}
const askAudio = () =>
  screen.getByRole('button', { name: 'Escuchar audio temporal' })
const playback = () => screen.queryByLabelText('Escuchar el modelo')
const audioCalls = () =>
  mockApiFetch.mock.calls.filter(([url]) => url === endpoint + '/model-audio')
describe('APR Day 9 model audio', () => {
  it('is optional, in Step 2, explicit, server-identified, no-autoplay, temporary, and revokes URLs', async () => {
    await step2()
    expect(mockApiFetch).toHaveBeenCalledTimes(1)
    expect(
      screen.getAllByText(
        'Audio temporal generado para pruebas. No es la grabación final de la Academia.'
      ).length
    ).toBeGreaterThan(0)
    mockApiFetch.mockResolvedValueOnce(
      new Response('audio', {
        status: 200,
        headers: {
          'Content-Type': 'audio/mpeg',
          'X-APR-Audio-Status': 'generated-temporary-testing',
          'X-APR-Audio-Language': 'pt-BR',
        },
      })
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Escuchar audio temporal' })
    )
    const audio = await screen.findByLabelText('Escuchar el modelo')
    expect(audio).not.toHaveAttribute('autoplay')
    fireEvent.loadedMetadata(audio)
    expect((audio as HTMLAudioElement).defaultPlaybackRate).toBe(0.8)
    expect((audio as HTMLAudioElement).playbackRate).toBe(0.8)
    expect((audio as HTMLAudioElement).preservesPitch).toBe(true)
    expect(JSON.parse(mockApiFetch.mock.calls[1][1].body)).toEqual({
      model_audio_id: modelAudioId,
    })
    mockApiFetch.mockResolvedValueOnce(
      new Response('new', {
        status: 200,
        headers: { 'Content-Type': 'audio/mpeg' },
      })
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Generar de nuevo audio temporal' })
    )
    await waitFor(() =>
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:model:5')
    )
    await waitFor(() =>
      expect(playback()).toHaveAttribute('src', 'blob:model:3')
    )
    const regenerated = playback() as HTMLAudioElement
    regenerated.playbackRate = 1
    fireEvent.loadedMetadata(regenerated)
    expect(regenerated.playbackRate).toBe(0.8)
  })

  it('treats TTS failure as technical and still allows progression', async () => {
    await step2()
    mockApiFetch.mockResolvedValueOnce(new Response('', { status: 503 }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Escuchar audio temporal' })
    )
    expect(
      await screen.findByText(/No pudimos generar el audio temporal/)
    ).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(
      await screen.findByText('Abre espacio para una respuesta')
    ).toBeDefined()
  })
  it('allows one explicit request in Strict Mode and exposes no audio internals', async () => {
    await step2(true)
    expect(audioCalls()).toHaveLength(0)
    mockApiFetch.mockResolvedValueOnce(
      new Response(new Uint8Array([1, 2, 3]).buffer)
    )
    fireEvent.click(askAudio())
    const audio = await screen.findByLabelText('Escuchar el modelo')
    expect(audio).not.toHaveAttribute('autoplay')
    expect(audioCalls()).toHaveLength(1)
    expect(
      screen.queryByText(/MIME|bytes|generated-temporary-testing|APR-AUD/)
    ).toBeNull()
  })

  it('suppresses duplicate audio requests and late responses after unmount', async () => {
    const { unmount } = await step2()
    const pending = deferredAudio()
    mockApiFetch.mockReturnValueOnce(pending.promise)
    const button = askAudio()
    fireEvent.click(button)
    fireEvent.click(button)
    expect(button).toBeDisabled()
    expect(audioCalls()).toHaveLength(1)
    const signal = audioCalls()[0][1].signal as AbortSignal
    unmount()
    expect(signal.aborted).toBe(true)
    await act(async () => pending.resolve(audioResponse('late')))
    expect(URL.createObjectURL).not.toHaveBeenCalled()
  })

  it('retains audio across navigation and cancelled restart but clears it on confirmed restart', async () => {
    await step2()
    mockApiFetch.mockResolvedValueOnce(audioResponse('keep'))
    fireEvent.click(askAudio())
    await screen.findByLabelText('Escuchar el modelo')
    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }))
    expect(playback()).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(playback()).toHaveAttribute('src', 'blob:model:4')
    vi.spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true)
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar' }))
    expect(playback()).toHaveAttribute('src', 'blob:model:4')
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar' }))
    expect(playback()).toBeNull()
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:model:4')
  })

  it('aborts on restart and cannot let an older audio response replace a newer clip', async () => {
    await step2()
    const old = deferredAudio()
    mockApiFetch.mockReturnValueOnce(old.promise)
    fireEvent.click(askAudio())
    const signal = audioCalls()[0][1].signal as AbortSignal
    vi.spyOn(window, 'confirm').mockReturnValueOnce(true)
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar' }))
    expect(signal.aborted).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    mockApiFetch.mockResolvedValueOnce(audioResponse('new'))
    fireEvent.click(askAudio())
    await screen.findByLabelText('Escuchar el modelo')
    await act(async () => old.resolve(audioResponse('stale')))
    expect(playback()).toHaveAttribute('src', 'blob:model:3')
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
  })
})
