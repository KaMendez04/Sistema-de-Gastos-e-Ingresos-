import { useEffect, useState } from "react";
import { ChevronLeft, MailCheck } from "lucide-react";
import { supabase, isConfigured, RESET_PASSWORD_URL } from "../lib/supabase";
import { Field, Segmented } from "../components/ui";
import { Disclaimer, LegalSheet } from "../components/Legal";
import { CoinLogo } from "../components/CoinLogo";
import { PasswordChecklist, PasswordField } from "../components/PasswordField";
import { isStrongPassword } from "../lib/password";

type Msg = { type: "error" | "ok"; text: string } | null;

export default function Login() {
  const [view, setView] = useState<"auth" | "forgot">("auth");
  const [email, setEmail] = useState("");

  if (view === "forgot") {
    return <ForgotPassword initialEmail={email} onBack={(e) => { setEmail(e); setView("auth"); }} />;
  }
  return <AuthForm email={email} setEmail={setEmail} onForgot={() => setView("forgot")} />;
}

function Brand({ subtitle }: { subtitle: string }) {
  return (
    <div className="login-brand">
      <CoinLogo size={96} />
      <h1>Mi Presupuesto</h1>
      <p className="muted">{subtitle}</p>
    </div>
  );
}

// ---------- Entrar / Crear cuenta ----------
function AuthForm({ email, setEmail, onForgot }: { email: string; setEmail: (v: string) => void; onForgot: () => void }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      return setMsg({ type: "error", text: "Escribe un correo válido." });
    }
    if (mode === "up") {
      if (!isStrongPassword(password)) {
        return setMsg({ type: "error", text: "La contraseña todavía no cumple todos los requisitos." });
      }
      if (password !== confirmPassword) {
        return setMsg({ type: "error", text: "Las contraseñas no coinciden." });
      }
      if (!accepted) {
        return setMsg({ type: "error", text: "Acepta los términos y la política de privacidad para crear tu cuenta." });
      }
    }
    setBusy(true);
    setMsg(null);

    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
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

  const reset = () => {
    if (msg) setMsg(null);
  };

  return (
    <div className="login">
      <Brand subtitle="Tu dinero, en calma. Planea el mes, registra lo real y compara." />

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
        <PasswordField
          label="Contraseña"
          value={password}
          onChange={(v) => { setPassword(v); reset(); }}
          autoComplete={mode === "in" ? "current-password" : "new-password"}
          placeholder={mode === "in" ? "Tu contraseña" : "8 a 30 caracteres"}
          limit={mode === "up"}
        />
        {mode === "up" && (
          <>
            <PasswordField
              label="Confirmar contraseña"
              value={confirmPassword}
              onChange={(v) => { setConfirmPassword(v); reset(); }}
              placeholder="Repite la contraseña"
            />
            <PasswordChecklist value={password} confirm={confirmPassword} />
          </>
        )}
        {mode === "up" && (
          <label className="check">
            <input type="checkbox" checked={accepted} onChange={(e) => { setAccepted(e.target.checked); reset(); }} />
            <span>
              Acepto los{" "}
              <button type="button" className="inline-link" onClick={() => setLegalOpen(true)}>
                términos y la política de privacidad
              </button>
              . Mis datos son privados y no se comparten.
            </span>
          </label>
        )}
        {mode === "in" && (
          <button type="button" className="link-btn" disabled={busy} onClick={onForgot}>
            Olvidé mi contraseña
          </button>
        )}
        {msg && <p className={msg.type === "error" ? "error" : "ok"}>{msg.text}</p>}
        <button className="btn primary" disabled={busy}>
          {busy ? "Un momento…" : mode === "in" ? "Entrar" : "Crear cuenta"}
        </button>
      </form>

      <Disclaimer />
      <button type="button" className="link-btn" onClick={() => setLegalOpen(true)}>
        Términos y privacidad
      </button>
      <LegalSheet open={legalOpen} onClose={() => setLegalOpen(false)} />
    </div>
  );
}

