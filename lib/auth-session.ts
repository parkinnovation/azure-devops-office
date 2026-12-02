import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

export const LOGIN_COOKIE = 'devops-office-session'
export const SESSION_TTL_SECONDS = 60 * 60 * 8

export function getSessionCookieOptions(request: Request, maxAge = SESSION_TTL_SECONDS) {
  const forwardedProtocol = request.headers.get('x-forwarded-proto')?.split(',')[0].trim()
  const secure =
    process.env.NODE_ENV === 'production' ||
    forwardedProtocol === 'https' ||
    new URL(request.url).protocol === 'https:' ||
    request.headers.get('origin')?.startsWith('https://') === true

  return {
    httpOnly: true,
    secure,
    sameSite: secure ? ('none' as const) : ('lax' as const),
    partitioned: secure,
    path: '/',
    maxAge,
  }
}

function getSecret() {
  return process.env.APP_LOGIN_SECRET
}

export function hasLoginConfiguration() {
  return Boolean(process.env.APP_LOGIN_USERNAME && process.env.APP_LOGIN_PASSWORD && getSecret())
}

function constantTimeEqual(left: string, right: string) {
  const leftHash = createHash('sha256').update(left).digest()
  const rightHash = createHash('sha256').update(right).digest()
  return timingSafeEqual(leftHash, rightHash)
}

export function credentialsMatch(username: string, password: string) {
  const expectedUsername = process.env.APP_LOGIN_USERNAME
  const expectedPassword = process.env.APP_LOGIN_PASSWORD
  if (!expectedUsername || !expectedPassword) return false

  const usernameMatches = constantTimeEqual(username, expectedUsername)
  const passwordMatches = constantTimeEqual(password, expectedPassword)
  return usernameMatches && passwordMatches
}

function sign(value: string) {
  const secret = getSecret()
  if (!secret) throw new Error('APP_LOGIN_SECRET não configurada')
  return createHmac('sha256', secret).update(value).digest('base64url')
}

export function createSessionToken() {
  const expiresAt = String(Date.now() + SESSION_TTL_SECONDS * 1000)
  return `${expiresAt}.${sign(expiresAt)}`
}

export function isSessionTokenValid(token: string | undefined) {
  if (!token) return false
  const separator = token.indexOf('.')
  if (separator < 1 || separator !== token.lastIndexOf('.')) return false

  const expiresAt = token.slice(0, separator)
  const expiresAtMs = Number(expiresAt)
  if (!Number.isSafeInteger(expiresAtMs) || expiresAtMs <= Date.now()) return false

  try {
    const actual = Buffer.from(token.slice(separator + 1), 'base64url')
    const expected = Buffer.from(sign(expiresAt), 'base64url')
    return actual.length === expected.length && timingSafeEqual(actual, expected)
  } catch {
    return false
  }
}

export function isSameOriginRequest(request: Request) {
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
