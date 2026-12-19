"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2, XCircle, Info, X } from "lucide-react";

type ToastKind = "success" | "error" | "info";

type ToastItem = {
  id: number;
  kind: ToastKind;
  title?: string;
  message: string;
};

type ToastContextValue = {
  push: (kind: ToastKind, message: string, title?: string) => void;
  success: (message: string, title?: string) => void;
  error: (message: string, title?: string) => void;
  info: (message: string, title?: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

let toastId = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const remove = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback((kind: ToastKind, message: string, title?: string) => {
    const id = ++toastId;
    setItems((prev) => [...prev, { id, kind, message, title }]);
    window.setTimeout(() => remove(id), 4500);
  }, [remove]);

  const value = useMemo(
    () => ({
      push,
      success: (message: string, title?: string) => push("success", message, title),
      error: (message: string, title?: string) => push("error", message, title),
      info: (message: string, title?: string) => push("info", message, title),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="fixed top-4 right-4 z-[100] flex flex-col gap-2 w-[min(100%-2rem,22rem)] pointer-events-none"
        aria-live="polite"
      >
        {items.map((t) => (
          <ToastCard key={t.id} item={t} onClose={() => remove(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastCard({ item, onClose }: { item: ToastItem; onClose: () => void }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShow(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const icon =
    item.kind === "success" ? (
      <CheckCircle2 className="text-brand-green shrink-0" size={20} />
    ) : item.kind === "error" ? (
      <XCircle className="text-red-400 shrink-0" size={20} />
    ) : (
      <Info className="text-sky-400 shrink-0" size={20} />
    );

  const border =
    item.kind === "success"
      ? "border-brand-green/40"
      : item.kind === "error"
        ? "border-red-400/40"
        : "border-sky-400/40";

  return (
    <div
      className={`pointer-events-auto rounded-xl border ${border} bg-brand-card/95 backdrop-blur shadow-lg shadow-black/40 px-4 py-3 flex gap-3 items-start transition-all duration-300 ease-out ${
        show ? "opacity-100 translate-x-0" : "opacity-0 translate-x-6"
      }`}
      role="status"
    >
      {icon}
      <div className="min-w-0 flex-1">
        {item.title && <p className="text-sm font-semibold text-white">{item.title}</p>}
        <p className="text-sm text-gray-300 break-words">{item.message}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="text-gray-500 hover:text-white shrink-0"
        aria-label="Cerrar"
      >
        <X size={16} />
      </button>
    </div>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    // Fallback si se usa fuera del provider
    return {
      push: (_k: ToastKind, m: string) => window.alert(m),
      success: (m: string) => window.alert(m),
      error: (m: string) => window.alert(m),
      info: (m: string) => window.alert(m),
    } as ToastContextValue;
  }
  return ctx;
}
