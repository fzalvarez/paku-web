/**
 * Integración con HCVet (feature 0028 de paku-backend): textos de estado y reglas del formulario de consentimientos.
 * Lógica pura (sin React) para poder probarla con `node --test`.
 */

export type TipoConsentimiento =
  | "integracion_hcvet"
  | "indexacion_veterinaria"
  | "historial_compartido"
  | "registro_eventos"
  | "uso_comercial";

export interface DecisionGuardada {
  concedido: boolean;
  version_texto: string;
  registrado_en: string;
}

export interface ConsentimientoHcvet {
  tipo: TipoConsentimiento;
  titulo: string;
  texto: string;
  version_texto: string;
  decision: DecisionGuardada | null;
}

export interface IntegracionHcvet {
  estado:
    | "sin_autorizar"
    | "pendiente"
    | "bloqueado"
    | "sincronizando"
    | "vinculado"
    | "fallido"
    | "conflicto"
    | "revocado";
  motivo: string | null;
  faltan: string[];
  vinculado_en: string | null;
  /** Solo si está vinculado: "basico" = vinculado a un registro que ya existía en HCVet (HCVet D-105). */
  acceso?: "completo" | "basico" | null;
}

export interface EstadoHcvet {
  integracion: IntegracionHcvet;
  operaciones_pendientes: number;
  textos_aprobados: boolean;
  consentimientos: ConsentimientoHcvet[];
}

/** null = sin decidir. Nunca se marca nada por defecto. */
export type Decisiones = Partial<Record<TipoConsentimiento, boolean | null>>;

const FALTANTES: Record<string, string> = {
  dni: "tu DNI",
  nombres_legales: "consultar tu DNI (nombres oficiales)",
  telefono: "un teléfono válido",
  distrito: "una dirección con distrito",
  email: "tu correo",
  decision_indexacion_veterinaria: "decidir si otras veterinarias pueden encontrarte",
  decision_uso_comercial: "decidir sobre el uso comercial de tus datos",
};

export interface DescripcionEstado {
  titulo: string;
  detalle: string;
  tono: "neutral" | "pendiente" | "ok" | "error";
}

/** Qué ver del vínculo. "Vinculado" solo si HCVet lo confirmó; lo pendiente nunca se muestra como sincronizado. */
export function describirEstado(integracion: IntegracionHcvet): DescripcionEstado {
  switch (integracion.estado) {
    case "sin_autorizar":
      return {
        titulo: "Sin conectar",
        detalle: "Tu cuenta de Paku funciona igual. Conecta HCVet si quieres un historial clínico compartido.",
        tono: "neutral",
      };
    case "vinculado":
      if (integracion.acceso === "basico") {
        return {
          titulo: "Conectado a HCVet",
          detalle:
            "Ya tenías un registro en HCVet y lo vinculamos sin duplicarlo. Las mascotas e historiales que otras " +
            "veterinarias registraron antes no se comparten con Paku a menos que lo autorices. Puedes hacerlo en una " +
            "veterinaria que ya tenga tu autorización en HCVet; no necesitas una cuenta en HCVet.",
          tono: "ok",
        };
      }
      return { titulo: "Conectado a HCVet", detalle: "Tu historial está vinculado.", tono: "ok" };
    case "revocado":
      return {
        titulo: "Conexión revocada",
        detalle: "Paku ya no actúa en tu nombre en HCVet. Lo registrado antes se conserva en HCVet.",
        tono: "neutral",
      };
    case "conflicto":
      return {
        titulo: "Revisión necesaria",
        detalle: "HCVet tiene datos distintos a los tuyos. Nuestro equipo lo revisará.",
        tono: "error",
      };
    case "fallido":
      return {
        titulo: "No se pudo conectar",
        detalle: "HCVet rechazó la conexión. Nuestro equipo lo revisará.",
        tono: "error",
      };
    case "bloqueado":
      if (integracion.motivo === "DATOS_INCOMPLETOS") {
        const faltan = integracion.faltan.map((f) => FALTANTES[f] ?? f).join(", ");
        return { titulo: "Faltan datos", detalle: `Para conectar necesitamos: ${faltan}.`, tono: "pendiente" };
      }
      return { titulo: "Pendiente", detalle: "La conexión está en espera.", tono: "pendiente" };
    default:
      return {
        titulo: "Pendiente de conexión",
        detalle:
          integracion.motivo === "INTEGRACION_INACTIVA"
            ? "Guardamos tu autorización. La conexión con HCVet aún no está activa."
            : "Estamos conectando tu cuenta con HCVet. Puede tardar unos minutos.",
        tono: "pendiente",
      };
  }
}

/** Decisiones de partida: las guardadas sobre el texto vigente; el resto sin decidir. */
export function decisionesIniciales(estado: EstadoHcvet): Decisiones {
  const d: Decisiones = {};
  for (const c of estado.consentimientos) {
    d[c.tipo] = c.decision && c.decision.version_texto === c.version_texto ? c.decision.concedido : null;
  }
  return d;
}

