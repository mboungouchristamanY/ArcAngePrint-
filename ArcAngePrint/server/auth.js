import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000

function toBase64Url(input) {
  return Buffer.from(input).toString('base64url')
}

function fromBase64Url(input) {
  return Buffer.from(input, 'base64url').toString('utf8')
}

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(String(password), salt, 64).toString('hex')
  return `scrypt$${salt}$${derived}`
}

export function verifyPassword(password, stored) {
  const [scheme, salt, digest] = String(stored || '').split('$')
  if (scheme !== 'scrypt' || !salt || !digest) return false
  const expected = Buffer.from(digest, 'hex')
  const actual = scryptSync(String(password), salt, expected.length)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

function sign(secret, payload) {
  const encoded = toBase64Url(JSON.stringify(payload))
  const signature = createHmac('sha256', secret).update(encoded).digest('base64url')
  return `${encoded}.${signature}`
}

function verify(secret, token) {
  const [encoded, signature] = String(token || '').split('.')
  if (!encoded || !signature) return null
  const expected = createHmac('sha256', secret).update(encoded).digest('base64url')
  const expectedBuffer = Buffer.from(expected)
  const actualBuffer = Buffer.from(signature)
  if (expectedBuffer.length !== actualBuffer.length) return null
  if (!timingSafeEqual(expectedBuffer, actualBuffer)) return null
  try {
    const payload = JSON.parse(fromBase64Url(encoded))
    if (!payload?.exp || payload.exp < Date.now()) return null
    return payload
  } catch {
    return null
  }
}

export function createAuth({ secret, password }) {
  const passwordHash = hashPassword(password)

  return {
    ttl: TOKEN_TTL_MS,
    verifyPassword: (candidate) => verifyPassword(candidate, passwordHash),
    issue(role = 'admin', claims = {}) {
      const expiresAt = Date.now() + TOKEN_TTL_MS
      return { token: sign(secret, { ...claims, role, exp: expiresAt }), expiresAt }
    },
    verify: (token) => verify(secret, token),
  }
}

export function bearerToken(req) {
  const header = String(req.headers.authorization || '')
  return header.startsWith('Bearer ') ? header.slice(7).trim() : ''
}
