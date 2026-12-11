"use client";

import { useEffect, useState } from "react";
import { getCurrentRate } from "@/lib/api";
import { parsePrice } from "@/lib/currency";

export function useExchangeRate() {
  const [rate, setRate] = useState<number | null>(null);
  const [effectiveDate, setEffectiveDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getCurrentRate()
      .then((r) => {
        if (cancelled) return;
        setRate(parsePrice(r.data.ves_per_unit));
        setEffectiveDate(r.data.effective_date || null);
      })
      .catch(() => {
        if (!cancelled) setRate(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { rate, effectiveDate, loading };
}
