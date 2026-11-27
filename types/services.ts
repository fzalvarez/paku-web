/**
 * Tipos del catálogo de servicios — alineados con endpoints reales:
 *   GET /store/categories
 *   GET /store/categories/{slug}/products
 *   GET /store/products/{id}
 */

// ── Categoría ──────────────────────────────────────────────────────────────────

export interface ServiceCategoryOut {
  id: string;
  name: string;
  slug: string;
  species: "dog" | "cat" | null;
  is_active: boolean;
}

// ── Addon (viene en available_addons de GET /store/products/{id}) ──────────────

export interface ServiceAddon {
  id: string;
  product_id: string;
  name: string;
  description?: string | null;
  species: "dog" | "cat";
  allowed_breeds: string[] | null;
  is_active: boolean;
  /** Precio para la mascota (ej. 15.00). Null si no aplica o no tiene precio. */
  price: number | null;
  currency: string;
  /** Código del adicional (ADD_CORTE_EST…). */
  code?: string | null;
  /** Códigos que no se pueden combinar con este (paku-backend C-53). */
  incompatible_with?: string[];
  /** Con mascota: false si algún insumo (junto con su servicio) no alcanza (paku-backend C-57). */
  stock_available?: boolean;
  /** «Falta Shampoo» (uso interno; al cliente se le dice «No disponible por ahora»). */
  stock_message?: string | null;
}

// ── Producto — respuesta de GET /store/categories/{slug}/products ──────────────

export interface ServiceOut {
  id: string;
  category_id: string;
  name: string;
  description?: string | null;
  species: "dog" | "cat";
  allowed_breeds: string[] | null;
  is_active: boolean;
  /** Precio para la mascota (ej. 65.00). Null si la mascota no tiene peso o no hay regla de precio. */
  price: number | null;
  currency: string;
  /** Solo presente en GET /store/products/{id} */
  available_addons?: ServiceAddon[];
  /** Con mascota: false si algún insumo de su receta no alcanza (paku-backend C-57). */
  stock_available?: boolean;
  stock_message?: string | null;
}

/** Se puede vender: el backend no lo marcó sin insumos (sin el campo, se asume disponible). */
export const inStock = (item: { stock_available?: boolean }) => item.stock_available !== false;

// ── Helper ─────────────────────────────────────────────────────────────────────

/** Formatea un monto que calculó el backend: 65 → "S/ 65.00" */
export function formatPrice(amount: number, currency = "PEN"): string {
  const symbol = currency === "PEN" ? "S/" : currency;
  return `${symbol} ${Number(amount).toFixed(2)}`;
}
