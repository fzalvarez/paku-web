/**
 * DNI peruano en el front (feature 0027 de paku-backend). Sin dependencias: se prueba con node --test.
 *
 * - El backend valida igual (8 dígitos, vacío = no enviado); esto solo evita idas y vueltas.
 * - La consulta de DNI exige sesión: en el registro con correo se hace apenas se crea la cuenta.
 * - Los nombres del DNI son los nombres legales; el nombre visible es independiente.
 */

const PATRON_DNI = /^[0-9]{8}$/;

/** Quita espacios. Devuelve "" si no queda nada. */
export function normalizarDni(valor: string | null | undefined): string {
  return (valor ?? "").replace(/\s+/g, "");
}

export function esDniValido(valor: string | null | undefined): boolean {
  return PATRON_DNI.test(normalizarDni(valor));
}

/** Para el input: solo dígitos, máximo 8. */
export function limpiarEntradaDni(valor: string): string {
  return valor.replace(/[^0-9]/g, "").slice(0, 8);
}

export interface ErrorConsultaDni {
  status: number;
  code: string;
  detail?: unknown;
}

export type ResultadoErrorDni =
  | { tipo: "no_encontrado"; mensaje: string }
  | { tipo: "limite"; mensaje: string; reintentarEn: number }
  | { tipo: "no_disponible"; mensaje: string }
  | { tipo: "sesion"; mensaje: string }
  | { tipo: "otro"; mensaje: string };

/** Segundos de espera del 429 (`detail.retry_after`, que es el mismo valor que Retry-After). 60 si no viene. */
export function reintentarEnDe(detail: unknown): number {
  const valor = (detail as { retry_after?: unknown } | null | undefined)?.retry_after;
  const segundos = typeof valor === "number" ? valor : Number.parseInt(String(valor ?? ""), 10);
  return Number.isFinite(segundos) && segundos > 0 ? Math.ceil(segundos) : 60;
}

/** Traduce un error de POST /users/me/dni/consulta a lo que muestra la pantalla. */
export function interpretarErrorDni(error: ErrorConsultaDni): ResultadoErrorDni {
  if (error.status === 404 || error.code === "DNI_NOT_FOUND") {
    return { tipo: "no_encontrado", mensaje: "No encontramos ese DNI. Revisa el número o escribe tus datos a mano." };
  }
  if (error.status === 429 || error.code === "DNI_LOOKUP_RATE_LIMITED") {
    const reintentarEn = reintentarEnDe(error.detail);
    return {
      tipo: "limite",
      reintentarEn,
      mensaje: `Hiciste muchas consultas. Intenta de nuevo en ${formatearEspera(reintentarEn)}.`,
    };
  }
  if (error.status === 401) {
    return { tipo: "sesion", mensaje: "Inicia sesión para consultar tu DNI." };
  }
  if (error.status === 503 || error.code === "DNI_LOOKUP_UNAVAILABLE") {
    return { tipo: "no_disponible", mensaje: "La consulta de DNI no está disponible ahora. Puedes continuar sin ella." };
  }
  return { tipo: "otro", mensaje: "No pudimos consultar el DNI. Puedes continuar sin la consulta." };
}

export function formatearEspera(segundos: number): string {
  if (segundos < 60) return `${segundos} s`;
  const minutos = Math.ceil(segundos / 60);
  if (minutos < 60) return `${minutos} min`;
  return `${Math.ceil(minutos / 60)} h`;
}

/**
 * ¿Hay que pedirle el DNI a este usuario después de entrar? Solo clientes (rol user) sin DNI.
 * El backend también lo indica en `missing_profile_fields` cuando el DNI es obligatorio.
 */
export function necesitaRegularizarDni(
  usuario: { role?: string | null; dni?: string | null; missing_profile_fields?: string[] | null } | null,
): boolean {
  if (!usuario || usuario.role !== "user") return false;
  return !usuario.dni || (usuario.missing_profile_fields ?? []).includes("dni");
}
