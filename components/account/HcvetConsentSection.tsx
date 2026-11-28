"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/account/InlineAlert";
import { HcvetPetsSection } from "@/components/account/HcvetPetsSection";
import { hcvetService } from "@/lib/api/hcvet";
import { ApiCallError } from "@/lib/api/client";
import {
  decisionesAEnviar,
  decisionesIniciales,
  describirEstado,
  type Decisiones,
  type EstadoHcvet,
} from "@/lib/hcvet";
import { cn } from "@/lib/utils";

const TONOS = {
  neutral: "border-border/60 bg-muted/40 text-foreground",
  pendiente: "border-amber-200 bg-amber-50 text-amber-800",
  ok: "border-green-200 bg-green-50 text-green-700",
  error: "border-destructive/20 bg-destructive/10 text-destructive",
} as const;

/**
 * Historial clínico en HCVet: consentimientos (ninguno marcado por defecto) y estado del vínculo.
 * Rechazar no cambia los servicios de Paku que el cliente puede usar.
 */
export function HcvetConsentSection() {
  const [estado, setEstado] = useState<EstadoHcvet | null>(null);
  const [decisiones, setDecisiones] = useState<Decisiones>({});
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const datos = await hcvetService.estado();
      setEstado(datos);
      setDecisiones(decisionesIniciales(datos));
    } catch {
      setError("No pudimos cargar esta sección.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  if (cargando) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Cargando…
      </div>
    );
  }
  if (!estado) return <InlineAlert onRetry={cargar}>{error ?? "No disponible."}</InlineAlert>;

  const descripcion = describirEstado(estado.integracion);
  const cambios = decisionesAEnviar(estado, decisiones);

  async function guardar() {
    if (!estado || cambios.length === 0) return;
    setGuardando(true);
    setError(null);
    setExito(false);
    try {
      const nuevo = await hcvetService.decidir(cambios);
      setEstado(nuevo);
      setDecisiones(decisionesIniciales(nuevo));
      setExito(true);
    } catch (e) {
      if (e instanceof ApiCallError && e.code === "CONSENT_TEXT_OUTDATED") {
        setError("Los textos cambiaron. Léelos de nuevo antes de decidir.");
        await cargar();
      } else {
        setError("No pudimos guardar tus decisiones. Intenta de nuevo.");
      }
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className={cn("rounded-xl border px-4 py-3 text-sm", TONOS[descripcion.tono])}>
        <p className="font-bold">{descripcion.titulo}</p>
        <p className="mt-0.5">{descripcion.detalle}</p>
        {estado.integracion.estado !== "vinculado" && estado.operaciones_pendientes > 0 && (
          <p className="mt-1 text-xs opacity-80">Hay cambios pendientes de enviar a HCVet.</p>
        )}
      </div>

      {!estado.textos_aprobados && (
        <p className="text-xs text-muted-foreground">
          Textos provisionales, pendientes de revisión legal.
        </p>
      )}

      <ul className="flex flex-col gap-4">
        {estado.consentimientos.map((c) => {
          const valor = decisiones[c.tipo];
          return (
            <li key={c.tipo} className="rounded-xl border border-border/60 p-4">
              <p className="font-semibold text-foreground">{c.titulo}</p>
              <p className="mt-1 text-sm text-muted-foreground">{c.texto}</p>
              <div role="radiogroup" aria-label={c.titulo} className="mt-3 flex gap-2">
                {[
                  { v: true, etiqueta: "Acepto" },
                  { v: false, etiqueta: "No acepto" },
                ].map((opcion) => (
                  <Button
                    key={String(opcion.v)}
                    type="button"
                    size="sm"
                    role="radio"
                    aria-checked={valor === opcion.v}
                    variant={valor === opcion.v ? "default" : "outline"}
                    onClick={() => {
                      setExito(false);
                      setDecisiones((d) => ({ ...d, [c.tipo]: opcion.v }));
                    }}
                  >
                    {opcion.etiqueta}
                  </Button>
                ))}
                {valor === null && <span className="self-center text-xs text-muted-foreground">Sin decidir</span>}
              </div>
            </li>
          );
        })}
      </ul>

      <p className="text-xs text-muted-foreground">
        Aceptar o no aceptar no cambia los servicios de Paku que puedes usar. Puedes cambiar tu decisión cuando quieras.
      </p>

      {error && <InlineAlert>{error}</InlineAlert>}
      {exito && <InlineAlert type="success">Guardamos tus decisiones.</InlineAlert>}

      <div>
        <Button type="button" onClick={guardar} disabled={guardando || cambios.length === 0}>
          {guardando && <Loader2 className="size-4 animate-spin" />} Guardar decisiones
        </Button>
      </div>

      {/* Feature 0030: mascotas en HCVet, una vez autorizada la integración. */}
      {!["sin_autorizar", "revocado"].includes(estado.integracion.estado) && (
        <div className="border-t border-border/60 pt-5">
          <HcvetPetsSection />
        </div>
      )}
    </div>
  );
}
