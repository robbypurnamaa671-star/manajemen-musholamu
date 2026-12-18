// Local PIN lock. The PIN is never stored: only a salted PBKDF2-SHA256 hash of it.
// This stops other people from casually opening the app on this phone. It does NOT
// encrypt the data, which stays readable to anyone with root access or a USB debug
// connection to the device.
import type { PinLock } from './types'

const ITERATIONS = 120_000
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')

async function derive(pin: string, salt: string, iterations: number): Promise<string> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) throw new Error('Perangkat ini tidak mendukung PIN.')
  const key = await subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations }, key, 256)
  return hex(bits)
}

export const isValidPin = (pin: string) => /^\d{4,6}$/.test(pin)

export async function createPin(pin: string): Promise<PinLock> {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer)
  return { salt, hash: await derive(pin, salt, ITERATIONS), iterations: ITERATIONS, length: pin.length }
}

export async function checkPin(pin: string, lock: PinLock): Promise<boolean> {
  const h = await derive(pin, lock.salt, lock.iterations)
  // constant-time compare
  if (h.length !== lock.hash.length) return false
  let diff = 0
  for (let i = 0; i < h.length; i++) diff |= h.charCodeAt(i) ^ lock.hash.charCodeAt(i)
  return diff === 0
}
