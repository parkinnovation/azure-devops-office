import { NextResponse } from 'next/server'
import { AzureDevOpsError, getBoard, readConfig } from '@/lib/azure-devops/server'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

export async function GET(request: Request) {
  try {
    const config = readConfig()
    if (!config) {
      return NextResponse.json({ mode: 'demo', reason: 'not_configured' }, { status: 200, headers: NO_STORE })
    }
    const fresh = new URL(request.url).searchParams.get('fresh') === '1'
    const board = await getBoard(config, { fresh })
    return NextResponse.json(board, { headers: NO_STORE })
  } catch (error) {
    const status = error instanceof AzureDevOpsError ? error.status : 500
    const message = error instanceof AzureDevOpsError ? error.message : 'Não foi possível carregar o board.'
    if (!(error instanceof AzureDevOpsError)) console.error('[devops] board error', error)
    return NextResponse.json({ error: message }, { status, headers: NO_STORE })
  }
}
