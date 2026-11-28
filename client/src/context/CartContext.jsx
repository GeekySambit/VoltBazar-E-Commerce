import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useStore } from './StoreContext.jsx';
import { useToast } from './ToastContext.jsx';

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

const KEY = 'voltbazaar-cart';

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    const items = Array.isArray(saved?.items)
      ? saved.items.filter((i) => /^[a-f0-9]{24}$/.test(i?.productId) && Number.isInteger(i.qty) && i.qty > 0 && i.qty <= 5)
      : [];
    return { items, coupon: typeof saved?.coupon === 'string' ? saved.coupon : '' };
  } catch {
    return { items: [], coupon: '' };
  }
}

export function CartProvider({ children }) {
  const { maxQtyPerItem } = useStore();
  const toast = useToast();
  const [cart, setCart] = useState(read);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(cart));
    } catch {
      // The cart still works for this visit if the browser blocks storage.
    }
  }, [cart]);

  useEffect(() => {
    const sync = (event) => {
      if (event.key !== KEY) return;
      const next = read();
      setCart((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const add = (product, qty = 1) => {
    const have = cart.items.find((i) => i.productId === product._id)?.qty || 0;
    const limit = Math.min(maxQtyPerItem, product.stock);
    if (have >= limit) {
      toast(`You can buy up to ${limit} of this item.`, 'error');
      return false;
    }
    const next = Math.min(limit, have + qty);
    setCart((c) => ({
      ...c,
      items: have
        ? c.items.map((i) => (i.productId === product._id ? { ...i, qty: next } : i))
        : [...c.items, { productId: product._id, qty: next }],
    }));
    toast('Added to cart.');
    return true;
  };

  const setQty = (productId, qty) =>
    setCart((c) => ({ ...c, items: c.items.map((i) => (i.productId === productId ? { ...i, qty } : i)) }));
  const remove = useCallback(
    (productId) => setCart((c) => ({ ...c, items: c.items.filter((i) => i.productId !== productId) })),
    [],
  );
  const setCoupon = (coupon) => setCart((c) => ({ ...c, coupon }));
  const clear = () => setCart({ items: [], coupon: '' });
  const count = cart.items.reduce((sum, i) => sum + i.qty, 0);

  return (
    <CartContext.Provider value={{ ...cart, count, add, setQty, remove, setCoupon, clear }}>{children}</CartContext.Provider>
  );
}
