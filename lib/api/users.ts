import { apiClient } from "./client";
import { ENDPOINTS } from "./endpoints";
import type { UserProfile } from "@/types/auth";

export interface UpdateMeRequest {
  first_name?: string;
  last_name?: string;
  phone?: string;
  sex?: "male" | "female";
  birth_date?: string;
  dni?: string;
}

export interface SetPasswordRequest {
  current_password?: string;
  new_password: string;
}

export interface CompleteProfileRequest {
  phone: string;
  sex: "male" | "female";
  birth_date: string;
  dni?: string;
}

/** Respuesta de la consulta de DNI: nombres oficiales para mostrar como "datos del DNI". */
export interface DniConsultaResponse {
  dni: string;
  nombres: string;
  apellidos: string;
}

/**
 * Servicios del dominio de usuarios.
 * El cliente devuelve directamente T (sin wrapper { data }).
 */
export const usersService = {
  /**
   * Devuelve el perfil del usuario autenticado.
   * GET /users/me → UserProfile
   */
  getMe: () => apiClient.get<UserProfile>(ENDPOINTS.USERS.ME),

  /** PUT /users/me → actualizar perfil */
  updateMe: (data: UpdateMeRequest) =>
    apiClient.put<UserProfile>(ENDPOINTS.USERS.ME, data),

  /** PUT /users/me/password → cambiar contraseña */
  setPassword: (data: SetPasswordRequest) =>
    apiClient.put<void>(`${ENDPOINTS.USERS.ME}/password`, data),

  /** PUT /users/me/complete → completar perfil (usuarios OAuth) */
  completeProfile: (data: CompleteProfileRequest) =>
    apiClient.put<UserProfile>(`${ENDPOINTS.USERS.ME}/complete`, data),

  /**
   * POST /users/me/dni/consulta → nombres y apellidos oficiales (requiere sesión de cliente).
   * Errores: 404 DNI_NOT_FOUND, 429 DNI_LOOKUP_RATE_LIMITED (detail.retry_after), 503 DNI_LOOKUP_UNAVAILABLE.
   * Los nombres legales se guardan en el backend cuando luego se guarda ese DNI en el perfil.
   */
  consultarDni: (dni: string) =>
    apiClient.post<DniConsultaResponse>(`${ENDPOINTS.USERS.ME}/dni/consulta`, { dni }),
};
