import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { supabase, isConfigured } from "../lib/supabase";
import { Field, Segmented } from "../components/ui";

const EMAIL_REDIRECT_URL = "https://sistema-de-gastos-e-ingresos.vercel.app/";

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<{ type: "error" | "ok"; text: string } | null>(null);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      return setMsg({ type: "error", text: "Escribe un correo válido." });
    }
    if (mode === "up" && password !== confirmPassword) {
      return setMsg({ type: "error", text: "Las contraseñas no coinciden." });
    }
    setBusy(true);
    setMsg(null);

    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          console.error("SignIn error:", error);
          return setMsg({ type: "error", text: traducir(error.status ?? 0, error.message, "signin") });
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { display_name: name.trim() || undefined } },
        });
        if (error && !/already registered/i.test(error.message)) {
          console.error("SignUp error:", error);
          return setMsg({ type: "error", text: traducir(error.status ?? 0, error.message, "signup") });
        }
        // Con la confirmación de correo desactivada, Supabase ya trae la sesión
        // y la app entra sola. Si no la trae (o el correo ya existía), se pasa
        // directo a "Entrar" con los datos escritos.
        if (data?.session) return;
        setMode("in");
        setConfirmPassword("");
        setEmail(cleanEmail);
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (signInError && !/email not confirmed/i.test(signInError.message)) {
          setMsg({ type: "error", text: traducir(signInError.status ?? 0, signInError.message, "signin") });
        }
      }
    } catch (err) {
      console.error("Auth exception:", err);
      setMsg({
        type: "error",
        text: "No se pudo conectar con el servidor. Revisa tu conexión a internet e intenta de nuevo.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function forgotPassword() {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      return setMsg({ type: "error", text: "Escribe tu correo primero y luego toca \"Olvidé mi contraseña\"." });
    }
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: EMAIL_REDIRECT_URL,
    });
    setBusy(false);
    if (error) {
      console.error("Reset error:", error);
      return setMsg({ type: "error", text: traducir(error.status ?? 0, error.message, "email") });
    }
    setMsg({
      type: "ok",
      text: `Te enviamos un enlace para restablecer tu contraseña a ${cleanEmail}. Revisa tu bandeja (o spam).`,
    });
  }

  const reset = () => {
    if (msg) setMsg(null);
  };

  return (
    <div className="login">
      <div className="login-brand">
        <img src="/logo.png" alt="Mi Presupuesto" className="brand-logo" />
        <h1>Mi Presupuesto</h1>
        <p className="muted">
          Tu dinero, en calma. Planea el mes, registra lo real y compara.
        </p>
      </div>

      {!isConfigured && (
        <p className="error">
          Falta configurar Supabase. Copia <code>.env.example</code> a{" "}
          <code>.env</code> y agrega tu URL y llave pública.
        </p>
      )}

      <form className="card form" onSubmit={submit}>
        <Segmented<"in" | "up">
          value={mode}
          onChange={(v) => {
            setMode(v);
            reset();
          }}
          options={[
            { value: "in", label: "Entrar" },
            { value: "up", label: "Crear cuenta" },
          ]}
        />

        {mode === "up" && (
          <Field label="¿Cómo te llamamos?">
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                reset();
              }}
              placeholder="Tu nombre"
            />
          </Field>
        )}
        <Field label="Correo">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              reset();
            }}
            placeholder="tu@correo.com"
            autoComplete="email"
          />
        </Field>
        <Field label="Contraseña">
          <div className="password-wrap">
            <input
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                reset();
              }}
              placeholder="Mínimo 6 caracteres"
              autoComplete={mode === "in" ? "current-password" : "new-password"}
            />
            <button
              type="button"
              className="eye-btn"
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </Field>
        {mode === "up" && (
          <Field label="Confirmar contraseña">
            <div className="password-wrap">
              <input
                type={showConfirm ? "text" : "password"}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  reset();
                }}
                placeholder="Repite la contraseña"
                autoComplete="new-password"
              />
              <button
                type="button"
                className="eye-btn"
                aria-label={showConfirm ? "Ocultar contraseña" : "Mostrar contraseña"}
                onClick={() => setShowConfirm((v) => !v)}
              >
                {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </Field>
        )}
        {mode === "in" && (
          <button type="button" className="link-btn" disabled={busy} onClick={forgotPassword}>
            Olvidé mi contraseña
          </button>
        )}
        {msg && (
          <p className={msg.type === "error" ? "error" : "ok"}>{msg.text}</p>
        )}
        <button className="btn primary" disabled={busy}>
          {busy ? "Un momento…" : mode === "in" ? "Entrar" : "Crear cuenta"}
        </button>
      </form>
    </div>
  );
}

function traducir(status: number, m: string, ctx: "signin" | "signup" | "email" = "email") {
  if (
    /over_email_send_rate_limit/i.test(m) ||
    (status === 429 && ctx === "email")
  ) {
    return "Se alcanzó el límite temporal de correos de Supabase (2 por hora en el plan gratuito). Espera unos minutos e intenta de nuevo.";
  }
  if (
    status === 429 ||
    /too many requests/i.test(m) ||
    /over_request_rate_limit/i.test(m)
  ) {
    if (ctx === "signin") {
      return "Demasiados intentos en poco tiempo. Espera unos minutos e intenta de nuevo.";
    }
    return "Demasiadas solicitudes en poco tiempo. Espera unos minutos e intenta de nuevo.";
  }
  if (/invalid login/i.test(m)) return "Correo o contraseña incorrectos.";
  if (/already registered/i.test(m))
    return "Ese correo ya tiene cuenta. Inicia sesión.";
  if (/email not confirmed/i.test(m))
    return "Confirma tu correo antes de entrar.";
  if (/unable to validate email/i.test(m) || /invalid format/i.test(m))
    return "El formato del correo no es válido. Revisa que no tenga espacios.";
  if (/password should be/i.test(m) || /weak_password/i.test(m))
    return "La contraseña debe tener al menos 6 caracteres.";
  if (/signups not allowed/i.test(m) || /email signups are disabled/i.test(m))
    return "El registro de nuevas cuentas está deshabilitado en Supabase.";
  if (/database error saving new user/i.test(m))
    return "Error en la base de datos al crear el perfil del usuario. Revisa el trigger handle_new_user en Supabase.";
  if (/failed to fetch/i.test(m) || /network/i.test(m))
    return "Error de red al conectar con Supabase. Revisa tu conexión.";
  return m;
}
