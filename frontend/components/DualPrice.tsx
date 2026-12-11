"use client";

import { formatUsd, formatVes, parsePrice } from "@/lib/currency";

type Props = {
  priceUsd: unknown;
  rate: number | null;
  quantity?: number;
  className?: string;
  compact?: boolean;
};

/** Muestra precio en USD y VES (tasa BCV) a la vez */
export default function DualPrice({
  priceUsd,
  rate,
  quantity = 1,
  className = "",
  compact = false,
}: Props) {
  const unit = parsePrice(priceUsd);
  const total = unit * quantity;
  const ves = rate && rate > 0 ? formatVes(total, rate) : null;

  if (compact) {
    return (
      <span className={className}>
        <span className="text-brand-green font-bold">${formatUsd(total)}</span>
        {ves && <span className="text-gray-400 text-xs ml-1">/ Bs. {ves}</span>}
      </span>
    );
  }

  return (
    <div className={className}>
      <div className="text-brand-green font-black leading-tight">
        ${formatUsd(total)} <span className="text-sm font-semibold text-gray-400">USD</span>
      </div>
      {ves ? (
        <div className="text-gray-300 text-sm mt-0.5">
          Bs. {ves}
          <span className="text-gray-500 text-xs ml-1">BCV</span>
        </div>
      ) : (
        <div className="text-gray-500 text-xs mt-0.5">Tasa BCV no disponible</div>
      )}
    </div>
  );
}
