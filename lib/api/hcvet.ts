import { apiClient } from "./client";
import type { EstadoHcvet, TipoConsentimiento } from "@/lib/hcvet";

/** Integración con HCVet (paku-backend feature 0028). Paku Backend habla con HCVet; el front nunca. */
export const hcvetService = {
  /** GET /users/me/hcvet → consentimientos con el texto vigente y estado del vínculo. */
  estado: () => apiClient.get<EstadoHcvet>("/users/me/hcvet"),

  /** PUT /users/me/hcvet/consentimientos → decisiones explícitas (409 CONSENT_TEXT_OUTDATED si el texto cambió). */
  decidir: (decisiones: { tipo: TipoConsentimiento; concedido: boolean; version_texto: string }[]) =>
    apiClient.put<EstadoHcvet>("/users/me/hcvet/consentimientos", { canal: "web", decisiones }),
};
