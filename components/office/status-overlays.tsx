'use client'

import { AlertTriangle, RotateCw, X } from 'lucide-react'

export function LoadingScreen({ label }: { label: string }) {
  return (
    <div role="status" className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-background">
      <p className="font-pixel text-2xl font-bold uppercase">{label}</p>
      <div className="flex h-4 w-56 gap-1 bg-ink p-1" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className="flex-1 animate-pulse bg-accent" style={{ animationDelay: `${i * 80}ms` }} />
        ))}
      </div>
    </div>
  )
}

export function BoardError({ message, onRetry, onDemo }: { message: string; onRetry: () => void; onDemo: () => void }) {
  return (
    <main className="flex h-dvh items-center justify-center bg-background p-4">
      <section role="alert" className="pixel-panel flex max-w-md flex-col gap-4 p-5">
        <div className="flex items-center gap-3">
          <span className="pixel-button flex size-9 items-center justify-center bg-destructive text-destructive-foreground">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </span>
          <h1 className="font-pixel text-xl font-bold uppercase">Sem conexão com o board</h1>
        </div>
        <p className="leading-relaxed text-muted-foreground">{message}</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onRetry}
            className="pixel-button font-pixel flex flex-1 items-center justify-center gap-2 bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground uppercase focus-visible:outline-2 focus-visible:outline-ring"
          >
            <RotateCw className="size-4" aria-hidden="true" />
            Tentar de novo
          </button>
          <button
            type="button"
            onClick={onDemo}
            className="pixel-button font-pixel flex flex-1 items-center justify-center bg-secondary px-3 py-2 text-sm font-semibold uppercase focus-visible:outline-2 focus-visible:outline-ring"
          >
            Ver demo
          </button>
        </div>
      </section>
    </main>
  )
}

export function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div role="alert" className="pixel-panel absolute bottom-14 left-1/2 z-30 flex max-w-[90vw] -translate-x-1/2 items-center gap-3 px-3 py-2">
      <AlertTriangle className="size-4 shrink-0 text-destructive" aria-hidden="true" />
      <p className="text-sm leading-relaxed">{message}</p>
      <button type="button" onClick={onClose} aria-label="Fechar aviso" className="flex size-6 items-center justify-center hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring">
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  )
}
