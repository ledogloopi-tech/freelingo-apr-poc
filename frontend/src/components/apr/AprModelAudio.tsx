import { Button } from '@/components/ui/button'

const MODEL_PLAYBACK_RATE = 0.8

export type AprModelAudioStatus =
  | 'not_requested'
  | 'requesting'
  | 'ready'
  | 'technical_error'

export type AprModelAudioMetadata = {
  language: string
  status: string
}

export type AprModelAudioState = {
  status: AprModelAudioStatus
  objectUrl: string
  mimeType: string
  byteSize: number
  technicalError: string
  requestGeneration: number
  metadata?: AprModelAudioMetadata
}

export function createEmptyModelAudioState(): AprModelAudioState {
  return {
    status: 'not_requested',
    objectUrl: '',
    mimeType: '',
    byteSize: 0,
    technicalError: '',
    requestGeneration: 0,
  }
}

type Props = {
  state: AprModelAudioState
  disclosure: string
  onGenerate: () => void
}

export function AprModelAudio({ state, disclosure, onGenerate }: Props) {
  const isRequesting = state.status === 'requesting'
  const hasAudio = state.status === 'ready' && state.objectUrl

  return (
    <section
      className="space-y-3 rounded-lg border p-4"
      aria-labelledby="apr-model-audio-heading"
    >
      <h3 id="apr-model-audio-heading" className="font-medium">
        Modelo de audio
      </h3>
      <p className="text-muted-foreground text-sm">{disclosure}</p>
      <p className="text-muted-foreground text-sm">
        Puedes continuar sin escucharlo.
      </p>
      <Button type="button" onClick={onGenerate} disabled={isRequesting}>
        {hasAudio
          ? 'Generar de nuevo audio temporal'
          : 'Escuchar audio temporal'}
      </Button>
      {isRequesting && (
        <p role="status" aria-live="polite" className="text-sm">
          Generando audio temporal. Puedes continuar si no está disponible.
        </p>
      )}
      {state.status === 'technical_error' && (
        <div role="alert" className="space-y-2 text-sm">
          <p>
            No pudimos generar el audio temporal. Esto es un problema técnico,
            no un resultado sobre tu portugués.
          </p>
          <Button type="button" variant="outline" onClick={onGenerate}>
            Intentar audio temporal de nuevo
          </Button>
        </div>
      )}
      {hasAudio && (
        <div className="space-y-2 rounded-md border p-3 text-sm">
          <p className="font-medium">Escuchar el modelo</p>
          <audio
            controls
            preload="metadata"
            onLoadedMetadata={({ currentTarget: audio }) => {
              audio.defaultPlaybackRate = MODEL_PLAYBACK_RATE
              audio.playbackRate = MODEL_PLAYBACK_RATE
              audio.preservesPitch = true
            }}
            src={state.objectUrl}
            aria-label="Escuchar el modelo"
          />
        </div>
      )}
    </section>
  )
}
