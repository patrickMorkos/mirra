// Cart and wishlist live in localStorage (no photos, no personal data).
// Checkout details stay in memory only and are discarded after the demo.
import { useSyncExternalStore } from 'react';
import { getProduct } from './data/catalog.ts';

export interface CartLine { key: string; id: string; color: string; size: string; qty: number }
interface State { cart: CartLine[]; wishlist: string[] }

const KEY = 'mirra.v1';
function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '');
    if (Array.isArray(s.cart) && Array.isArray(s.wishlist)) {
      return { cart: s.cart.filter((l: CartLine) => getProduct(l.id)), wishlist: s.wishlist.filter((id: string) => getProduct(id)) };
    }
  } catch { /* empty or unavailable storage */ }
  return { cart: [], wishlist: [] };
}

let state = load();
const subs = new Set<() => void>();
function set(next: State) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage may be blocked; keep in memory */ }
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useStore = () => useSyncExternalStore(subscribe, () => state);

export const actions = {
  add(id: string, color: string, size: string, qty = 1) {
    const key = `${id}|${color}|${size}`;
    const ex = state.cart.find((l) => l.key === key);
    set({ ...state, cart: ex ? state.cart.map((l) => (l.key === key ? { ...l, qty: Math.min(10, l.qty + qty) } : l)) : [...state.cart, { key, id, color, size, qty }] });
  },
  setQty(key: string, qty: number) {
    set({ ...state, cart: qty <= 0 ? state.cart.filter((l) => l.key !== key) : state.cart.map((l) => (l.key === key ? { ...l, qty: Math.min(10, qty) } : l)) });
  },
  remove(key: string) { set({ ...state, cart: state.cart.filter((l) => l.key !== key) }); },
  clearCart() { set({ ...state, cart: [] }); },
  toggleWish(id: string) {
    set({ ...state, wishlist: state.wishlist.includes(id) ? state.wishlist.filter((w) => w !== id) : [...state.wishlist, id] });
  },
};

export function cartTotals(cart: CartLine[], governorate?: string) {
  const subtotal = cart.reduce((s, l) => s + (getProduct(l.id)?.price ?? 0) * l.qty, 0);
  const count = cart.reduce((s, l) => s + l.qty, 0);
  const delivery = !cart.length ? 0 : subtotal >= 100 ? 0 : deliveryFee(governorate);
  return { subtotal, count, delivery, total: subtotal + delivery };
}

/** Fictional delivery fees (USD). */
export const GOVERNORATES = ['Beirut', 'Mount Lebanon', 'North Lebanon', 'Akkar', 'Beqaa', 'Baalbek-Hermel', 'South Lebanon', 'Nabatieh'];
export function deliveryFee(g?: string) {
  if (g === 'Beirut') return 3;
  if (g === 'Mount Lebanon') return 4;
  return 5;
}

export const money = (n: number) => `$${n.toFixed(n % 1 ? 2 : 0)}`;

/** In-memory only: the last simulated order, cleared when viewed and left. */
export let lastOrder: { number: string; total: number; items: number; city: string } | null = null;
export const setLastOrder = (o: typeof lastOrder) => { lastOrder = o; };
