# Mi Presupuesto

Una app móvil, sencilla y bonita, para organizar el dinero del mes con el método de **sobres**:
planeas lo que vas a recibir y gastar, registras lo que realmente pasó, y la app te dice
—rubro por rubro— si vas mejor o peor de lo proyectado.

Hecha con **React + TypeScript + Vite**, empaquetada como app nativa con **Capacitor**,
y con **Supabase** como base de datos. Cada persona tiene su propia cuenta y solo ve sus datos.

---

## ¿Para qué sirve?

La idea nace de una hoja de cálculo de presupuesto mensual y la convierte en una app que
cualquiera puede usar para organizarse igual:

```
  Ingresos (+ impuesto cobrado en factura, si aplica)
− Gastos comprometidos   (obligaciones, impuestos, metas y compras)
= Dinero libre
− Sobres                 (ahorro principal, fondo de emergencias, gastos personales)
= Colchón libre          (lo que queda sin asignar)
```

Si el colchón es positivo, todo tu dinero tiene un destino y te sobra margen.
Si es negativo, estás asignando más de lo que entra y la app te avisa.

### Lo que puedes hacer

| Pantalla | Para qué |
|---|---|
| **Inicio** | Resumen del mes: colchón libre, ingresos, gastos, sobres y cómo va cada categoría. |
| **Plan** | Lo *proyectado*: el monto de cada rubro por mes. Puedes copiar un mes al siguiente o repetirlo el resto del año. |
| **Real** | Lo *real*: cada ingreso o gasto que registras, con filtro por categoría. |
| **Compras** | Lo que tenías planeado comprar. Al marcarlo como comprado escribes cuánto pagaste y la app compara: *"Ahorraste ₡X"* o *"Te pasaste ₡X"*. |
| **Reportes** | Mes: proyectado vs real por categoría, a dónde va tu ingreso y comparación rubro por rubro. Año: entradas vs salidas mes a mes y resumen anual por sobre. |
| **Ajustes** | Tema, monedas, tipo de cambio, % de impuesto y tus categorías (nombre, color, ícono, regla). |

### Comparación proyectado vs real

Cada categoría sabe cómo leer la diferencia:

- **"Menos es mejor"** (gastos, compras, gastos personales): gastar menos de lo planeado es positivo.
- **"Más es mejor"** (ingresos, ahorro, emergencias): llegar o pasarse de la meta es positivo.

Verde = mejor de lo proyectado · Rosa = peor.

### Otras funciones

- **Dos monedas**: por ejemplo, salario en dólares y gastos en moneda local. Cada mes tiene su
  propio tipo de cambio y todo se reporta en la moneda principal.
- **Sobrante que pasa al mes siguiente**: lo que queda en el colchón real de un mes (no se gastó ni se apartó en sobres) se suma automáticamente al mes siguiente, y sigue pasando mientras no se use. Si un mes cierra en negativo, el siguiente empieza en cero.
- **Suscripciones** (Compras → Suscripciones): Netflix, gimnasio, iCloud… semanales, mensuales o anuales, incluso pruebas gratis. Se suman solas al Plan, avisan antes de cada cobro, muestran el total al mes y al año, y al registrar el pago comparan contra el precio guardado. En Inicio aparecen los próximos cobros.
- **Editar compras planeadas**: toca una compra para cambiar nombre, monto o mes, o para eliminarla.
- **Ingresos por horas**: un rubro puede calcularse como *horas × tarifa*.
- **Impuesto en factura** (tipo IVA): marca un ingreso como gravable y define el % por mes;
  la app suma el impuesto cobrado y, si quieres, lo agrega automáticamente al rubro donde lo pagas.
