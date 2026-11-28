"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/account/InlineAlert";
import { hcvetService } from "@/lib/api/hcvet";
import { ApiCallError } from "@/lib/api/client";
import { describirMascota, motivoMascotasHcvet, type MascotaEnHcvet, type MascotasHcvet } from "@/lib/hcvet";
import { cn } from "@/lib/utils";

const TONOS = {
  neutral: "text-muted-foreground",
  pendiente: "text-amber-700",
  ok: "text-green-700",
  error: "text-destructive",
} as const;

const ESPECIES: Record<string, string> = { dog: "Perro", cat: "Gato", perro: "Perro", gato: "Gato", otro: "Otra especie" };

/**
 * Mascotas en HCVet (paku-backend feature 0030): estado de cada mascota de Paku, registro de las que ya tenías,
 * mascotas que ya existían en HCVet para incorporar y resolución de posibles duplicados. Nada se fusiona solo.
 */
export function HcvetPetsSection() {
  const [datos, setDatos] = useState<MascotasHcvet | null>(null);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vinculando, setVinculando] = useState<MascotaEnHcvet | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      setDatos(await hcvetService.mascotas());
    } catch {
      setError("No pudimos cargar tus mascotas.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function ejecutar(clave: string, accion: () => Promise<unknown>) {
    setOcupado(clave);
    setError(null);
    try {
      await accion();
      setVinculando(null);
      await cargar();
    } catch (e) {
      setError(e instanceof ApiCallError && e.message ? e.message : "No pudimos completar la acción. Intenta de nuevo.");
    } finally {
      setOcupado(null);
    }
  }

  if (cargando && !datos) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Cargando mascotas…
      </div>
    );
  }
  if (!datos) return <InlineAlert onRetry={cargar}>{error ?? "No disponible."}</InlineAlert>;

  const aviso = motivoMascotasHcvet(datos.hcvet.motivo);
  const sinVincular = datos.mascotas.filter((m) => !m.hcvet?.hcvet_mascota_id || m.hcvet.estado === "desvinculada");

  return (
    <div className="flex flex-col gap-4">
      <h3 className="font-semibold text-foreground">Tus mascotas en HCVet</h3>
      {datos.mascotas.length === 0 && <p className="text-sm text-muted-foreground">Aún no registras mascotas en Paku.</p>}
      <ul className="flex flex-col gap-2">
        {datos.mascotas.map((m) => {
          const d = describirMascota(m);
          const clave = `paku-${m.pet_id}`;
          return (
            <li key={m.pet_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 px-4 py-3">
              <div className="min-w-0">
                <p className="font-medium text-foreground">
                  {m.nombre} <span className="text-xs text-muted-foreground">· {ESPECIES[m.especie] ?? m.especie}</span>
                </p>
                <p className={cn("text-sm", TONOS[d.tono])}>{d.texto}</p>
              </div>
              {d.accion && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={ocupado !== null}
                  onClick={() =>
                    ejecutar(clave, () =>
                      d.accion === "desvincular"
                        ? hcvetService.desvincularMascota(m.pet_id)
                        : hcvetService.registrarMascota(m.pet_id),
                    )
                  }
                >
                  {ocupado === clave && <Loader2 className="size-4 animate-spin" />}
                  {d.accion === "desvincular" ? "Desvincular" : d.accion === "reintentar" ? "Reintentar" : "Registrar en HCVet"}
                </Button>
              )}
            </li>
          );
        })}
      </ul>

      {aviso && <p className="text-xs text-muted-foreground">{aviso}</p>}

      {datos.hcvet.consultado && datos.hcvet.mascotas.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-foreground">Registradas en HCVet</p>
          <ul className="flex flex-col gap-2">
            {datos.hcvet.mascotas.map((h) => {
              const clave = `hcvet-${h.hcvet_mascota_id}`;
              return (
                <li key={h.hcvet_mascota_id} className="rounded-xl border border-border/60 px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">
                        {h.nombre} <span className="text-xs text-muted-foreground">· {ESPECIES[h.especie] ?? h.especie}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {h.pet_id ? "Ya está en Paku." : h.incorporable ? "No está en Paku." : "Paku atiende perros y gatos."}
                        {h.procedencia ? ` Registrada por ${h.procedencia}.` : ""}
                      </p>
                    </div>
                    {h.incorporable && (
                      <div className="flex gap-2">
                        <Button type="button" size="sm" disabled={ocupado !== null}
                          onClick={() => ejecutar(clave, () => hcvetService.incorporarMascota(h.hcvet_mascota_id))}>
                          {ocupado === clave && <Loader2 className="size-4 animate-spin" />} Agregar a Paku
                        </Button>
                        {sinVincular.length > 0 && (
                          <Button type="button" size="sm" variant="outline" disabled={ocupado !== null}
                            onClick={() => setVinculando(vinculando?.hcvet_mascota_id === h.hcvet_mascota_id ? null : h)}>
                            Es una de mis mascotas de Paku
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                  {vinculando?.hcvet_mascota_id === h.hcvet_mascota_id && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-muted-foreground">¿Cuál?</span>
                      {sinVincular.map((m) => (
                        <Button key={m.pet_id} type="button" size="sm" variant="outline" disabled={ocupado !== null}
                          onClick={() => ejecutar(clave, () => hcvetService.vincularMascota(m.pet_id, h.hcvet_mascota_id))}>
                          {m.nombre}
                        </Button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted-foreground">
            Al agregarla a Paku completa sus datos de grooming en la ficha de la mascota. No juntamos mascotas por nombre
            o raza: tú decides si son la misma.
          </p>
        </div>
      )}

      {error && <InlineAlert>{error}</InlineAlert>}
    </div>
  );
}
