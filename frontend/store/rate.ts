"use client";

import { create } from "zustand";
import { getCurrentRate } from "@/lib/api";
import { parsePrice } from "@/lib/currency";

type RateState = {
  rate: number | null;
  effectiveDate: string | null;
  loading: boolean;
  error: string | null;
  fetchedAt: number | null;
  /** Una sola petición compartida; reutiliza cache ~5 min */
  ensure: (force?: boolean) => Promise<void>;
};

let inflight: Promise<void> | null = null;
const CACHE_MS = 5 * 60 * 1000;

export const useRateStore = create<RateState>((set, get) => ({
  rate: null,
  effectiveDate: null,
  loading: false,
  error: null,
  fetchedAt: null,

  ensure: async (force = false) => {
    const { fetchedAt, rate } = get();
    if (!force && rate != null && fetchedAt && Date.now() - fetchedAt < CACHE_MS) {
      return;
    }
    if (inflight) {
      await inflight;
      return;
    }
    set({ loading: true, error: null });
    inflight = (async () => {
      try {
        const { data } = await getCurrentRate(force);
        set({
          rate: parsePrice(data.ves_per_unit),
          effectiveDate: data.effective_date || null,
          fetchedAt: Date.now(),
          loading: false,
          error: null,
        });
      } catch (e: unknown) {
        const msg =
          e && typeof e === "object" && "message" in e
            ? String((e as { message?: string }).message)
            : "No se pudo cargar la tasa BCV";
        set({ loading: false, error: msg });
      } finally {
        inflight = null;
      }
    })();
    await inflight;
  },
}));
