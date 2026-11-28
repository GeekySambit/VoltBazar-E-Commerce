import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import ProductArt from '../components/ProductArt.jsx';
import { Spinner, ErrorBox, Empty, Totals, Price } from '../components/ui.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useTitle } from '../lib/hooks.js';
import { api } from '../lib/api.js';
import { inr } from '../lib/format.js';

// Asks the server to price the cart, and again whenever the cart changes.
export function useQuote() {
  const { items, coupon, remove } = useCart();
  const { user } = useAuth();
  const toast = useToast();
  const [state, setState] = useState({ quote: null, error: '', loading: true, key: '' });
  const [version, setVersion] = useState(0);
  const key = JSON.stringify([items, coupon, user?.id, version]);

  useEffect(() => {
    if (!items.length) return undefined;
    const controller = new AbortController();
    setState((s) => ({ ...s, error: '', loading: true }));
    api('/cart/quote', { method: 'POST', body: { items, coupon }, signal: controller.signal })
      .then((quote) => {
        if (quote.unavailable.length) {
          quote.unavailable.forEach(remove);
          toast('An item that is no longer sold was removed from your cart.', 'error');
        }
        setState({ quote, error: '', loading: false, key });
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ quote: null, error: error.message, loading: false, key });
      });
    return () => controller.abort();
  }, [key]);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  // While a newer quote is on the way, the old one is marked stale so it cannot be ordered.
  return { ...state, stale: state.loading || state.key !== key, refresh };
}

// Not a form of its own, because checkout places it inside the order form.
export function CouponBox({ quote }) {
  const { coupon, setCoupon } = useCart();
  const { coupons } = useStore();
  const [code, setCode] = useState(coupon);
  useEffect(() => {
    setCode(coupon);
  }, [coupon]);
  const apply = () => setCoupon(code.trim().toUpperCase());
  return (
    <div className="coupon-box">
      <div className="coupon-row">
        <input value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } }} placeholder="Coupon code" aria-label="Coupon code" maxLength={30} />
        <button type="button" className="btn btn-outline" onClick={apply}>Apply</button>
      </div>
      {coupon && quote?.couponError && <p className="error-text">{quote.couponError}</p>}
      {quote?.couponCode && <p className="saving">{quote.couponCode} applied. <button type="button" className="link" onClick={() => setCoupon('')}>Remove</button></p>}
      {!coupon && coupons.length > 0 && (
        <div className="chips">{coupons.map((c) => <button type="button" key={c.code} className="chip" title={c.description} onClick={() => setCoupon(c.code)}>{c.code}</button>)}</div>
      )}
    </div>
  );
}

export default function Cart() {
  const { items, setQty, remove } = useCart();
  const { shipping, maxQtyPerItem } = useStore();
  const { quote, error, stale, refresh } = useQuote();
  const navigate = useNavigate();
  useTitle('Cart');

  if (!items.length) return <div className="wrap page"><Empty title="Your cart is empty" to="/shop" action="Browse products">Items you add will wait here.</Empty></div>;
  if (error) return <div className="wrap page"><ErrorBox message={error} onRetry={refresh} /></div>;
  if (!quote) return <Spinner />;

  const lines = quote.items.filter((l) => items.some((i) => i.productId === l.product));
  const short = lines.some((l) => (items.find((i) => i.productId === l.product)?.qty || 0) > l.stock);
  const toFree = shipping.freeAbove - quote.subtotal;

  return (
    <div className="wrap page">
      <h1>Your cart</h1>
      <div className="checkout-grid">
        <div className="lines">
          {lines.map((line) => {
            const qty = items.find((i) => i.productId === line.product).qty;
            const max = Math.max(qty, Math.min(maxQtyPerItem, line.stock));
            return (
              <div className="line" key={line.product}>
                <Link to={`/product/${line.slug}`} className="line-art"><ProductArt product={line} /></Link>
                <div className="line-info">
                  <Link to={`/product/${line.slug}`}>{line.name}</Link>
                  <Price price={line.price} mrp={line.mrp} />
                  {qty > line.stock && <p className="error-text">{line.stock ? `Only ${line.stock} left. Lower the quantity.` : 'Out of stock. Remove it to continue.'}</p>}
                  <div className="line-actions">
                    <select value={qty} onChange={(e) => setQty(line.product, Number(e.target.value))} aria-label={`Quantity of ${line.name}`}>
                      {Array.from({ length: max }, (_, i) => <option key={i} value={i + 1}>Qty {i + 1}</option>)}
                    </select>
                    <button className="link" onClick={() => remove(line.product)}>Remove</button>
                  </div>
                </div>
                <strong className="line-total">{inr(line.price * qty)}</strong>
              </div>
            );
          })}
        </div>
        <aside className="panel summary">
          <h2>Order summary</h2>
          <CouponBox quote={quote} />
          <Totals data={quote} />
          {toFree > 0 && <p className="muted small">Add {inr(toFree)} more for free delivery.</p>}
          <button className="btn btn-block" disabled={stale || short} onClick={() => navigate('/checkout')}>Continue to checkout</button>
        </aside>
      </div>
    </div>
  );
}
