import type { OrderOut, CreateOrderIn, OrderPhotoOut, DelayReportOut, PendingBalanceOut } from "@/types/orders";
import { apiClient } from "./client";
import { ENDPOINTS } from "./endpoints";

export const ordersService = {
  /**
   * GET /orders
   * Lista todas las órdenes del usuario autenticado.
   */
  list(): Promise<OrderOut[]> {
    return apiClient.get<OrderOut[]>(ENDPOINTS.ORDERS.LIST);
  },

  /**
   * GET /orders/{id}
   * Detalle de una orden específica.
   */
  detail(id: string): Promise<OrderOut> {
    return apiClient.get<OrderOut>(ENDPOINTS.ORDERS.DETAIL(id));
  },

  /**
   * GET /orders/pending-balance (C-24)
   * Saldo por diferencia de peso: órdenes de ajuste sin pagar. Con amount > 0 el backend no deja
   * reservar ni crear órdenes (409 PENDING_BALANCE). Cada orden se paga con pay().
   */
  pendingBalance(): Promise<PendingBalanceOut> {
    return apiClient.get<PendingBalanceOut>(ENDPOINTS.ORDERS.PENDING_BALANCE);
  },

  /** GET /orders/{id}/photos — fotos del servicio (C-12), en orden de creación. */
  photos(id: string): Promise<OrderPhotoOut[]> {
    return apiClient.get<OrderPhotoOut[]>(ENDPOINTS.ORDERS.PHOTOS(id));
  },

  /** GET /orders/{id}/delay-reports — avisos de demora del groomer (C-14). */
  delayReports(id: string): Promise<DelayReportOut[]> {
    return apiClient.get<DelayReportOut[]>(ENDPOINTS.ORDERS.DELAY_REPORTS(id));
  },

  /**
   * POST /orders
   * Crea la orden con el carrito checked_out y la dirección.
   * Si se omite address_id, usa la dirección default del usuario.
   */
  create(data: CreateOrderIn): Promise<OrderOut> {
    return apiClient.post<OrderOut>(ENDPOINTS.ORDERS.CREATE, data);
  },

  /**
   * POST /orders/{id}/pay
   * Cobra la orden servidor a servidor con un source_id de Culqi (token
   * tkn_... de tarjeta nueva, o card id crd_... de tarjeta guardada) y la
   * confirma en la misma operación — reemplaza el flujo anterior de
   * paymentsService.charge() + confirmPayment() en dos pasos, que dejaba la
   * orden en pending para siempre si la conexión se cortaba entre medio.
   *
   * `payment_status` en la respuesta puede venir "paid", "failed" o
   * "verifying" (microcorte al confirmar con el banco — no es un error, hay
   * que reconsultar GET /orders/{id} más tarde). Ver
   * doc_fase1_paku-web_migracion_pago.md.
   */
  pay(orderId: string, sourceId: string): Promise<OrderOut> {
    return apiClient.post<OrderOut>(ENDPOINTS.ORDERS.PAY(orderId), {
      source_id: sourceId,
    });
  },

  // ── Fallback manual (soporte) — el flujo normal ya no los llama ──────────

  /**
   * POST /orders/{id}/confirm-payment
   * Registra el charge_id de Culqi como pago exitoso de la orden.
   */
  confirmPayment(orderId: string, culqiChargeId: string): Promise<OrderOut> {
    return apiClient.post<OrderOut>(ENDPOINTS.ORDERS.CONFIRM_PAYMENT(orderId), {
      culqi_charge_id: culqiChargeId,
    });
  },

  /**
   * POST /orders/{id}/fail-payment
   * Marca la orden con payment_status=failed.
   */
  failPayment(orderId: string): Promise<OrderOut> {
    return apiClient.post<OrderOut>(ENDPOINTS.ORDERS.FAIL_PAYMENT(orderId), {});
  },

  /**
   * POST /orders/{id}/retry-payment
   * Vuelve la orden a payment_status=pending antes de reintentar el cobro.
   */
  retryPayment(orderId: string): Promise<OrderOut> {
    return apiClient.post<OrderOut>(ENDPOINTS.ORDERS.RETRY_PAYMENT(orderId), {});
  },

  /**
   * POST /orders/{id}/cancel-unpaid (paku-backend C-62)
   * Cancela la reserva propia sin pagar (pendiente o fallida) para pedir de nuevo; libera el cupo.
   * 409 ORDER_NOT_CANCELLABLE si ya está pagada o el servicio empezó.
   */
  cancelUnpaid(orderId: string): Promise<OrderOut> {
    return apiClient.post<OrderOut>(`/orders/${orderId}/cancel-unpaid`, {});
  },
};
