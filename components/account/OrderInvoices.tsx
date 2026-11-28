"use client";

// Comprobante electrónico del pedido (paku-backend C-55): la boleta o factura que Paku emite al cobrar, con su PDF.
// Solo se muestra en pedidos pagados.

import { useEffect, useState } from "react";
import { Download, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { invoicingService, type OrderInvoiceDocument } from "@/lib/api/invoicing";

const STATUS: Record<string, string> = {
  ACEPTADO: "Aceptado por SUNAT",
  ENCOLADO: "En proceso",
  ENVIANDO: "En proceso",
  ANULANDO: "Anulándose",
  ANULADO: "Anulado",
};

function fmtDay(ymd: string) {
  const [y, m, d] = ymd.split("-");
  return `${d}/${m}/${y}`;
}

export function OrderInvoices({ orderId, paid }: { orderId: string; paid: boolean }) {
  const [docs, setDocs] = useState<OrderInvoiceDocument[] | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!paid) return;
    let cancelled = false;
    invoicingService
      .orderDocuments(orderId)
      .then((d) => { if (!cancelled) setDocs(d); })
      .catch(() => { if (!cancelled) setDocs([]); });
    return () => { cancelled = true; };
  }, [orderId, paid]);

  if (!paid || docs === null) return null;

  async function download(doc: OrderInvoiceDocument) {
    setDownloading(doc.id);
    setError(null);
    try {
      const blob = await invoicingService.pdf(doc.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${doc.full_number}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo descargar el comprobante.");
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">Comprobante electrónico</p>
      {docs.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Tu comprobante se está emitiendo. Te llegará por correo y aparecerá aquí.
        </p>
      ) : (
        <ul className="space-y-2">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileText className="size-5 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-semibold">
                    {d.type === "BOLETA" ? "Boleta" : "Factura"} {d.full_number}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {fmtDay(d.issue_date)} · S/ {Number(d.total).toFixed(2)} · {STATUS[d.status] ?? d.status}
                  </p>
                </div>
              </div>
              {d.pdf_available && (
                <Button size="sm" variant="outline" className="gap-1.5" disabled={downloading === d.id} onClick={() => download(d)}>
                  {downloading === d.id ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
                  PDF
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}