// ---------- Olvidé mi contraseña ----------
const RESEND_WAIT = 60;

function ForgotPassword({ initialEmail, onBack }: { initialEmail: string; onBack: (email: string) => void }) {
  const [email, setEmail] = useState(initialEmail);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return setMsg({ type: "error", text: "Escribe un correo válido." });
    }
    setBusy(true);
    setMsg(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo: RESET_PASSWORD_URL });
      if (error) {
        console.error("Reset error:", error);
        return setMsg({ type: "error", text: traducir(error.status ?? 0, error.message, "email") });
      }
      setSentTo(cleanEmail);
      setWait(RESEND_WAIT);
    } catch {
      setMsg({ type: "error", text: "No se pudo conectar con el servidor. Revisa tu conexión a internet." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <button type="button" className="back-link" onClick={() => onBack(email.trim())}>
        <ChevronLeft size={18} /> Volver a iniciar sesión
      </button>

      <Brand subtitle="Te ayudamos a recuperar tu cuenta." />

      {sentTo ? (
        <div className="card form center">
          <span className="soft-icon big"><MailCheck size={26} /></span>
          <h2 className="card-title">Revisa tu correo</h2>
          <p className="small">
            Si <b>{sentTo}</b> tiene una cuenta, te enviamos un enlace para crear una contraseña nueva.
            Si no lo ves, revisa la carpeta de spam.
          </p>
          {msg && <p className={msg.type === "error" ? "error" : "ok"}>{msg.text}</p>}
          <button type="button" className="btn soft" disabled={busy || wait > 0} onClick={() => send()}>
            {wait > 0 ? `Reenviar en ${wait} s` : busy ? "Enviando…" : "Reenviar correo"}
          </button>
          <button type="button" className="btn primary" onClick={() => onBack(sentTo)}>Volver a iniciar sesión</button>
        </div>
      ) : (
        <form className="card form" onSubmit={send}>
          <h2 className="card-title">¿Olvidaste tu contraseña?</h2>
          <p className="muted small">Escribe el correo de tu cuenta y te enviaremos un enlace para restablecerla.</p>
          <Field label="Correo">
            <input type="email" required autoFocus value={email} placeholder="tu@correo.com" autoComplete="email"
              onChange={(e) => { setEmail(e.target.value); setMsg(null); }} />
          </Field>
          {msg && <p className={msg.type === "error" ? "error" : "ok"}>{msg.text}</p>}
          <button className="btn primary" disabled={busy}>{busy ? "Enviando…" : "Enviar enlace"}</button>
        </form>
      )}
    </div>
  );
}

export function traducir(status: number, m: string, ctx: "signin" | "signup" | "email" | "update" = "email") {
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
  if (/should be different/i.test(m) || /same_password/i.test(m))
    return "La contraseña nueva debe ser diferente a la anterior.";
  if (/password should/i.test(m) || /weak_password/i.test(m))
    return "La contraseña no cumple los requisitos de seguridad.";
  if (/expired|invalid.*(token|otp)|otp_expired/i.test(m))
    return "El enlace ya venció o ya se usó. Pide uno nuevo desde \"Olvidé mi contraseña\".";
  if (/reauthentication/i.test(m))
    return "Por seguridad, cierra sesión, vuelve a entrar e intenta de nuevo.";
  if (/signups not allowed/i.test(m) || /email signups are disabled/i.test(m))
    return "El registro de nuevas cuentas está deshabilitado en Supabase.";
  if (/database error saving new user/i.test(m))
    return "Error en la base de datos al crear el perfil del usuario. Revisa el trigger handle_new_user en Supabase.";
  if (/failed to fetch/i.test(m) || /network/i.test(m))
    return "Error de red al conectar con Supabase. Revisa tu conexión.";
  return m;
}
