// Reserva en curso del asistente (/booking), guardada en sessionStorage para retomarla tras recargar.
// Es de un usuario: se borra al iniciar o cerrar sesión para que otra cuenta no herede su orden ni su monto.

export const BOOKING_DRAFT_KEY = "paku:booking_wizard";

export function clearBookingDraft() {
  try {
    sessionStorage.removeItem(BOOKING_DRAFT_KEY);
  } catch {
    /* sin sessionStorage (SSR o modo privado): no hay nada que borrar */
  }
}
