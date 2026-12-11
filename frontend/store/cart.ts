"use client";

import { create } from "zustand";
import type { Cart } from "@/types";
import { getCart, addToCart, updateCartItem, clearCart } from "@/lib/api";

interface CartState {
  cart: Cart | null;
  loading: boolean;
  fetchCart: () => Promise<void>;
  addItem: (productId: number, quantity: number) => Promise<void>;
  updateItem: (itemId: number, quantity: number) => Promise<void>;
  clear: () => Promise<void>;
}

export const useCartStore = create<CartState>((set) => ({
  cart: null,
  loading: false,

  fetchCart: async () => {
    set({ loading: true });
    try {
      const { data } = await getCart();
      set({ cart: data, loading: false });
    } catch {
      set({ cart: null, loading: false });
    }
  },

  addItem: async (productId, quantity) => {
    const { data } = await addToCart(productId, quantity);
    set({ cart: data });
  },

  updateItem: async (itemId, quantity) => {
    const { data } = await updateCartItem(itemId, quantity);
    set({ cart: data });
  },

  clear: async () => {
    await clearCart();
    set({ cart: null });
  },
}));
