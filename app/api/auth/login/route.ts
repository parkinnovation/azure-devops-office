import { NextResponse } from 'next/server'
import { z } from 'zod'
import {
  createSessionToken,
  credentialsMatch,
  getSessionCookieOptions,
  hasLoginConfiguration,
  isSameOriginRequest,
  LOGIN_COOKIE,
} from '@/lib/auth-session'

const NO_STORE = { 'Cache-Control': 'private, no-store' }
const credentialsSchema = z.object({
  username: z.string().min(1).max(256),
  password: z.string().min(1).max(1024),
})

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Origem não permitida.' }, { status: 403, headers: NO_STORE })
  }

  if (!hasLoginConfiguration()) {
    return NextResponse.json({ error: 'O login não está configurado no servidor.' }, { status: 503, headers: NO_STORE })
  }

  const parsed = credentialsSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !credentialsMatch(parsed.data.username, parsed.data.password)) {
    return NextResponse.json({ error: 'Usuário ou senha inválidos.' }, { status: 401, headers: NO_STORE })
  }

  const response = NextResponse.json({ ok: true }, { headers: NO_STORE })
  response.cookies.set(LOGIN_COOKIE, createSessionToken(), getSessionCookieOptions(request))
  return response
}
