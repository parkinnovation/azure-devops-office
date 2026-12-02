import { NextResponse } from 'next/server'
import { z } from 'zod'
import { AzureDevOpsError, advanceWorkItem, readConfig } from '@/lib/azure-devops/server'
import { WORK_ITEM_STATES } from '@/lib/devops/types'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

const bodySchema = z.object({ from: z.enum(WORK_ITEM_STATES) })
const idSchema = z.coerce.number().int().positive().max(2_147_483_647)

function isSameOrigin(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'same-origin') return true

  const origin = request.headers.get('origin')
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
  if (!origin || !host) return false
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Origem não permitida.' }, { status: 403, headers: NO_STORE })
  }

  const id = idSchema.safeParse((await params).id)
  const body = bodySchema.safeParse(await request.json().catch(() => null))
  if (!id.success || !body.success) {
    return NextResponse.json({ error: 'Requisição inválida.' }, { status: 400, headers: NO_STORE })
  }

  try {
    const config = readConfig()
    if (!config) return NextResponse.json({ error: 'Azure DevOps não configurado.' }, { status: 503, headers: NO_STORE })
    const result = await advanceWorkItem(config, id.data, body.data.from)
    return NextResponse.json(result, { headers: NO_STORE })
  } catch (error) {
    const status = error instanceof AzureDevOpsError ? error.status : 500
    const message = error instanceof AzureDevOpsError ? error.message : 'Não foi possível atualizar o item.'
    if (!(error instanceof AzureDevOpsError)) console.error('[devops] advance error', error)
    return NextResponse.json({ error: message }, { status, headers: NO_STORE })
  }
}
