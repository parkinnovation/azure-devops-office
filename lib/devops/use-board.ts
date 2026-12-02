'use client'

import useSWR from 'swr'
import type { BoardPayload } from './types'

export type BoardResponse = BoardPayload | { mode: 'demo'; reason: string }

async function fetcher(url: string): Promise<BoardResponse> {
  const res = await fetch(url, { cache: 'no-store' })
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new Error(body?.error ?? `Erro ${res.status} ao carregar o board`)
  return body as BoardResponse
}

export function useBoard(polling: boolean) {
  return useSWR<BoardResponse>('/api/devops/board', fetcher, {
    refreshInterval: (data) => (polling && data?.mode === 'azure' ? 30_000 : 0),
    revalidateOnFocus: true,
    keepPreviousData: true,
    shouldRetryOnError: false,
  })
}

export async function requestAdvance(id: number, from: string) {
  const res = await fetch(`/api/devops/work-items/${id}/advance`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ from }),
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new Error(body?.error ?? 'Não foi possível atualizar o item')
  return body as { id: number; state: string; changedBy?: string }
}
