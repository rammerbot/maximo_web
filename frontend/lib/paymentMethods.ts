/** Métodos de pago e instrucciones de cuenta (editar datos reales de la tienda). */

export type PaymentMethodId = "PAGO_MOVIL" | "TRANSFERENCIA" | "ZELLE" | "BINANCE";

export type PaymentMethod = {
  id: PaymentMethodId;
  label: string;
  currencies: Array<"USD" | "VES">;
  /** Datos a mostrar según moneda seleccionada */
  accounts: {
    USD?: { lines: string[] };
    VES?: { lines: string[] };
  };
  referenceHint: string;
};

export const PAYMENT_METHODS: PaymentMethod[] = [
  {
    id: "PAGO_MOVIL",
    label: "Pago móvil",
    currencies: ["VES"],
    accounts: {
      VES: {
        lines: [
          "Banco: Banesco",
          "Teléfono: 0412-0000000",
          "Cédula / RIF: V-00.000.000",
          "A nombre de: Inversiones Maximiliano",
        ],
      },
    },
    referenceHint: "Número de referencia del pago móvil",
  },
  {
    id: "TRANSFERENCIA",
    label: "Transferencia bancaria",
    currencies: ["VES", "USD"],
    accounts: {
      VES: {
        lines: [
          "Banco: Banesco",
          "Cuenta corriente: 0134-0000-00-0000000000",
          "RIF: J-00000000-0",
          "A nombre de: Inversiones Maximiliano",
        ],
      },
      USD: {
        lines: [
          "Banco: (cuenta en divisas)",
          "Cuenta: 0000-0000-00-0000000000",
          "A nombre de: Inversiones Maximiliano",
        ],
      },
    },
    referenceHint: "Número de referencia de la transferencia",
  },
  {
    id: "ZELLE",
    label: "Zelle",
    currencies: ["USD"],
    accounts: {
      USD: {
        lines: [
          "Correo Zelle: pagos@maximiliano2024.com",
          "Nombre: Inversiones Maximiliano",
        ],
      },
    },
    referenceHint: "Confirmación o ID de la transacción Zelle",
  },
  {
    id: "BINANCE",
    label: "Binance (USDT)",
    currencies: ["USD"],
    accounts: {
      USD: {
        lines: [
          "Red: TRC20 (o la indicada por la tienda)",
          "Wallet / UID: PEGAR_DIRECCION_O_UID",
          "Moneda: USDT",
        ],
      },
    },
    referenceHint: "ID de la transacción en Binance (TxID)",
  },
];

export function getPaymentMethod(id: string | null | undefined): PaymentMethod | undefined {
  return PAYMENT_METHODS.find((m) => m.id === id);
}

export function methodsForCurrency(currency: "USD" | "VES"): PaymentMethod[] {
  return PAYMENT_METHODS.filter((m) => m.currencies.includes(currency));
}
