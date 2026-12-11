/** Utilidades de precio USD / VES */

export function parsePrice(value: unknown): number {
  if (value == null || value === "") return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const n = parseFloat(String(value).replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export function formatUsd(value: unknown): string {
  return parsePrice(value).toFixed(2);
}

export function formatVes(valueUsd: unknown, rate: number): string {
  const usd = parsePrice(valueUsd);
  if (!rate || rate <= 0) return "—";
  return (usd * rate).toLocaleString("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export type DualPriceProps = {
  priceUsd: unknown;
  rate: number | null;
  className?: string;
  size?: "sm" | "md" | "lg";
};