/** Lo que cambió respecto de lo guardado y está decidido (true o false explícito). */
export function decisionesAEnviar(
  estado: EstadoHcvet,
  decisiones: Decisiones,
): { tipo: TipoConsentimiento; concedido: boolean; version_texto: string }[] {
  const iniciales = decisionesIniciales(estado);
  return estado.consentimientos
    .filter((c) => typeof decisiones[c.tipo] === "boolean" && decisiones[c.tipo] !== iniciales[c.tipo])
    .map((c) => ({ tipo: c.tipo, concedido: decisiones[c.tipo] as boolean, version_texto: c.version_texto }));
}

// ── Mascotas en HCVet (paku-backend feature 0030) ─────────────────────────────

export interface VinculoMascotaHcvet {
  estado: "pendiente" | "sincronizado" | "fallido" | "conflicto" | "desvinculada";
  motivo: string | null;
  /** Identificador único en HCVet. El id de la mascota en Paku no cambia. */
  hcvet_mascota_id: number | null;
  origen: "paku" | "hcvet";
  /** HCVet la asoció de forma provisional (registro con acceso básico). */
  provisional: boolean | null;
  sincronizado_en: string | null;
  operaciones_pendientes: number;
  /** Datos generales distintos en HCVet (cambios de otra veterinaria o del dueño). */
  diferencias: string[];
}

export interface MascotaPakuHcvet {
  pet_id: string;
  nombre: string;
  especie: string;
  hcvet: VinculoMascotaHcvet | null;
  puede_registrar: boolean;
}

export interface MascotaEnHcvet {
  hcvet_mascota_id: number;
  nombre: string;
  especie: string;
  raza: string | null;
  sexo: string | null;
  fecha_nacimiento: string | null;
  procedencia: string | null;
  asociacion_provisional: boolean;
  /** Mascota de Paku vinculada a esta ficha, si la hay. */
  pet_id: string | null;
  incorporable: boolean;
}

export interface MascotasHcvet {
  integracion_autorizada: boolean;
  mascotas: MascotaPakuHcvet[];
  hcvet: { consultado: boolean; motivo: string | null; mascotas: MascotaEnHcvet[] };
}

export interface DescripcionMascota {
  texto: string;
  tono: DescripcionEstado["tono"];
  /** Acción que se ofrece al cliente. */
  accion: "registrar" | "reintentar" | "desvincular" | null;
}

const CAMPOS: Record<string, string> = {
  nombre: "nombre",
  especie: "especie",
  raza: "raza",
  sexo: "sexo",
  fecha_nacimiento: "fecha de nacimiento",
  esterilizado: "esterilización",
};

/** Estado de una mascota de Paku en HCVet. Lo pendiente nunca se muestra como registrado. */
export function describirMascota(m: MascotaPakuHcvet): DescripcionMascota {
  const v = m.hcvet;
  if (!v || v.estado === "desvinculada") {
    return {
      texto: v ? "Desvinculada de HCVet (su historial en HCVet se conserva)." : "Sin registrar en HCVet.",
      tono: "neutral",
      accion: m.puede_registrar ? "registrar" : null,
    };
  }
  switch (v.estado) {
    case "sincronizado": {
      let texto = v.provisional
        ? "En HCVet, asociada de forma provisional hasta que confirmes tu historial."
        : "Registrada en HCVet.";
      if (v.motivo === "CAMBIOS_EN_HCVET") texto += " Hay cambios más recientes en HCVet; no los sobrescribimos.";
      if (v.diferencias.length) {
        texto += ` En HCVet tiene otro dato en: ${v.diferencias.map((c) => CAMPOS[c] ?? c).join(", ")}.`;
      }
      return { texto, tono: "ok", accion: "desvincular" };
    }
    case "conflicto":
      return {
        texto:
          v.motivo === "POSIBLE_DUPLICADO"
            ? "Puede que ya exista en HCVet. Si es una de tus mascotas de HCVet, vincúlala."
            : "HCVet la rechazó por un conflicto. Nuestro equipo lo revisará.",
        tono: "error",
        accion: "reintentar",
      };
    case "fallido":
      return { texto: "No se pudo registrar en HCVet.", tono: "error", accion: "reintentar" };
    default:
      return { texto: "Registro en HCVet pendiente.", tono: "pendiente", accion: null };
  }
}

const MOTIVOS_HCVET: Record<string, string> = {
  INTEGRACION_INACTIVA: "La conexión con HCVet aún no está activa.",
  HCVET_NOT_LINKED: "Conecta tu cuenta con HCVet para ver tus mascotas registradas allí.",
  ACCESO_BASICO:
    "Ya tenías un registro en HCVet: tus mascotas anteriores no se muestran hasta que lo autorices en una veterinaria " +
    "con acceso a tu historial.",
  HCVET_NO_DISPONIBLE: "HCVet no responde ahora. Tus mascotas de Paku no se ven afectadas.",
};

/** Por qué no se muestran las mascotas que el cliente tiene en HCVet. */
export function motivoMascotasHcvet(motivo: string | null): string | null {
  return motivo ? (MOTIVOS_HCVET[motivo] ?? "No pudimos consultar tus mascotas de HCVet.") : null;
}
