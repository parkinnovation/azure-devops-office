import { NextResponse } from 'next/server'
import { getSessionCookieOptions, isSameOriginRequest, LOGIN_COOKIE } from '@/lib/auth-session'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Origem não permitida.' }, { status: 403, headers: NO_STORE })
  }

  const response = NextResponse.json({ ok: true }, { headers: NO_STORE })
  response.cookies.set(LOGIN_COOKIE, '', getSessionCookieOptions(request, 0))
  return response
}
