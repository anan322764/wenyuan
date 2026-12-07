import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const SECRET = process.env.WENYUAN_SECRET || 'wenyuan-dev-secret-please-change'
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7

/** 生成 `salt:hash` 形式的密码记录 */
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(String(password), salt, 64).toString('hex')
  return `${salt}:${hash}`
}

/** 校验密码，使用定长比较避免时序泄漏 */
export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':')
  if (!salt || !hash) return false
  const candidate = scryptSync(String(password), salt, 64)
  const expected = Buffer.from(hash, 'hex')
  if (candidate.length !== expected.length) return false
  return timingSafeEqual(candidate, expected)
}

const toBase64Url = (value) => Buffer.from(value).toString('base64url')

/** 极简 HS256 JWT，避免额外依赖 */
export function signToken(payload) {
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = toBase64Url(
    JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS }),
  )
  const signature = createHmac('sha256', SECRET).update(`${header}.${body}`).digest('base64url')
  return `${header}.${body}.${signature}`
}

export function verifyToken(token) {
  if (!token) return null
  const parts = String(token).split('.')
  if (parts.length !== 3) return null
  const [header, body, signature] = parts
  const expected = createHmac('sha256', SECRET).update(`${header}.${body}`).digest('base64url')
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  let payload
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
  } catch {
    return null
  }
  if (!payload?.exp || payload.exp < Math.floor(Date.now() / 1000)) return null
  return payload
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  const payload = verifyToken(token)
  if (!payload) {
    res.status(401).json({ error: '未登录或登录已过期' })
    return
  }
  req.userId = payload.sub
  next()
}
