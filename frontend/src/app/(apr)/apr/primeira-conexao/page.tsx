'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { apiFetch } from '@/lib/api'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'

type ModuleStatus = 'loading' | 'ready' | 'disabled' | 'error'

export default function AprPrimeiraConexaoPage() {
  const [status, setStatus] = useState<ModuleStatus>('loading')

  useEffect(() => {
    let active = true
    async function loadModule() {
      try {
        const response = await apiFetch('/api/apr/modules/primeira-conexao')
        if (active)
          setStatus(
            response.ok
              ? 'ready'
              : response.status === 404
                ? 'disabled'
                : 'error'
          )
      } catch {
        if (active) setStatus('error')
      }
    }
    void loadModule()
    return () => {
      active = false
    }
  }, [])

  return (
    <main
      lang="es"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-6 sm:px-6 lg:py-10"
    >
      <Card className="gap-6">
        <CardHeader>
          <CardTitle className="text-2xl sm:text-3xl" lang="pt-BR">
            Primeira Conexão
          </CardTitle>
          <CardDescription>Academia Português Reconectado</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {status === 'loading' && <p role="status">Cargando la práctica…</p>}
          {status === 'disabled' && (
            <p role="alert">
              Esta práctica no está disponible en este momento.
            </p>
          )}
          {status === 'error' && (
            <p role="alert">
              No pudimos abrir la práctica. Intenta de nuevo más tarde.
            </p>
          )}
          {status === 'ready' && (
            <>
              <p>
                Practica cómo presentarte en portugués y dejar espacio para que
                la otra persona responda.
              </p>
              <p className="text-muted-foreground text-sm">
                Práctica interna. No disponible para el público.
              </p>
              <Link
                className={buttonVariants()}
                href="/apr/primeira-conexao/lessons/enter-the-connection"
              >
                Empezar la práctica
              </Link>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
