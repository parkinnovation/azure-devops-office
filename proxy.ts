import { NextRequest, NextResponse } from 'next/server'
import { isSessionTokenValid, LOGIN_COOKIE } from '@/lib/auth-session'

const PUBLIC_PATHS = new Set(['/login', '/api/auth/login', '/api/auth/logout'])

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isAuthenticated = isSessionTokenValid(request.cookies.get(LOGIN_COOKIE)?.value)

  if (pathname === '/login') {
    return isAuthenticated
      ? NextResponse.redirect(new URL('/', request.url))
      : NextResponse.next()
  }

  if (PUBLIC_PATHS.has(pathname)) return NextResponse.next()
  if (isAuthenticated) return NextResponse.next()

  if (pathname.startsWith('/api/')) {
    return NextResponse.json(
      { error: 'Autenticação necessária.' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
    )
  }

  const loginUrl = new URL('/login', request.url)
  loginUrl.searchParams.set('next', `${pathname}${request.nextUrl.search}`)
  return NextResponse.redirect(loginUrl)
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|audio/).*)'],
}
