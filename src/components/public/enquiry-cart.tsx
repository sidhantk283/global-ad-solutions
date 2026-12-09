"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { syncCartItems } from "@/lib/cart";

export interface CartItem {
  id: string;
  code: string;
  name: string;
  location: string;
  width_ft: number;
  height_ft: number;
  area_sqft: number;
  monthlyRate: number;
  photo?: string;
}

interface CartContextValue {
  items: CartItem[];
  /** True once the saved cart has been read from localStorage. */
  loaded: boolean;
  has: (id: string) => boolean;
  add: (item: CartItem) => void;
  remove: (id: string) => void;
  toggle: (item: CartItem) => void;
  clear: () => void;
  sync: (current: Record<string, CartItem>) => void;
}

const STORAGE_KEY = "gas-enquiry-cart";
const CartContext = createContext<CartContextValue | null>(null);

export function EnquiryCartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from localStorage after mount
      if (raw) setItems(JSON.parse(raw));
    } catch {
      /* ignore corrupt storage */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, loaded]);

  const has = useCallback((id: string) => items.some((i) => i.id === id), [items]);
  const add = useCallback((item: CartItem) => setItems((prev) => (prev.some((i) => i.id === item.id) ? prev : [...prev, item])), []);
  const remove = useCallback((id: string) => setItems((prev) => prev.filter((i) => i.id !== id)), []);
  const toggle = useCallback(
    (item: CartItem) =>
      setItems((prev) => (prev.some((i) => i.id === item.id) ? prev.filter((i) => i.id !== item.id) : [...prev, item])),
    [],
  );
  const clear = useCallback(() => setItems([]), []);
  const sync = useCallback((current: Record<string, CartItem>) => setItems((prev) => syncCartItems(prev, current)), []);

  const value = useMemo(
    () => ({ items, loaded, has, add, remove, toggle, clear, sync }),
    [items, loaded, has, add, remove, toggle, clear, sync],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useEnquiryCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useEnquiryCart must be used inside EnquiryCartProvider");
  return ctx;
}
