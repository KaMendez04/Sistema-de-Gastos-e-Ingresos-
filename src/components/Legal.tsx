import { Sheet } from './ui'

export const LEGAL_UPDATED = '30 de noviembre de 2026'

/** Aviso corto que se muestra en el inicio de sesión y en Ajustes. */
export function Disclaimer() {
  return (
    <p className="muted tiny center disclaimer">
      Mi Presupuesto es una herramienta para organizarte. No es asesoría financiera, contable ni legal.
    </p>
  )
}

export function LegalSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Términos y privacidad">
      <div className="legal">
        <p className="muted tiny">Última actualización: {LEGAL_UPDATED}</p>

        <h3>1. Para qué sirve</h3>
        <p>
          Mi Presupuesto te ayuda a planear tu mes, registrar lo que realmente gastas e ingresas y comparar ambos.
          Es una herramienta de <b>organización personal</b>.
        </p>

        <h3>2. No es asesoría financiera</h3>
        <p>
          La app no da recomendaciones de inversión, crédito, impuestos ni ningún otro consejo financiero, contable o legal.
          Los cálculos dependen de los datos que tú escribes; revisa siempre tus números y, si necesitas asesoría,
          consulta con una persona profesional. Tú decides qué hacer con tu dinero.
        </p>

        <h3>3. Qué datos se guardan</h3>
        <ul>
          <li>Tu correo y contraseña (la contraseña se guarda cifrada; nadie puede leerla).</li>
          <li>El nombre que elijas, tu moneda y tus preferencias de colores.</li>
          <li>Lo que registras: categorías, rubros, montos planeados, movimientos y compras.</li>
        </ul>
        <p>No se piden datos de tarjetas ni de cuentas bancarias, y la app no se conecta con tu banco.</p>

        <h3>4. Tus datos son privados</h3>
        <ul>
          <li>Se guardan en una base de datos (Supabase) con reglas que hacen que <b>solo tu cuenta</b> pueda verlos o cambiarlos.</li>
          <li><b>No se venden, no se comparten y no se usan para publicidad.</b></li>
          <li>La app no tiene anuncios ni herramientas de rastreo.</li>
        </ul>

        <h3>5. Huella, rostro, PIN y patrón</h3>
        <p>
          Si activas el bloqueo, tu huella o tu cara las revisa tu propio celular. La app solo recibe un “sí” o un “no”;
          nunca ve ni guarda tus datos biométricos. Si usas un PIN o un patrón de la app, se guarda cifrado y solo en ese celular.
        </p>

        <h3>6. Notificaciones</h3>
        <p>
          Los recordatorios son opcionales y los programa tu propio celular. No se usan servicios externos de notificaciones
          ni se envía información a ningún servidor para mostrarlos. Puedes apagarlos en Ajustes cuando quieras.
        </p>

        <h3>7. Tú tienes el control</h3>
        <ul>
          <li><b>Descargar</b>: en Ajustes puedes bajar todos tus datos en Excel o CSV cuando quieras.</li>
          <li><b>Corregir</b>: puedes editar o borrar cualquier dato desde la app.</li>
          <li><b>Eliminar</b>: en Ajustes puedes borrar tu cuenta. Se eliminan tu cuenta y todos tus datos de forma permanente.</li>
        </ul>

        <h3>8. Uso de la app</h3>
        <p>
          Eres responsable de cuidar tu contraseña y el acceso a tu celular. La app se ofrece “tal cual”, sin garantía de que
          esté siempre disponible o libre de errores; por eso te recomendamos descargar tus datos de vez en cuando.
          Estos términos pueden actualizarse; la fecha de arriba indica la última versión.
        </p>
      </div>
    </Sheet>
  )
}
