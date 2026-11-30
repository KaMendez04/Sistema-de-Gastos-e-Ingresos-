import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && key)

// Si faltan las variables, se crea un cliente "vacío" para que la app
// muestre un aviso en lugar de romperse.
export const supabase = createClient(url ?? 'http://localhost', key ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
})

/**
 * Página web pública de la app (la versión en Vercel). El enlace del correo de
 * "Olvidé mi contraseña" abre aquí la pantalla para crear la contraseña nueva.
 * Se puede cambiar con VITE_SITE_URL en el .env.
 */
export const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) ?? 'https://sistema-de-gastos-e-ingresos.vercel.app').replace(/\/+$/, '')
export const RESET_PASSWORD_URL = `${SITE_URL}/#/restablecer`
