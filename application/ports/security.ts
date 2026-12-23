export interface PasswordHasher {
  hash(password: string): string
  verify(password: string, passwordHash: string): boolean
}

export interface TokenService {
  generate(): string
  hash(token: string): string
}
