"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiCallError } from "@/lib/api/client";
import { usersService, type DniConsultaResponse } from "@/lib/api/users";
import { esDniValido, interpretarErrorDni, limpiarEntradaDni } from "@/lib/dni";

/** Nombres legales que se muestran: los guardados en la cuenta o los recién consultados. */
export interface NombresLegales {
  nombres: string;
  apellidos: string;
}

/**
 * Campo DNI con botón «Consultar DNI» (feature 0027 de paku-backend).
 *
 * - La consulta requiere sesión: sin sesión (`puedeConsultar=false`) el botón no aparece y se explica cuándo podrá.
 * - El resultado son los nombres legales (datos del DNI). No cambia el nombre visible ni prueba titularidad.
 * - Los nombres legales se guardan en el backend cuando luego se guarda ese DNI; la web nunca los envía.
 * - 429: respeta la espera de Retry-After y deshabilita el botón mientras dure.
 * - Cualquier error deja seguir: el DNI se puede guardar sin consulta.
 */
export function DniLookupField({
  value,
  onChange,
  puedeConsultar,
  legalesGuardados,
  required = false,
  label = "DNI",
  onConsultado,
}: {
  value: string;
  onChange: (dni: string) => void;
  puedeConsultar: boolean;
  /** Nombres legales que ya tiene la cuenta para `dniGuardado`. */
  legalesGuardados?: (NombresLegales & { dni: string }) | null;
  required?: boolean;
  label?: string;
  onConsultado?: (datos: DniConsultaResponse | null) => void;
}) {
  const [consultando, setConsultando] = useState(false);
  const [resultado, setResultado] = useState<DniConsultaResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bloqueadoHasta, setBloqueadoHasta] = useState<number | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());

  // Cuenta regresiva del 429
  useEffect(() => {
    if (!bloqueadoHasta) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setAhora(t);
      if (t >= bloqueadoHasta) setBloqueadoHasta(null);
    }, 1000);
    return () => window.clearInterval(id);
  }, [bloqueadoHasta]);

  const segundosRestantes = bloqueadoHasta ? Math.max(0, Math.ceil((bloqueadoHasta - ahora) / 1000)) : 0;
  const valido = esDniValido(value);
  const resultadoVigente = resultado && resultado.dni === value ? resultado : null;
  const guardadosVigentes = legalesGuardados && legalesGuardados.dni === value ? legalesGuardados : null;
  const mostrados: NombresLegales | null = resultadoVigente ?? guardadosVigentes;

  function cambiar(dni: string) {
    const limpio = limpiarEntradaDni(dni);
    onChange(limpio);
    setError(null);
    if (resultado && resultado.dni !== limpio) onConsultado?.(null);
  }

  async function consultar() {
    if (!valido || consultando || segundosRestantes > 0) return;
    setConsultando(true);
    setError(null);
    try {
      const datos = await usersService.consultarDni(value);
      setResultado(datos);
      onConsultado?.(datos);
    } catch (err) {
      const e = err instanceof ApiCallError ? err : new ApiCallError(0, "UNKNOWN", "");
      const r = interpretarErrorDni({ status: e.status, code: e.code, detail: e.detail });
      setError(r.mensaje);
      if (r.tipo === "limite") {
        setAhora(Date.now());
        setBloqueadoHasta(Date.now() + r.reintentarEn * 1000);
      }
      onConsultado?.(null);
    } finally {
      setConsultando(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="dni">{label}</Label>
      <div className="flex gap-2">
        <Input
          id="dni"
          inputMode="numeric"
          autoComplete="off"
          placeholder="12345678"
          value={value}
          onChange={(e) => cambiar(e.target.value)}
          required={required}
          pattern="[0-9]{8}"
          title="El DNI tiene 8 dígitos."
          maxLength={8}
        />
        {puedeConsultar && (
          <Button
            type="button"
            variant="outline"
            onClick={consultar}
            disabled={!valido || consultando || segundosRestantes > 0}
            className="shrink-0 gap-1.5"
          >
            {consultando ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
            {segundosRestantes > 0 ? `Espera ${segundosRestantes} s` : "Consultar DNI"}
          </Button>
        )}
      </div>

      {!puedeConsultar && (
        <p className="text-xs text-muted-foreground">
          Al crear tu cuenta podrás consultar tus nombres oficiales con tu DNI.
        </p>
      )}

      {mostrados && (
        <div className="mt-1 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2.5 text-sm">
          <p className="flex items-center gap-1.5 font-semibold text-foreground">
            <BadgeCheck className="size-4 text-primary" /> Datos del DNI
          </p>
          <p className="mt-1 text-foreground">
            {mostrados.nombres} {mostrados.apellidos}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {resultadoVigente && !guardadosVigentes
              ? "Se guardarán como tus nombres legales al guardar tu DNI. "
              : ""}
            Tu nombre visible no cambia.
          </p>
        </div>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
