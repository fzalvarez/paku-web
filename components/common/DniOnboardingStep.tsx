"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { DniLookupField } from "@/components/account/DniLookupField";
import { useAuthContext } from "@/contexts/AuthContext";
import { ApiCallError } from "@/lib/api/client";
import { usersService } from "@/lib/api/users";
import { esDniValido, normalizarDni } from "@/lib/dni";
import type { UserProfile } from "@/types/auth";

/**
 * Paso del onboarding que ya corre con sesión (feature 0027 de paku-backend):
 *
 * - Registro con correo: el DNI ya se envió; aquí se consulta para guardar los nombres legales.
 * - Google (perfil incompleto): pide teléfono, sexo, fecha de nacimiento y DNI (PUT /users/me/complete).
 * - Cliente existente sin DNI (regularización): pide el DNI (PUT /users/me).
 *
 * Guardar el DNI después de consultarlo hace que el backend guarde los nombres legales. El nombre visible no cambia.
 * Mientras el backend no exija el DNI (DNI_OBLIGATORIO apagado) se puede dejar para después.
 */
export function DniOnboardingStep({ usuario, onListo }: { usuario: UserProfile; onListo: () => void }) {
  const { refreshUser } = useAuthContext();
  const perfilIncompleto = !usuario.profile_completed;
  const [dni, setDni] = useState(usuario.dni ?? "");
  const [phone, setPhone] = useState(usuario.phone ?? "");
  const [sex, setSex] = useState<"male" | "female">(usuario.sex ?? "male");
  const [birthDate, setBirthDate] = useState(usuario.birth_date ?? "");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dniListo = esDniValido(dni);
  const datosListos = !perfilIncompleto || (phone.trim() && birthDate);
  const exigeDni = (usuario.missing_profile_fields ?? []).includes("dni");

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!dniListo || !datosListos) return;
    setGuardando(true);
    setError(null);
    try {
      if (perfilIncompleto) {
        await usersService.completeProfile({ phone: phone.trim(), sex, birth_date: birthDate, dni: normalizarDni(dni) });
      } else {
        await usersService.updateMe({ dni: normalizarDni(dni) });
      }
      await refreshUser();
      onListo();
    } catch (err) {
      setError(err instanceof ApiCallError ? err.message : "No pudimos guardar tus datos. Intenta de nuevo.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {perfilIncompleto
          ? "Completa tus datos para poder reservar. Con tu DNI traemos tus nombres oficiales; tu nombre visible no cambia."
          : "Confirma tu DNI. Con la consulta traemos tus nombres oficiales; tu nombre visible no cambia."}
      </p>

      {perfilIncompleto && (
        <>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="onb-phone">Teléfono</Label>
            <Input id="onb-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="onb-birth">Fecha de nacimiento</Label>
              <Input id="onb-birth" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="onb-sex">Sexo</Label>
              <NativeSelect id="onb-sex" value={sex} onChange={(e) => setSex(e.target.value as "male" | "female")}>
                <option value="male">Masculino</option>
                <option value="female">Femenino</option>
              </NativeSelect>
            </div>
          </div>
        </>
      )}

      <DniLookupField
        value={dni}
        onChange={setDni}
        puedeConsultar
        required
        legalesGuardados={
          usuario.dni && usuario.legal_first_name && usuario.legal_last_name
            ? { dni: usuario.dni, nombres: usuario.legal_first_name, apellidos: usuario.legal_last_name }
            : null
        }
      />

      {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

      <Button type="submit" className="w-full" disabled={guardando || !dniListo || !datosListos}>
        {guardando && <Loader2 className="mr-2 size-4 animate-spin" />}
        Guardar y continuar
      </Button>
      {!exigeDni && (
        <Button type="button" variant="ghost" className="w-full" onClick={onListo} disabled={guardando}>
          Hacerlo después
        </Button>
      )}
    </form>
  );
}

/**
 * ¿Mostrar el paso de DNI tras entrar? Solo clientes (rol user):
 * - recién registrados con correo sin nombres legales (para consultar el DNI que acaban de escribir);
 * - con perfil incompleto (Google) o sin DNI (regularización de cuentas existentes).
 * Un cliente con DNI y perfil completo no lo ve en cada inicio de sesión.
 */
export function debeMostrarPasoDni(usuario: UserProfile | null, trasRegistro = false): usuario is UserProfile {
  if (!usuario || usuario.role !== "user") return false;
  if (trasRegistro && !usuario.legal_first_name) return true;
  return !usuario.profile_completed || !usuario.dni || (usuario.missing_profile_fields ?? []).includes("dni");
}
