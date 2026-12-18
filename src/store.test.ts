import { describe, expect, it } from 'vitest';
import { cartTotals, deliveryFee } from './store.ts';
import { PRODUCTS, TRY_ON_PRODUCTS } from './data/catalog.ts';

describe('catalog', () => {
  it('has the 20 specified products with unique ids', () => {
    expect(PRODUCTS).toHaveLength(20);
    expect(new Set(PRODUCTS.map((p) => p.id)).size).toBe(20);
  });
  it('supports try-on for upper-body garments only (at least six)', () => {
    expect(TRY_ON_PRODUCTS.length).toBeGreaterThanOrEqual(6);
    expect(TRY_ON_PRODUCTS.every((p) => !['jeans', 'trousers', 'dresses'].includes(p.category))).toBe(true);
  });
});

describe('cart totals', () => {
  it('adds fictional delivery by governorate and is free over $100', () => {
    const line = (id: string, qty: number) => ({ key: id, id, color: 'x', size: 'M', qty });
    expect(cartTotals([line('essential-white-tee', 1)], 'Beirut')).toMatchObject({ subtotal: 25, delivery: 3, total: 28 });
    expect(cartTotals([line('essential-white-tee', 1)], 'Akkar').delivery).toBe(5);
    expect(cartTotals([line('olive-utility-jacket', 2)], 'Akkar')).toMatchObject({ subtotal: 170, delivery: 0, total: 170 });
    expect(cartTotals([])).toMatchObject({ total: 0, count: 0 });
    expect(deliveryFee('Mount Lebanon')).toBe(4);
  });
});
