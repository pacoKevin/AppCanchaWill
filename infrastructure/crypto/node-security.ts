import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from 'node:crypto'
import type {
  PasswordHasher,
  TokenService,
} from '@/application/ports/security'

const KEY_LENGTH = 64

export class ScryptPasswordHasher implements PasswordHasher {
  hash(password: string): string {
    const salt = randomBytes(16)
    const derived = scryptSync(password, salt, KEY_LENGTH)
    return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`
  }

  verify(password: string, passwordHash: string): boolean {
    const [algorithm, saltHex, hashHex] = passwordHash.split('$')
    if (algorithm !== 'scrypt' || !saltHex || !hashHex) return false
    try {
      const expected = Buffer.from(hashHex, 'hex')
      const derived = scryptSync(
        password,
        Buffer.from(saltHex, 'hex'),
        expected.length,
      )
      return (
        expected.length === derived.length && timingSafeEqual(expected, derived)
      )
    } catch {
      return false
    }
  }
}

export class NodeTokenService implements TokenService {
  generate(): string {
    return randomBytes(32).toString('hex')
  }

  hash(token: string): string {
    return createHash('sha256').update(token).digest('hex')
  }
}
