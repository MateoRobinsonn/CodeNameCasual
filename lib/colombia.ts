// Colombia's 32 departments plus the capital district. Shipping rates are
// keyed by these exact strings (see shipping_rates in migration 0003), so
// don't rename an entry without migrating existing rate rows.
export const DEPARTMENTS = [
  "Amazonas",
  "Antioquia",
  "Arauca",
  "Archipiélago de San Andrés, Providencia y Santa Catalina",
  "Atlántico",
  "Bogotá D.C.",
  "Bolívar",
  "Boyacá",
  "Caldas",
  "Caquetá",
  "Casanare",
  "Cauca",
  "Cesar",
  "Chocó",
  "Córdoba",
  "Cundinamarca",
  "Guainía",
  "Guaviare",
  "Huila",
  "La Guajira",
  "Magdalena",
  "Meta",
  "Nariño",
  "Norte de Santander",
  "Putumayo",
  "Quindío",
  "Risaralda",
  "Santander",
  "Sucre",
  "Tolima",
  "Valle del Cauca",
  "Vaupés",
  "Vichada",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export function isDepartment(value: string): value is Department {
  return (DEPARTMENTS as readonly string[]).includes(value);
}

/** The shipping_rates row that applies to every department without its own. */
export const DEFAULT_RATE_KEY = "*";

export function shippingRateFor(
  department: string,
  rates: { department: string; rate_cop_minor: number }[],
): number | null {
  const specific = rates.find((r) => r.department === department);
  if (specific) return specific.rate_cop_minor;
  return rates.find((r) => r.department === DEFAULT_RATE_KEY)?.rate_cop_minor ?? null;
}
