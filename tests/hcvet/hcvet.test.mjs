import assert from "node:assert/strict";
import test from "node:test";
import {
  decisionesAEnviar,
  decisionesIniciales,
  describirEstado,
  describirMascota,
  motivoMascotasHcvet,
} from "../../lib/hcvet.ts";

// ── Mascotas (feature 0030) ──
const mascota = (hcvet = null, puede_registrar = true) => ({ pet_id: "p1", nombre: "Toby", especie: "dog", hcvet, puede_registrar });
const vinculo = (estado, extra = {}) => ({
  estado, motivo: null, hcvet_mascota_id: estado === "sincronizado" ? 321 : null, origen: "paku", provisional: false,
  sincronizado_en: null, operaciones_pendientes: 0, diferencias: [], ...extra,
});

test("mascota sin registrar ofrece registrarla solo si se puede", () => {
  assert.equal(describirMascota(mascota()).accion, "registrar");
  assert.equal(describirMascota(mascota(null, false)).accion, null);
});

test("lo pendiente nunca se muestra como registrado", () => {
  const d = describirMascota(mascota(vinculo("pendiente")));
  assert.equal(d.tono, "pendiente");
  assert.equal(d.accion, null);
  assert.doesNotMatch(d.texto, /^Registrada/);
});

test("registrada: provisional, diferencias con HCVet y desvincular", () => {
  const d = describirMascota(mascota(vinculo("sincronizado", { provisional: true, diferencias: ["nombre"] })));
  assert.equal(d.accion, "desvincular");
  assert.match(d.texto, /provisional/);
  assert.match(d.texto, /nombre/);
});

test("posible duplicado invita a vincular y permite reintentar", () => {
  const d = describirMascota(mascota(vinculo("conflicto", { motivo: "POSIBLE_DUPLICADO" })));
  assert.equal(d.accion, "reintentar");
  assert.match(d.texto, /vincúlala/);
});

test("motivo de no consultar HCVet", () => {
  assert.equal(motivoMascotasHcvet(null), null);
  assert.match(motivoMascotasHcvet("HCVET_NO_DISPONIBLE"), /no se ven afectadas/);
});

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
