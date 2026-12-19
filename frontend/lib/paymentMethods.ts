/** Tipos de métodos de pago (datos vienen del backend). */

export type PaymentMethodId = "PAGO_MOVIL" | "TRANSFERENCIA" | "ZELLE" | "BINANCE";

export type PaymentMethodFromApi = {
  id: number;
  method_type: PaymentMethodId | string;
  method_type_label?: string;
  currency: "USD" | "VES";
  label: string;
  is_active: boolean;
  instruction_lines?: string[];
  reference_hint?: string;
  qr_image_url?: string | null;
  bank_name?: string;
  account_number?: string;
  account_holder?: string;
  document_id?: string;
  phone?: string;
  email?: string;
  extra_instructions?: string;
};

export function methodsForCurrency(
  methods: PaymentMethodFromApi[],
  currency: "USD" | "VES"
): PaymentMethodFromApi[] {
  return methods.filter((m) => m.currency === currency && m.is_active !== false);
}

export function findMethod(
  methods: PaymentMethodFromApi[],
  methodType: string,
  currency?: "USD" | "VES"
): PaymentMethodFromApi | undefined {
  return methods.find(
    (m) =>
      m.method_type === methodType &&
      (currency ? m.currency === currency : true) &&
      m.is_active !== false
  );
}