- **Temas**: Claro, Oscuro, Natural (neutros cálidos), Rústico (beige, azul empolvado y pizarra) y Personalizado (eliges fondo, tarjetas, texto y acento).
- **Guía paso a paso**: la primera vez se muestra un recorrido, y cada pantalla tiene un botón **?** para verlo de nuevo (hecho con [driver.js](https://driverjs.com), licencia MIT).
- **Primer ingreso**: después de iniciar sesión se elige el estilo de colores y cómo entrar a la app en ese celular.
- **Bloqueo**: sin contraseña, PIN o patrón propios de la app, o huella/rostro del celular (con respaldo del PIN o patrón del teléfono). Se configura por dispositivo y nunca sale del teléfono.
- **Recordatorios** (opcionales): anotar los movimientos cada día a la hora que elijas, inicio y cierre de mes, y el día 1 las compras planeadas de ese mes. Son notificaciones locales: las programa el celular, sin servidores.
- **Tus datos**: descarga todo en Excel (una hoja por tabla) o CSV, y elimina tu cuenta con todos sus datos desde Ajustes.
- **Términos y privacidad** dentro de la app, con el aviso de que es una herramienta de organización y **no** asesoría financiera.

---

## Puesta en marcha

### 1. Requisitos

- Node.js 20 o superior
- Una cuenta gratuita en [Supabase](https://supabase.com)
- Para Android: [Android Studio](https://developer.android.com/studio)

### 2. Base de datos

1. Crea un proyecto en Supabase.
2. Abre **SQL Editor** y ejecuta, en orden, [`0001_init.sql`](supabase/migrations/0001_init.sql) y [`0002_grants.sql`](supabase/migrations/0002_grants.sql) [`0003_delete_account.sql`](supabase/migrations/0003_delete_account.sql) (permite que cada persona borre su propia cuenta desde la app) y [`0004_subscriptions.sql`](supabase/migrations/0004_subscriptions.sql) (suscripciones).
   Esto crea las tablas, la seguridad por usuario (RLS) y las categorías iniciales que recibe cada cuenta nueva.
3. En **Authentication → Providers** deja activo *Email*. Si no quieres confirmar correos al registrarte,
   desactiva *Confirm email*.

### 2.1 Correo para restablecer la contraseña

1. En **Authentication → URL Configuration**, pon tu dirección web en **Site URL** y agrega
   `https://TU-APP/#/restablecer` en **Redirect URLs**.
2. En **Authentication → Emails → Templates → Reset Password**, pega el contenido de
   [`supabase/templates/reset_password.html`](supabase/templates/reset_password.html)
   (asunto sugerido: *Restablece tu contraseña · Mi Presupuesto*).
3. Opcional: en **Authentication → Sign In / Providers → Email**, sube la longitud mínima de contraseña a 8.

Las contraseñas nuevas deben tener de 8 a 30 caracteres, una mayúscula, una minúscula, un número y un carácter especial.
También se puede cambiar la contraseña desde **Ajustes → Seguridad**.

### 3. Variables de entorno

```bash
cp .env.example .env
```

Completa `.env` con la URL y la llave **pública** (anon / publishable) de tu proyecto
(*Project Settings → API*). Nunca uses la llave `service_role` en la app.

### 4. Correr en el navegador

```bash
npm install
npm run dev
```

### 5. Correr en Android

```bash
npm run android      # compila, sincroniza y abre Android Studio
```

Desde Android Studio dale ▶ para instalarla en tu teléfono o emulador.
Para iOS: `npx cap add ios` (requiere macOS con Xcode).

---

## Cómo empezar a usarla

1. Crea tu cuenta. Ya vienes con 6 categorías: *Ingresos, Obligaciones e impuestos, Metas y compras,
   Ahorro principal, Fondo de emergencias y Gastos personales*. Puedes cambiarlas en **Ajustes**.
2. En **Ajustes → Tu perfil** define tu moneda principal, la alterna y el tipo de cambio por defecto.
3. En **Plan**, agrega tus rubros (salario, seguro, internet, una compra que quieras hacer…)
   y escribe cuánto proyectas para el mes. Usa *"Repetir en el resto del año"* para lo que es fijo.
4. Durante el mes, registra en **Real** (botón **+**) lo que entra y sale.
5. Revisa **Reportes** para ver cómo vas.

---

## Estructura del proyecto

```
src/
  lib/
    budget.ts      ← motor de cálculo (proyectado, real, diferencias, colchón)
    themes.ts      ← temas y paletas de color (edita aquí las paletas 1 y 2)
    api.ts         ← lecturas y escrituras a Supabase
    format.ts      ← formato de dinero, fechas y meses
  state/           ← sesión, datos del año y tema
  components/      ← piezas de interfaz y formularios
  pages/           ← Inicio, Plan, Real, Compras, Reportes, Ajustes, Login
supabase/migrations/0001_init.sql   ← esquema de la base de datos
android/                            ← proyecto nativo generado por Capacitor
```

### Modelo de datos

| Tabla | Qué guarda |
|---|---|
| `profiles` | Preferencias: monedas, tipo de cambio e impuesto por defecto, tema. |
| `categories` | Los sobres: tipo (ingreso / gasto / sobre), color, ícono y regla. |
| `budget_items` | Rubros dentro de cada categoría (monto fijo o por horas, gravable, etc.). |
| `budget_months` | Tipo de cambio y % de impuesto de cada mes. |
| `projections` | Lo **proyectado** por rubro y mes. |
| `transactions` | Lo **real**: cada movimiento registrado. |

Todas las tablas tienen *Row Level Security*: cada usuaria/o solo puede leer y escribir sus propias filas.

---

## Privacidad

Este repositorio **no contiene datos personales**: no hay montos, nombres ni información
financiera de nadie en el código. Todo lo que registras vive solo en tu proyecto de Supabase,
protegido por tu cuenta. El archivo `.gitignore` excluye `.env` y hojas de cálculo (`.xlsx`, `.csv`)
para que no se suban por accidente.

Dentro de la app, cada cuenta solo puede ver y cambiar sus propios datos (Row Level Security).
No hay anuncios ni rastreo, y los datos no se venden ni se comparten. El texto completo está en
**Ajustes → Términos y privacidad**.

> Mi Presupuesto es una herramienta de organización personal. No es asesoría financiera, contable ni legal.
