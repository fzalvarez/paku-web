import assert from "node:assert/strict";
import test from "node:test";
import { decisionesAEnviar, decisionesIniciales, describirEstado } from "../../lib/hcvet.ts";

const V = "borrador-2026-11-28";
const consentimiento = (tipo, decision = null) => ({ tipo, titulo: tipo, texto: "…", version_texto: V, decision });
const estado = (consentimientos, integracion = { estado: "sin_autorizar", motivo: null, faltan: [], vinculado_en: null }) => ({
  integracion,
  operaciones_pendientes: 0,
  textos_aprobados: false,
  consentimientos,
});

test("nada viene marcado: sin decisión guardada queda sin decidir", () => {
  const e = estado([consentimiento("integracion_hcvet"), consentimiento("uso_comercial")]);
  assert.deepEqual(decisionesIniciales(e), { integracion_hcvet: null, uso_comercial: null });
  assert.deepEqual(decisionesAEnviar(e, decisionesIniciales(e)), []);
});

test("una decisión sobre un texto anterior se vuelve a pedir", () => {
  const e = estado([consentimiento("integracion_hcvet", { concedido: true, version_texto: "v0", registrado_en: "" })]);
  assert.equal(decisionesIniciales(e).integracion_hcvet, null);
});

test("solo se envía lo que cambió, con la versión del texto vigente", () => {
  const e = estado([
    consentimiento("integracion_hcvet", { concedido: true, version_texto: V, registrado_en: "" }),
    consentimiento("uso_comercial"),
    consentimiento("historial_compartido"),
  ]);
  const enviar = decisionesAEnviar(e, { integracion_hcvet: true, uso_comercial: false, historial_compartido: null });
  assert.deepEqual(enviar, [{ tipo: "uso_comercial", concedido: false, version_texto: V }]);
});

test("pendiente nunca se muestra como conectado", () => {
  for (const est of ["pendiente", "sincronizando", "bloqueado"]) {
    const d = describirEstado({ estado: est, motivo: null, faltan: [], vinculado_en: null });
    assert.notEqual(d.tono, "ok");
  }
  assert.equal(describirEstado({ estado: "vinculado", motivo: null, faltan: [], vinculado_en: "x" }).tono, "ok");
});

test("vinculado con acceso básico explica que lo anterior no se comparte sin autorización", () => {
  const d = describirEstado({ estado: "vinculado", motivo: "ACCESO_BASICO", faltan: [], vinculado_en: "x", acceso: "basico" });
  assert.equal(d.tono, "ok");
  assert.match(d.detalle, /no se comparten con Paku a menos que lo autorices/);
  const completo = describirEstado({ estado: "vinculado", motivo: null, faltan: [], vinculado_en: "x", acceso: "completo" });
  assert.doesNotMatch(completo.detalle, /no se comparten/);
});

test("datos incompletos lista lo que falta en palabras del cliente", () => {
  const d = describirEstado({
    estado: "bloqueado",
    motivo: "DATOS_INCOMPLETOS",
    faltan: ["telefono", "distrito"],
    vinculado_en: null,
  });
  assert.match(d.detalle, /un teléfono válido, una dirección con distrito/);
});
