import { apiClient } from "./client";
import type { EstadoHcvet, MascotaPakuHcvet, MascotasHcvet, TipoConsentimiento } from "@/lib/hcvet";

/** Integración con HCVet (paku-backend feature 0028). Paku Backend habla con HCVet; el front nunca. */
export const hcvetService = {
  /** GET /users/me/hcvet → consentimientos con el texto vigente y estado del vínculo. */
  estado: () => apiClient.get<EstadoHcvet>("/users/me/hcvet"),

  /** PUT /users/me/hcvet/consentimientos → decisiones explícitas (409 CONSENT_TEXT_OUTDATED si el texto cambió). */
  decidir: (decisiones: { tipo: TipoConsentimiento; concedido: boolean; version_texto: string }[]) =>
    apiClient.put<EstadoHcvet>("/users/me/hcvet/consentimientos", { canal: "web", decisiones }),

  // Mascotas (feature 0030)
  /** GET /users/me/hcvet/mascotas → mascotas de Paku con su estado y, con acceso completo, las de HCVet. */
  mascotas: () => apiClient.get<MascotasHcvet>("/users/me/hcvet/mascotas"),
  /** Registrar en HCVet una mascota que ya estaba en Paku (o reintentar). */
  registrarMascota: (petId: string) => apiClient.post<MascotaPakuHcvet>(`/users/me/hcvet/mascotas/${petId}/registro`, {}),
  /** Desvincular en Paku; en HCVet no se borra nada. */
  desvincularMascota: (petId: string) => apiClient.delete<MascotaPakuHcvet>(`/users/me/hcvet/mascotas/${petId}/vinculo`),
  /** Traer a Paku una mascota que ya existe en HCVet (sin crearla otra vez allí). */
  incorporarMascota: (hcvetMascotaId: number) =>
    apiClient.post<MascotaPakuHcvet>("/users/me/hcvet/mascotas/incorporar", { hcvet_mascota_id: hcvetMascotaId }),
  /** Resolver un posible duplicado: esta mascota de Paku es esa ficha de HCVet. */
  vincularMascota: (petId: string, hcvetMascotaId: number) =>
    apiClient.post<MascotaPakuHcvet>(`/users/me/hcvet/mascotas/${petId}/vinculo`, { hcvet_mascota_id: hcvetMascotaId }),
};
