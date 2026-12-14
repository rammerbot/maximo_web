"use client";

import { useEffect } from "react";
import { useRateStore } from "@/store/rate";

/**
 * Tasa BCV compartida (una sola request para toda la app).
 * Evita 429 cuando hay muchas ProductCard montadas.
 */
export function useExchangeRate() {
  const rate = useRateStore((s) => s.rate);
  const effectiveDate = useRateStore((s) => s.effectiveDate);
  const loading = useRateStore((s) => s.loading);
  const error = useRateStore((s) => s.error);
  const ensure = useRateStore((s) => s.ensure);

  useEffect(() => {
    void ensure(false);
  }, [ensure]);

  return { rate, effectiveDate, loading, error, refresh: () => ensure(true) };
}
