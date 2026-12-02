'use client'

import { useState, type FormEvent } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function LoginForm() {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setPending(true)

    const formData = new FormData(event.currentTarget)
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: formData.get('username'),
          password: formData.get('password'),
        }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok) {
        setError(result?.error ?? 'Não foi possível entrar. Tente novamente.')
        return
      }
      window.location.replace('/')
    } catch {
      setError('Falha de conexão. Tente novamente.')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-8">
      <section aria-labelledby="login-title" className="pixel-panel w-full max-w-sm p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="pixel-button flex size-11 shrink-0 items-center justify-center bg-primary text-primary-foreground">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-pixel text-xs leading-relaxed text-muted-foreground uppercase">Acesso restrito</p>
            <h1 id="login-title" className="font-pixel text-xl leading-relaxed font-bold tracking-wide text-foreground uppercase">
              DevOps Office
            </h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="username" className="text-sm font-medium text-foreground">Usuário</label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              required
              maxLength={256}
              autoFocus
              className="h-11 w-full border-2 border-border bg-background px-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="password" className="text-sm font-medium text-foreground">Senha</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={1024}
              className="h-11 w-full border-2 border-border bg-background px-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
            />
          </div>
          {error ? <p role="alert" className="text-sm leading-relaxed text-destructive">{error}</p> : null}
          <Button type="submit" size="lg" disabled={pending} className="mt-1 w-full rounded-none font-semibold uppercase">
            {pending ? 'Verificando…' : 'Entrar'}
          </Button>
        </form>
      </section>
    </main>
  )
}
