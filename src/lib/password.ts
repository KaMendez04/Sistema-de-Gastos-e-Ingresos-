/** Reglas de contraseña segura. Se usan al crear cuenta, restablecer y cambiar la contraseña. */
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 30

export const PASSWORD_RULES: { id: string; label: string; test: (p: string) => boolean }[] = [
  { id: 'len', label: `Entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres`, test: (p) => p.length >= PASSWORD_MIN && p.length <= PASSWORD_MAX },
  { id: 'upper', label: 'Al menos una mayúscula', test: (p) => /[A-ZÁÉÍÓÚÑ]/.test(p) },
  { id: 'lower', label: 'Al menos una minúscula', test: (p) => /[a-záéíóúñ]/.test(p) },
  { id: 'digit', label: 'Al menos un número', test: (p) => /\d/.test(p) },
  { id: 'special', label: 'Al menos un carácter especial (!@#$%…)', test: (p) => /[^A-Za-z0-9ÁÉÍÓÚÑáéíóúñ\s]/.test(p) },
  { id: 'space', label: 'Sin espacios', test: (p) => p.length > 0 && !/\s/.test(p) },
]

export const isStrongPassword = (p: string) => PASSWORD_RULES.every((r) => r.test(p))
