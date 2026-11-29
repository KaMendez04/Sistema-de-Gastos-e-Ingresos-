import { useState } from "react";
import { supabase, isConfigured } from "../lib/supabase";
import { Field } from "../components/ui";

const EMAIL_REDIRECT_URL = "https://sistema-de-gastos-e-ingresos.vercel.app/";

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<{ type: "error" | "ok"; text: string } | null>(
    null,
  );
  const [resend, setResend] = useState(false); // correo sin confirmar: ofrece reenviar
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setResend(false);
    const { error } =
      mode === "in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
            email,
            password,
            options: {
              emailRedirectTo: EMAIL_REDIRECT_URL,
              data: { display_name: name.trim() || undefined },
            },
          });
    setBusy(false);
    if (error) {
      const t = traducir(error.status ?? 0, error.message);
      // Si el correo quedó sin confirmar, permite reenviar el enlace con el correo corregido
      if (
        /email not confirmed/i.test(error.message) ||
        /not confirmed/i.test(t)
      )
        setResend(true);
      return setMsg({ type: "error", text: t });
    }
    setMsg({
      type: "ok",
      text: "Cuenta creada. Si te pide confirmar el correo, revisa tu bandeja y luego inicia sesión. ¿Te equivocaste de correo? Edítalo aquí y crea la cuenta de nuevo.",
    });
  }

  // Al corregir cualquier dato, se limpia el mensaje para reintentar sin fricción
  const reset = () => {
    if (msg) {
      setMsg(null);
      setResend(false);
    }
  };

  async function resendConfirmation() {
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: EMAIL_REDIRECT_URL },
    });
    setBusy(false);
    if (error)
      return setMsg({
        type: "error",
        text: traducir(error.status ?? 0, error.message),
      });
    setMsg({
      type: "ok",
      text: `Reenviamos el correo de confirmación a ${email}. Revisa tu bandeja (o spam) y luego inicia sesión.`,
    });
  }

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
            autoComplete="email"
          />
        </Field>
        <Field label="Contraseña">
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              reset();
            }}
            autoComplete={mode === "in" ? "current-password" : "new-password"}
          />
        </Field>
        {msg && (
          <p className={msg.type === "error" ? "error" : "ok"}>{msg.text}</p>
        )}
        {resend && (
          <button
            type="button"
            className="btn soft"
            disabled={busy}
            onClick={resendConfirmation}
          >
            Reenviar correo de confirmación
          </button>
        )}
        <button className="btn primary" disabled={busy}>
          {busy ? "Un momento…" : mode === "in" ? "Entrar" : "Crear cuenta"}
        </button>
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            setMode(mode === "in" ? "up" : "in");
            reset();
          }}
        >
          {mode === "in" ? "¿Primera vez? Crea tu cuenta" : "Ya tengo cuenta"}
        </button>
      </form>
    </div>
  );
}

function traducir(status: number, m: string) {
  // Límite de tasa de Supabase (429): demasiados intentos seguidos de signup o reenvío
  if (
    status === 429 ||
    /too many requests/i.test(m) ||
    /over_email_send_rate_limit/i.test(m) ||
    /over_request_rate_limit/i.test(m)
  )
    return "Demasiados intentos seguidos. Espera 1–2 minutos y vuelve a intentar (es una protección de Supabase contra abuso).";
  if (/invalid login/i.test(m)) return "Correo o contraseña incorrectos.";
  if (/already registered/i.test(m))
    return 'Ese correo ya tiene cuenta. Si no llegó la confirmación, prueba con "Reenviar" o usa otro correo para crear la cuenta.';
  if (/email not confirmed/i.test(m))
    return "Confirma tu correo antes de entrar.";
  return m;
}
