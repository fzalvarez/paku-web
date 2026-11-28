"use client";

import { useState, useMemo, useEffect } from "react";
import { Eye, EyeOff, Loader2, Check, X } from "lucide-react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useAuthContext } from "@/contexts/AuthContext";
import { ApiCallError } from "@/lib/api/client";
import { esDniValido, limpiarEntradaDni, normalizarDni } from "@/lib/dni";
import { DniOnboardingStep, debeMostrarPasoDni } from "@/components/common/DniOnboardingStep";
import type { RegisterRequest, UserProfile } from "@/types/auth";

// ── Tipos internos ────────────────────────────────────────────────────────────
type AuthTab = "login" | "register";

interface AuthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Tab inicial al abrir el dialog */
  defaultTab?: AuthTab;
}

// ── Sub-componente: Tab selector ──────────────────────────────────────────────
function TabSelector({
  active,
  onChange,
}: {
  active: AuthTab;
  onChange: (tab: AuthTab) => void;
}) {
  return (
    <div className="flex rounded-xl bg-muted p-1">
      {(["login", "register"] as AuthTab[]).map((tab) => (
        <button
          key={tab}
          onClick={() => onChange(tab)}
          className={cn(
            "flex-1 rounded-lg py-2 text-sm font-semibold transition-all",
            active === tab
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {tab === "login" ? "Iniciar sesión" : "Registrarse"}
        </button>
      ))}
    </div>
  );
}

// ── Sub-componente: Separador ─────────────────────────────────────────────────
function Divider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-px flex-1 bg-border" />
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}

// ── Reglas de contraseña (deben coincidir con backend RegisterIn) ─────────────
const PASSWORD_RULES = [
  { id: "length",    label: "Mínimo 8 caracteres",     test: (v: string) => v.length >= 8 },
  { id: "uppercase", label: "Al menos una mayúscula",   test: (v: string) => /[A-Z]/.test(v) },
  { id: "digit",     label: "Al menos un número",       test: (v: string) => /\d/.test(v) },
] as const;

// ── Sub-componente: Campo de contraseña ───────────────────────────────────────
function PasswordInput({
  value,
  onChange,
  placeholder = "Contraseña",
  showRules = false,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  showRules?: boolean;
}) {
  const [show, setShow] = useState(false);
  const ruleResults = useMemo(
    () => PASSWORD_RULES.map((r) => ({ ...r, passed: r.test(value) })),
    [value]
  );

  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative">
        <Input
          type={show ? "text" : "password"}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="pr-10"
          required
        />
        <button
          type="button"
          onClick={() => setShow((p) => !p)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          tabIndex={-1}
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {showRules && value.length > 0 && (
        <ul className="flex flex-col gap-0.5 pl-0.5">
          {ruleResults.map((r) => (
            <li key={r.id} className={cn("flex items-center gap-1.5 text-xs", r.passed ? "text-green-600" : "text-muted-foreground")}>
              {r.passed
                ? <Check className="size-3 shrink-0" />
                : <X className="size-3 shrink-0" />}
              {r.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Formulario: Login ─────────────────────────────────────────────────────────
function LoginForm({ onSuccess, onClose }: { onSuccess: (user: UserProfile | null) => void; onClose: () => void }) {
  const { login } = useAuthContext();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const usuario = await login({ email, password });
      onSuccess(usuario);
    } catch (err) {
      console.error(err);
      setError("Credenciales incorrectas. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Input
        type="email"
        placeholder="Correo electrónico"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        autoComplete="email"
      />
      <PasswordInput value={password} onChange={setPassword} />

      {/* Link recuperación */}
      <div className="text-right">
        <Link
          href="/forgot-password"
          className="text-xs font-semibold text-primary hover:underline"
          onClick={onClose}
        >
          ¿Olvidaste tu contraseña?
        </Link>
      </div>

      {error && (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={loading}>
        {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
        Iniciar sesión
      </Button>
    </form>
  );
}

// ── Formulario: Registro ──────────────────────────────────────────────────────
const INITIAL_REGISTER: RegisterRequest = {
  email: "",
  password: "",
  phone: "",
  first_name: "",
  last_name: "",
  sex: "male",
  birth_date: "",
  dni: "",
};

function RegisterForm({ onSuccess }: { onSuccess: (user: UserProfile | null) => void }) {
  const { register } = useAuthContext();
  const [form, setForm] = useState<RegisterRequest>(INITIAL_REGISTER);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const passwordValid = useMemo(
    () => PASSWORD_RULES.every((r) => r.test(form.password)),
    [form.password]
  );

  const set = (key: keyof RegisterRequest) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value }));

  function parseServerError(err: unknown): string {
    // DNI repetido o inválido: el mensaje ya viene en español (lib/api/errors.ts)
    if (err instanceof ApiCallError && (err.code.startsWith("DNI_") || err.code === "VALIDATION_ERROR")) {
      return err.message;
    }
    if (err && typeof err === "object" && "message" in err) {
      const msg = (err as { message: string }).message;
      if (msg.includes("Email already registered") || msg.includes("already registered"))
        return "Este correo ya tiene una cuenta registrada.";
    }
    return "No se pudo completar el registro. Intenta de nuevo.";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!passwordValid) return;
    if (!esDniValido(form.dni)) {
      setError("Ingresa tu DNI de 8 dígitos.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const payload: RegisterRequest = { ...form, dni: normalizarDni(form.dni) };
      // register() ya inicia sesión: con la sesión, el paso siguiente consulta el DNI (requiere estar autenticado)
      const usuario = await register(payload);
      onSuccess(usuario);
    } catch (err) {
      console.error(err);
      setError(parseServerError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      {/* Nombre y apellido */}
      <div className="grid grid-cols-2 gap-3">
        <Input
          placeholder="Nombre"
          value={form.first_name}
          onChange={set("first_name")}
          required
          autoComplete="given-name"
        />
        <Input
          placeholder="Apellido"
          value={form.last_name}
          onChange={set("last_name")}
          required
          autoComplete="family-name"
        />
      </div>

      {/* Email */}
      <Input
        type="email"
        placeholder="Correo electrónico"
        value={form.email}
        onChange={set("email")}
        required
        autoComplete="email"
      />

      {/* Contraseña con indicadores */}
      <PasswordInput
        value={form.password}
        onChange={(v) => setForm((p) => ({ ...p, password: v }))}
        showRules
      />

      {/* Teléfono + DNI (obligatorio en la web; se consulta apenas exista la cuenta) */}
      <div className="grid grid-cols-2 gap-3">
        <Input
          type="tel"
          placeholder="Teléfono"
          value={form.phone}
          onChange={set("phone")}
          required
          autoComplete="tel"
        />
        <div className="relative">
          <Input
            placeholder="DNI"
            inputMode="numeric"
            value={form.dni}
            onChange={(e) => setForm((p) => ({ ...p, dni: limpiarEntradaDni(e.target.value) }))}
            required
            pattern="[0-9]{8}"
            title="El DNI tiene 8 dígitos."
            maxLength={8}
            autoComplete="off"
          />
        </div>
      </div>

      {/* Fecha de nacimiento + Sexo */}
      <div className="grid grid-cols-2 gap-3">
        <Input
          type="date"
          placeholder="Fecha de nacimiento"
          value={form.birth_date}
          onChange={set("birth_date")}
          required
        />
        <select
          value={form.sex}
          onChange={set("sex")}
          required
          className="h-9 w-full rounded-md border border-input bg-transparent px-2.5 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <option value="male">Masculino</option>
          <option value="female">Femenino</option>
        </select>
      </div>

      <p className="-mt-1 text-xs text-muted-foreground">
        Al crear tu cuenta podrás consultar tus nombres oficiales con tu DNI. Tu nombre visible es el que escribes arriba.
      </p>

      {error && (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" className="mt-1 w-full" disabled={loading || !passwordValid}>
        {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
        Crear cuenta
      </Button>
    </form>
  );
}

// ── Dialog principal ──────────────────────────────────────────────────────────
export function AuthDialog({ open, onOpenChange, defaultTab = "register" }: AuthDialogProps) {
  const [tab, setTab] = useState<AuthTab>(defaultTab);
  const [socialLoading, setSocialLoading] = useState(false);
  const [socialError, setSocialError] = useState<string | null>(null);
  // Paso de DNI con sesión ya iniciada (registro, Google o regularización de cuentas sin DNI)
  const [pasoDni, setPasoDni] = useState<UserProfile | null>(null);
  const { loginWithGoogle } = useAuthContext();

  // El dialog no se desmonta al cerrarse (solo cambia `open`), así que el
  // tab interno debe resincronizarse con defaultTab en cada apertura —
  // si no, el botón "Regístrate" puede abrir en "login" si esa fue la
  // última pestaña vista.
  useEffect(() => {
    if (open) {
      setTab(defaultTab);
      setPasoDni(null);
    }
  }, [open, defaultTab]);

  function handleSuccess(usuario: UserProfile | null = null, trasRegistro = false) {
    if (debeMostrarPasoDni(usuario, trasRegistro)) {
      setPasoDni(usuario);
      return;
    }
    onOpenChange(false);
  }

  async function handleGoogleSignIn() {
    setSocialError(null);
    setSocialLoading(true);
    try {
      const result = await loginWithGoogle();
      // Usuario nuevo o sin DNI: completa su perfil y su DNI en el paso siguiente (ya tiene sesión)
      handleSuccess(result.user);
    } catch (err) {
      console.error(err);
      setSocialError("No se pudo iniciar sesión con Google. Intenta de nuevo.");
    } finally {
      setSocialLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-2xl font-extrabold tracking-tight">
            {pasoDni ? "Tus datos del DNI" : tab === "login" ? "Bienvenido de nuevo" : "Crea tu cuenta"}
          </DialogTitle>
          <DialogDescription>
            {pasoDni
              ? "Un último paso para completar tu perfil."
              : tab === "login"
                ? "Ingresa tus credenciales para acceder a Paku."
                : "Regístrate gratis y agenda el primer servicio."}
          </DialogDescription>
        </DialogHeader>

        {pasoDni ? (
          <DniOnboardingStep usuario={pasoDni} onListo={() => onOpenChange(false)} />
        ) : (
        <>

        {/* Selector de tab */}
        <TabSelector active={tab} onChange={setTab} />

        {/* Formularios email/password */}
        {tab === "login" ? (
          <LoginForm onSuccess={handleSuccess} onClose={() => onOpenChange(false)} />
        ) : (
          <RegisterForm onSuccess={(usuario) => handleSuccess(usuario, true)} />
        )}

        {/* Separador */}
        <Divider label="o continúa con" />

        {/* Botón Google */}
        <Button
          variant="outline"
          className="w-full gap-3"
          onClick={handleGoogleSignIn}
          disabled={socialLoading}
        >
          {socialLoading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            // Logo Google SVG inline (no necesita dependencia)
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
          )}
          Continuar con Google
        </Button>

        {socialError && (
          <p className="rounded-lg bg-destructive/10 px-3 py-2 text-center text-sm text-destructive">
            {socialError}
          </p>
        )}

        {/* Cambio de tab contextual */}
        <p className="text-center text-sm text-muted-foreground">
          {tab === "login" ? (
            <>
              ¿No tienes cuenta?{" "}
              <button
                className="font-semibold text-primary hover:underline"
                onClick={() => setTab("register")}
              >
                Regístrate
              </button>
            </>
          ) : (
            <>
              ¿Ya tienes cuenta?{" "}
              <button
                className="font-semibold text-primary hover:underline"
                onClick={() => setTab("login")}
              >
                Inicia sesión
              </button>
            </>
          )}
        </p>
        </>
        )}
      </DialogContent>
    </Dialog>
  );
}
