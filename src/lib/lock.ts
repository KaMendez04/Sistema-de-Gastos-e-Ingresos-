import { Capacitor } from '@capacitor/core'
import { AndroidBiometryStrength, BiometricAuth } from '@aparajita/capacitor-biometric-auth'

/**
 * Bloqueo de la app. Se guarda solo en este celular (no en la nube):
 *  - 'off':     sin contraseña
 *  - 'pin':     un PIN propio de la app (4 a 6 números)
 *  - 'pattern': un patrón propio de la app (unir puntos)
 *  - 'device':  huella o rostro del celular (y, si falla, el PIN o patrón del teléfono)
 * El PIN y el patrón nunca se guardan tal cual: solo un hash SHA-256 con sal.
 */
export type LockMode = 'off' | 'device' | 'pin' | 'pattern'

const MODE_KEY = 'mp.lock.mode'
const SECRET_KEY = 'mp.lock.pin' // guarda el hash del PIN o del patrón
/** Tiempo fuera de la app antes de pedir desbloqueo otra vez */
export const RELOCK_AFTER_MS = 30_000

function get(key: string) { try { return localStorage.getItem(key) } catch { return null } }
function set(key: string, v: string | null) {
  try { v === null ? localStorage.removeItem(key) : localStorage.setItem(key, v) } catch { /* sin almacenamiento */ }
}

export function getLockMode(): LockMode {
  const m = get(MODE_KEY)
  if (m === 'device') return Capacitor.isNativePlatform() ? 'device' : 'off'
  if ((m === 'pin' || m === 'pattern') && get(SECRET_KEY)) return m
  return 'off'
}

export function setLockOff() {
  set(MODE_KEY, 'off')
  set(SECRET_KEY, null)
}

/** Borra todo rastro del bloqueo (al eliminar la cuenta o al olvidar el PIN). */
export function clearLock() {
  set(MODE_KEY, null)
  set(SECRET_KEY, null)
}

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function saveSecret(mode: 'pin' | 'pattern', secret: string) {
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16))).map((b) => b.toString(16).padStart(2, '0')).join('')
  set(SECRET_KEY, `${salt}:${await sha256(mode + salt + secret)}`)
  set(MODE_KEY, mode)
}

async function checkSecret(mode: 'pin' | 'pattern', secret: string) {
  const stored = get(SECRET_KEY)
  if (!stored) return false
  const [salt, hash] = stored.split(':')
  const h = await sha256(mode + salt + secret)
  // Compatibilidad con PIN guardados antes (sin el prefijo del modo)
  return h === hash || (mode === 'pin' && (await sha256(salt + secret)) === hash)
}

export const setPinLock = (pin: string) => saveSecret('pin', pin)
export const checkPin = (pin: string) => checkSecret('pin', pin)
export const setPatternLock = (pattern: number[]) => saveSecret('pattern', pattern.join('-'))
export const checkPattern = (pattern: number[]) => checkSecret('pattern', pattern.join('-'))

export function setDeviceLock() {
  set(SECRET_KEY, null)
  set(MODE_KEY, 'device')
}

/** ¿Qué ofrece este celular? (huella/rostro disponibles y si tiene bloqueo de pantalla) */
export async function deviceLockInfo(): Promise<{ available: boolean; biometry: boolean }> {
  if (!Capacitor.isNativePlatform()) return { available: false, biometry: false }
  try {
    const r = await BiometricAuth.checkBiometry()
    return { available: r.isAvailable || r.deviceIsSecure, biometry: r.isAvailable }
  } catch {
    return { available: false, biometry: false }
  }
}

/**
 * Abre la ventana del sistema para usar huella o rostro (cualquier biometría que
 * Android permita a las apps) y, si falla, el PIN o patrón del celular.
 * Solo se llama cuando la persona toca el botón.
 */
let inFlight: Promise<boolean> | null = null
export function unlockWithDevice(): Promise<boolean> {
  if (inFlight) return inFlight
  inFlight = BiometricAuth.authenticate({
    reason: 'Desbloquea Mi Presupuesto',
    androidTitle: 'Mi Presupuesto',
    androidSubtitle: 'Usa tu huella, rostro o el bloqueo del celular',
    androidBiometryStrength: AndroidBiometryStrength.weak,
    androidConfirmationRequired: false,
    allowDeviceCredential: true,
    cancelTitle: 'Cancelar',
  })
    .then(() => true)
    .catch(() => false)
    .finally(() => { inFlight = null })
  return inFlight
}
