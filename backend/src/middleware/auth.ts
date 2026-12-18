import type { MiddlewareHandler } from 'hono'
import type { Env } from '../types'
import { ApiError } from '../lib/errors'
import { statement } from '../lib/database'

type Claims = {
  iss: string
  aud: string
  sub: string
  exp: number
  iat: number
  auth_time: number
  email_verified?: boolean
}

type PublicKey = JsonWebKey & { kid?: string }
type FirebaseUser = {
  localId: string
  disabled?: boolean
  validSince?: string
  emailVerified?: boolean
}

const unauthorized = () => new ApiError(401, 'UNAUTHORIZED', 'ログインし直してください')
const unavailable = () => new ApiError(503, 'AUTH_UNAVAILABLE', '認証サービスに接続できません')

let cache: { keys: PublicKey[]; expires: number } | undefined

function decode(value: string) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=')
  return Uint8Array.from(atob(base64), char => char.charCodeAt(0))
}

function json(value: string) {
  return JSON.parse(new TextDecoder().decode(decode(value)))
}

async function verify(token: string, project: string): Promise<Claims> {
  const parts = token.split('.')
  if (parts.length !== 3) throw unauthorized()

  let header: any
  let claims: Claims
  try {
    header = json(parts[0])
    claims = json(parts[1])
  } catch {
    throw unauthorized()
  }

  const time = Math.floor(Date.now() / 1000)

  // 署名だけでなく、プロジェクト、ユーザーID、有効期限なども検証する。
  if (
    !header || header.alg !== 'RS256' || typeof header.kid !== 'string'
    || !claims || claims.iss !== 'https://securetoken.google.com/' + project
    || claims.aud !== project || typeof claims.sub !== 'string'
    || !claims.sub || claims.sub.length > 128
    || !Number.isInteger(claims.exp) || claims.exp <= time
    || !Number.isInteger(claims.iat) || claims.iat > time + 60
    || !Number.isInteger(claims.auth_time) || claims.auth_time > time + 60
  ) throw unauthorized()

  if (!cache || cache.expires < Date.now() || !cache.keys.some(key => key.kid === header.kid)) {
    const response = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
    if (!response.ok) throw unavailable()

    const data = await response.json() as { keys: PublicKey[] }
    const age = Number(response.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1] ?? 300)
    cache = { keys: data.keys, expires: Date.now() + Math.min(age, 3600) * 1000 }
  }

  const jwk = cache.keys.find(key => key.kid === header.kid)
  if (!jwk) throw unauthorized()

  try {
    const key = await crypto.subtle.importKey(
      'jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'],
    )
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5', key, decode(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]),
    )
    if (!valid) throw unauthorized()
  } catch {
    throw unauthorized()
  }

  return claims
}

async function lookupUser(token: string, apiKey: string, claims: Claims) {
  const response = await fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(apiKey),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token }),
    },
  )

  if (!response.ok) {
    if (response.status >= 500 || response.status === 429) throw unavailable()
    throw unauthorized()
  }

  const data = await response.json() as { users?: FirebaseUser[] }
  const user = data.users?.find(user => user.localId === claims.sub)
  if (!user || user.disabled || Number(user.validSince ?? 0) > claims.auth_time) throw unauthorized()
  return user
}

export const auth: MiddlewareHandler<Env> = async (c, next) => {
  const token = c.req.header('Authorization')?.match(/^Bearer (\S+)$/)?.[1]
  if (!token) throw unauthorized()

  if (!c.env.FIREBASE_PROJECT_ID || !c.env.FIREBASE_API_KEY) {
    throw new ApiError(503, 'AUTH_UNAVAILABLE', 'Firebaseの設定が必要です')
  }

  const claims = await verify(token, c.env.FIREBASE_PROJECT_ID)
  const user = await lookupUser(token, c.env.FIREBASE_API_KEY, claims)

  // 初期化APIのみメール認証前の呼び出しを許可する。
  const isInitialize = c.req.method === 'POST' && c.req.path === '/api/v1/users/me/initialize'
  if (!isInitialize && (!claims.email_verified || !user.emailVerified)) {
    throw new ApiError(403, 'EMAIL_NOT_VERIFIED', 'メール確認を完了してください')
  }

  const job = await statement(c.env.devpath_db,
    'SELECT status FROM account_deletion_jobs WHERE user_id=?', claims.sub).first()
  const isDeletion = c.req.method === 'DELETE' && c.req.path === '/api/v1/users/me'

  if (job && !isDeletion) {
    throw new ApiError(409, 'ACCOUNT_DELETING', 'アカウント削除処理中です')
  }

  c.set('uid', claims.sub)
  c.set('authTime', claims.auth_time)
  await next()
}
