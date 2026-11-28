import { apiClient, fetchAuthBlob } from "./client";
import { ENDPOINTS } from "./endpoints";

// Comprobantes electrónicos (boleta o factura) de un pedido propio — paku-backend C-55. El backend los emite al
// cobrar; aquí solo se consultan y se descarga el PDF.

export interface OrderInvoiceDocument {
  id: string;
  type: "BOLETA" | "FACTURA";
  /** Serie y número, p. ej. B001-128. */
  full_number: string;
  issue_date: string;
  /** Decimal: llega como texto. */
  total: string | number;
  /** ACEPTADO, ENCOLADO, ENVIANDO, ANULANDO o ANULADO. */
  status: string;
  pdf_available: boolean;
}

export const invoicingService = {
  /** GET /invoicing/orders/{id}/documents — 404 si el pedido no es del usuario. */
  orderDocuments(orderId: string): Promise<OrderInvoiceDocument[]> {
    return apiClient.get<OrderInvoiceDocument[]>(ENDPOINTS.INVOICING.ORDER_DOCUMENTS(orderId));
  },

  /** GET /invoicing/documents/{id}/pdf — solo comprobantes aceptados por SUNAT. */
  pdf(documentId: string): Promise<Blob> {
    return fetchAuthBlob(ENDPOINTS.INVOICING.DOCUMENT_PDF(documentId));
  },
};
