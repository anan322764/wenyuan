import test from 'node:test'
import assert from 'node:assert/strict'

import {
  hashPassword,
  requireAuth,
  signToken,
  verifyPassword,
  verifyToken,
} from '../server/auth.js'

test('US-3 口令：同一密码两次哈希结果不同（盐随机），但都能校验通过', () => {
  const first = hashPassword('correct horse battery staple')
  const second = hashPassword('correct horse battery staple')

  assert.match(first, /^[0-9a-f]{32}:[0-9a-f]{128}$/)
  assert.notEqual(first, second)
  assert.equal(verifyPassword('correct horse battery staple', first), true)
  assert.equal(verifyPassword('correct horse battery staple', second), true)
})

test('US-3 口令：错误密码与损坏的哈希记录一律拒绝', () => {
  const stored = hashPassword('s3cret-pass')

  assert.equal(verifyPassword('s3cret-pas', stored), false)
  assert.equal(verifyPassword('s3cret-pass', 'not-a-hash'), false)
  assert.equal(verifyPassword('s3cret-pass', ''), false)
  assert.equal(verifyPassword('s3cret-pass', null), false)
})

test('US-4 令牌：签发后能被验证，负载里带上 sub 与过期时间', () => {
  const token = signToken({ sub: 42, username: 'demo' })
  const payload = verifyToken(token)

  assert.equal(token.split('.').length, 3)
  assert.equal(payload.sub, 42)
  assert.equal(payload.username, 'demo')
  assert.ok(payload.exp > Math.floor(Date.now() / 1000))
})

test('US-4 令牌：篡改负载或签名后验证失败', () => {
  const token = signToken({ sub: 1 })
  const [header, body, signature] = token.split('.')
  const tamperedBody = Buffer.from(JSON.stringify({ sub: 999, exp: 9999999999 })).toString('base64url')

  assert.equal(verifyToken(`${header}.${tamperedBody}.${signature}`), null)
  assert.equal(verifyToken(`${header}.${body}.${signature}x`), null)
})

test('US-4 令牌：格式非法或缺失时返回 null，而不是抛异常', () => {
  assert.equal(verifyToken(''), null)
  assert.equal(verifyToken(null), null)
  assert.equal(verifyToken('only-one-part'), null)
  assert.equal(verifyToken('a.b'), null)
  assert.equal(verifyToken('a.b.c'), null)
})

test('US-4 中间件：没有 Bearer 头时返回 401，不把请求放行', () => {
  const res = createResponse()
  let called = false

  requireAuth({ headers: {} }, res, () => {
    called = true
  })

  assert.equal(called, false)
  assert.equal(res.statusCode, 401)
  assert.match(res.body.error, /未登录|过期/)
})

test('US-4 中间件：令牌有效时写入 req.userId 并放行', () => {
  const token = signToken({ sub: 7 })
  const req = { headers: { authorization: `Bearer ${token}` } }
  const res = createResponse()
  let called = false

  requireAuth(req, res, () => {
    called = true
  })

  assert.equal(called, true)
  assert.equal(req.userId, 7)
  assert.equal(res.statusCode, null)
})

test('US-4 中间件：令牌无效时返回 401', () => {
  const res = createResponse()

  requireAuth({ headers: { authorization: 'Bearer broken.token.here' } }, res, () => {})

  assert.equal(res.statusCode, 401)
})

function createResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      return this
    },
  }
}
