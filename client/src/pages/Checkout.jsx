import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import AddressFields, { AddressText, emptyAddress } from '../components/AddressFields.jsx';
import { Spinner, ErrorBox, Totals } from '../components/ui.jsx';
import { useQuote, CouponBox } from './Cart.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useTitle } from '../lib/hooks.js';
import { api } from '../lib/api.js';
import { payOnline } from '../lib/pay.js';
import { inr } from '../lib/format.js';

export default function Checkout() {
  const { user, setUser } = useAuth();
  const { items, clear } = useCart();
  const { store, codLimit } = useStore();
  const { quote, error, stale, refresh } = useQuote();
  const toast = useToast();
  const navigate = useNavigate();
  const placed = useRef(false);
  const [selected, setSelected] = useState(user.addresses[0]?._id || 'new');
  const [address, setAddress] = useState(() => emptyAddress(user));
  const [save, setSave] = useState(true);
  const [method, setMethod] = useState('');
  const [busy, setBusy] = useState(false);
  useTitle('Checkout');

  const allowed = quote?.paymentMethods;
  useEffect(() => {
    if (allowed && !allowed[method]) setMethod(allowed.razorpay ? 'razorpay' : allowed.cod ? 'cod' : '');
  }, [allowed?.cod, allowed?.razorpay, method]);

  if (!items.length) return placed.current ? <Spinner /> : <Navigate to="/cart" replace />;
  if (error) return <div className="wrap page"><ErrorBox message={error} onRetry={refresh} /></div>;
  if (!quote) return <Spinner />;

  const submit = async (e) => {
    e.preventDefault();
    const chosen = selected === 'new' ? address : user.addresses.find((a) => a._id === selected);
    if (!chosen) {
      toast('Choose a delivery address.', 'error');
      return;
    }
    setBusy(true);
    try {
      const { order, payment } = await api('/orders', {
        method: 'POST',
        body: { items, coupon: quote.couponCode, address: chosen, paymentMethod: method, expectedTotal: quote.total, saveAddress: selected === 'new' && save },
      });
      placed.current = true;
      if (selected === 'new' && save) api('/auth/me').then((d) => setUser(d.user)).catch(() => {});
      let paid = null;
      if (payment) {
        try {
          paid = await payOnline({ order, payment, user, storeName: store.name });
          if (!paid) toast('Payment not completed. You can pay from this page within 30 minutes.', 'error');
        } catch (payError) {
          toast(payError.message, 'error');
        }
      }
      navigate(`/orders/${order._id}`, { replace: true, state: { justPlaced: !payment || Boolean(paid) } });
      clear();
    } catch (err) {
      toast(err.message, 'error');
      if (err.status === 409) refresh();
      setBusy(false);
    }
  };

  return (
    <div className="wrap page">
      <h1>Checkout</h1>
      <form className="checkout-grid" onSubmit={submit}>
        <div className="stack">
          <section className="panel">
            <h2>Delivery address</h2>
            {user.addresses.map((a) => (
              <label key={a._id} className={selected === a._id ? 'option on' : 'option'}>
                <input type="radio" name="address" checked={selected === a._id} onChange={() => setSelected(a._id)} />
                <AddressText address={a} />
              </label>
            ))}
            {user.addresses.length > 0 && (
              <label className={selected === 'new' ? 'option on' : 'option'}>
                <input type="radio" name="address" checked={selected === 'new'} onChange={() => setSelected('new')} />
                <span>Use a new address</span>
              </label>
            )}
            {selected === 'new' && (
              <>
                <AddressFields value={address} onChange={setAddress} />
                <label className="check"><input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} />Save this address for next time</label>
              </>
            )}
          </section>
          <section className="panel">
            <h2>Payment</h2>
            {allowed.razorpay && (
              <label className={method === 'razorpay' ? 'option on' : 'option'}>
                <input type="radio" name="pay" checked={method === 'razorpay'} onChange={() => setMethod('razorpay')} />
                <span><b>Pay online</b><br /><span className="muted">UPI, debit and credit cards, net banking and wallets through Razorpay</span></span>
              </label>
            )}
            <label className={method === 'cod' ? 'option on' : allowed.cod ? 'option' : 'option disabled'}>
              <input type="radio" name="pay" checked={method === 'cod'} disabled={!allowed.cod} onChange={() => setMethod('cod')} />
              <span><b>Cash on delivery</b><br /><span className="muted">{allowed.cod ? 'Pay when your order arrives' : `Available for orders up to ${inr(codLimit)}`}</span></span>
            </label>
            {!allowed.cod && !allowed.razorpay && <p className="error-text">No payment method covers this total. Reduce the quantity or contact {store.email}.</p>}
          </section>
        </div>
        <aside className="panel summary">
          <h2>Order summary</h2>
          <ul className="mini-lines">
            {quote.items.map((l) => <li key={l.product}><span>{items.find((i) => i.productId === l.product)?.qty} x {l.name}</span><span>{inr(l.price * l.qty)}</span></li>)}
          </ul>
          <CouponBox quote={quote} />
          <Totals data={quote} />
          <button className="btn btn-block" disabled={busy || stale || !method}>
            {busy ? 'Placing order…' : method === 'razorpay' ? `Pay ${inr(quote.total)}` : 'Place order'}
          </button>
        </aside>
      </form>
    </div>
  );
}
