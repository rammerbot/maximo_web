"use client";

import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";

export type ConfirmModalProps = {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  /** Campo opcional de texto (motivo, guía, etc.) */
  inputLabel?: string;
  inputPlaceholder?: string;
  inputRequired?: boolean;
  inputDefault?: string;
  inputType?: "text" | "datetime-local";
  onConfirm: (inputValue?: string) => void | Promise<void>;
  onCancel: () => void;
  children?: ReactNode;
};

export default function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  danger,
  inputLabel,
  inputPlaceholder,
  inputRequired,
  inputDefault = "",
  inputType = "text",
  onConfirm,
  onCancel,
  children,
}: ConfirmModalProps) {
  const [value, setValue] = useState(inputDefault);
  const [busy, setBusy] = useState(false);
  const [localErr, setLocalErr] = useState("");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) {
      setValue(inputDefault);
      setLocalErr("");
      setBusy(false);
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
    setVisible(false);
  }, [open, inputDefault]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const handleConfirm = async () => {
    if (inputRequired && inputLabel && !value.trim()) {
      setLocalErr("Este campo es obligatorio");
      return;
    }
    setBusy(true);
    setLocalErr("");
    try {
      await onConfirm(inputLabel ? value.trim() : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[90] flex items-center justify-center p-4 transition-colors duration-200 ${
        visible ? "bg-black/70" : "bg-black/0"
      }`}
      onClick={() => {
        if (!busy) onCancel();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div
        className={`w-full max-w-md rounded-2xl border border-brand-border bg-brand-card shadow-2xl shadow-black/50 p-5 space-y-4 transition-all duration-200 ease-out ${
          visible ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-2"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="confirm-modal-title" className="text-lg font-bold text-white">
              {title}
            </h2>
            {description && <p className="text-sm text-gray-400 mt-1">{description}</p>}
          </div>
          <button
            type="button"
            className="text-gray-500 hover:text-white"
            onClick={onCancel}
            disabled={busy}
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        {children}

        {inputLabel && (
          <div>
            <label className="block text-xs text-gray-400 mb-1">{inputLabel}</label>
            <input
              type={inputType}
              className="input-field"
              value={value}
              placeholder={inputPlaceholder}
              onChange={(e) => setValue(e.target.value)}
              autoFocus
              disabled={busy}
            />
            {localErr && <p className="text-xs text-red-400 mt-1">{localErr}</p>}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button
            type="button"
            className="btn-outline text-sm py-2 px-4"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`text-sm py-2 px-4 rounded-lg font-semibold ${
              danger
                ? "bg-red-500/90 hover:bg-red-500 text-white"
                : "btn-primary"
            }`}
            onClick={handleConfirm}
            disabled={busy}
          >
            {busy ? "Procesando…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
