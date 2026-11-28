/**
 * Tipos del dominio de autenticación.
 */

export type UserRole = "admin" | "user" | "groomer";
export type UserSex = "male" | "female";

// ── Requests ──────────────────────────────────────────────────────────────────

export interface LoginEmailRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  phone: string;
  first_name: string;
  last_name: string;
  sex: UserSex;
  birth_date: string; // ISO: "YYYY-MM-DD"
  dni?: string; // 8 dígitos; la web lo pide siempre (feature 0027). Vacío = no enviado.
}

export interface SocialLoginRequest {
  id_token: string;
}

// ── Responses ─────────────────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  first_name: string | null;
  last_name: string | null;
  profile_completed: boolean;
  phone: string | null;
  sex: UserSex | null;
  birth_date: string | null;
  dni: string | null;
  profile_photo_url: string | null;
  /** Lo que falta para reservar (p. ej. ["dni"]) — feature 0027 de paku-backend. */
  missing_profile_fields?: string[];
  /**
   * Nombres oficiales del DNI (nombres legales). Los llena el backend tras una consulta de DNI; la web no los envía.
   * Son independientes del nombre visible (first_name/last_name) y NO prueban titularidad.
   */
  legal_first_name?: string | null;
  legal_last_name?: string | null;
  legal_data_source?: string | null;
  legal_data_checked_at?: string | null;
}

/** Alias para compatibilidad con código anterior */
export type UserResponse = UserProfile;

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

/** Respuesta del endpoint POST /auth/login */
export type LoginResponse = AuthTokens;

export interface SocialLoginResponse extends AuthTokens {
  is_new_user: boolean;
  user: UserProfile;
}

export type RegisterResponse = UserProfile;

// ── Password reset ────────────────────────────────────────────────────────────

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  new_password: string;
}
