import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

export function hashGroupPin(pin) {
  if (!/^[0-9]{6,12}$/.test(String(pin ?? ''))) throw new Error('Use a group PIN of 6 to 12 digits.')
  const salt = randomBytes(16).toString('hex')
  return salt + ':' + scryptSync(pin, salt, 32).toString('hex')
}

export function verifyGroupPin(pin, credential) {
  if (typeof pin !== 'string' || !/^[0-9]{6,12}$/.test(pin) || !credential) return false
  const [salt, digest] = credential.split(':')
  return timingSafeEqual(Buffer.from(digest, 'hex'), scryptSync(pin, salt, 32))
}
