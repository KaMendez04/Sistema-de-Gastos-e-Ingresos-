import { Capacitor } from '@capacitor/core'
import { BiometricAuth } from '@aparajita/capacitor-biometric-auth'

/**
 * Bloqueo de la app. Se guarda solo en este celular (no en la nube):
 *  - 'device': usa el bloqueo del teléfono (huella, cara, PIN o patrón del celular)
 *  - 'pin':    un PIN propio de la app (sirve también en el navegador)
 * El PIN nunca se guarda en texto: solo un hash SHA-256 con sal.
 */
export type LockMode = 'off' | 'device' | 'pin'

const MODE_KEY = 'mp.lock.mode'
const PIN_KEY = 'mp.lock.pin'
/** Segundos fuera de la app antes de pedir desbloqueo otra vez */
export const RELOCK_AFTER_MS = 30_000

function get(key: string) { try { return localStorage.getItem(key) } catch { return null } }
function set(key: string, v: string | null) {
  try { v === null ? localStorage.removeItem(key) : localStorage.setItem(key, v) } catch { /* sin almacenamiento */ }
}

export function getLockMode(): LockMode {
  const m = get(MODE_KEY)
  if (m === 'device' && !Capacitor.isNativePlatform()) return 'off'
  if (m === 'pin' && !get(PIN_KEY)) return 'off'
  return m === 'device' || m === 'pin' ? m : 'off'
}

export function clearLock() {
  set(MODE_KEY, null)
  set(PIN_KEY, null)
}

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function setPinLock(pin: string) {
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16))).map((b) => b.toString(16).padStart(2, '0')).join('')
  set(PIN_KEY, `${salt}:${await sha256(salt + pin)}`)
  set(MODE_KEY, 'pin')
}

export async function checkPin(pin: string) {
  const stored = get(PIN_KEY)
  if (!stored) return false
  const [salt, hash] = stored.split(':')
  return (await sha256(salt + pin)) === hash
}

export function setDeviceLock() {
  set(PIN_KEY, null)
  set(MODE_KEY, 'device')
}

/** ¿El celular tiene algún bloqueo (huella, cara, PIN o patrón) configurado? */
export async function deviceLockInfo(): Promise<{ available: boolean; biometry: boolean }> {
  if (!Capacitor.isNativePlatform()) return { available: false, biometry: false }
  try {
    const r = await BiometricAuth.checkBiometry()
    return { available: r.isAvailable || r.deviceIsSecure, biometry: r.isAvailable }
  } catch {
    return { available: false, biometry: false }
  }
}

/** Pide huella/cara y, si no hay o falla, deja usar el PIN o patrón del celular. */
export async function unlockWithDevice(): Promise<boolean> {
  try {
    await BiometricAuth.authenticate({
      reason: 'Desbloquea Mi Presupuesto',
      androidTitle: 'Mi Presupuesto',
      androidSubtitle: 'Usa tu huella, cara o el bloqueo del celular',
      allowDeviceCredential: true,
      cancelTitle: 'Cancelar',
    })
    return true
  } catch {
    return false
  }
}
