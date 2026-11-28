import assert from "node:assert/strict";
import test from "node:test";
import {
  esDniValido,
  formatearEspera,
  interpretarErrorDni,
  limpiarEntradaDni,
  necesitaRegularizarDni,
  normalizarDni,
  reintentarEnDe,
} from "../../lib/dni.ts";

test("valida 8 dígitos, ignorando espacios", () => {
  assert.equal(esDniValido("12345678"), true);
  assert.equal(esDniValido(" 1234 5678 "), true);
  for (const valor of ["", "1234567", "123456789", "1234567A", null, undefined]) {
    assert.equal(esDniValido(valor), false, String(valor));
  }
  assert.equal(normalizarDni(" 12 345 678 "), "12345678");
});

test("el input solo acepta dígitos, máximo 8", () => {
  assert.equal(limpiarEntradaDni("12.345-678 9"), "12345678");
  assert.equal(limpiarEntradaDni("abc"), "");
});

test("el 429 conserva la espera de Retry-After", () => {
  const r = interpretarErrorDni({ status: 429, code: "DNI_LOOKUP_RATE_LIMITED", detail: { retry_after: 42 } });
  assert.equal(r.tipo, "limite");
  assert.equal(r.reintentarEn, 42);
  assert.match(r.mensaje, /42 s/);
  assert.equal(reintentarEnDe({ retry_after: "90" }), 90);
  assert.equal(reintentarEnDe({}), 60);
  assert.equal(reintentarEnDe(null), 60);
});

test("traduce los demás errores sin bloquear el registro", () => {
  assert.equal(interpretarErrorDni({ status: 404, code: "DNI_NOT_FOUND" }).tipo, "no_encontrado");
  assert.equal(interpretarErrorDni({ status: 503, code: "DNI_LOOKUP_UNAVAILABLE" }).tipo, "no_disponible");
  assert.equal(interpretarErrorDni({ status: 401, code: "x" }).tipo, "sesion");
  assert.equal(interpretarErrorDni({ status: 500, code: "x" }).tipo, "otro");
});

test("formatea la espera", () => {
  assert.equal(formatearEspera(30), "30 s");
  assert.equal(formatearEspera(61), "2 min");
  assert.equal(formatearEspera(7200), "2 h");
});

test("solo los clientes sin DNI deben regularizar", () => {
  assert.equal(necesitaRegularizarDni({ role: "user", dni: null }), true);
  assert.equal(necesitaRegularizarDni({ role: "user", dni: "12345678" }), false);
  assert.equal(necesitaRegularizarDni({ role: "user", dni: "12345678", missing_profile_fields: ["dni"] }), true);
  assert.equal(necesitaRegularizarDni({ role: "groomer", dni: null }), false);
  assert.equal(necesitaRegularizarDni(null), false);
});
