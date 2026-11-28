import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import ProductArt from '../components/ProductArt.jsx';
import { AddressText } from '../components/AddressFields.jsx';
import { Spinner, ErrorBox, Empty, Totals, StatusBadge } from '../components/ui.jsx';
import { useApi, useTitle } from '../lib/hooks.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { payOnline } from '../lib/pay.js';
import { inr, date, dateTime, PAYMENT_LABELS, STATUS_LABELS } from '../lib/format.js';

export function Orders() {
  const { data, error, loading, reload } = useApi('/orders');
  useTitle('My orders');
  if (error) return <div className="wrap page"><ErrorBox message={error} onRetry={reload} /></div>;
  if (loading && !data) return <Spinner />;
  return (
    <div className="wrap page narrow">
      <h1>My orders</h1>
      {data.orders.length === 0 && <Empty title="No orders yet" to="/shop" action="Start shopping">Your orders and their delivery status will show here.</Empty>}
      {data.orders.map((o) => (
        <Link key={o._id} to={`/orders/${o._id}`} className="order-row">
          <div className="order-thumbs">{o.items.slice(0, 3).map((i) => <ProductArt key={i.product} product={i} />)}</div>
          <div>
            <b>{o.items[0].name}{o.items.length > 1 ? ` and ${o.items.length - 1} more` : ''}</b>
            <p className="muted small">Order {o.orderNumber}, placed {date(o.createdAt)}</p>
          </div>
          <div className="order-end"><strong>{inr(o.total)}</strong><StatusBadge status={o.status} /></div>
        </Link>
      ))}
    </div>
  );
}

export function Timeline({ order }) {
  const flow = ['placed', 'confirmed', 'packed', 'shipped', 'delivered'];
  const at = flow.indexOf(order.status);
  return (
    <>
      {at >= 0 && (
        <ol className="timeline">
          {flow.map((step, i) => (
            <li key={step} className={i <= at ? 'done' : ''} aria-current={i === at ? 'step' : undefined}>{STATUS_LABELS[step]}</li>
          ))}
        </ol>
      )}
      <ul className="history">
        {[...order.history].reverse().map((h, i) => (
          <li key={i}><span>{h.note || STATUS_LABELS[h.status]}</span><time>{dateTime(h.at)}</time></li>
        ))}
      </ul>
    </>
  );
}

export function OrderDetail() {
  const { id } = useParams();
  const { data, error, loading, reload, setData } = useApi(`/orders/${encodeURIComponent(id)}`);
  const { user } = useAuth();
  const { store } = useStore();
  const { state } = useLocation();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  useTitle(data ? `Order ${data.order.orderNumber}` : 'Order');

  if (error) return <div className="wrap page"><ErrorBox message={error} onRetry={reload} /></div>;
  if (loading && !data) return <Spinner />;
  const { order } = data;
  const canCancel = ['awaiting_payment', 'placed', 'confirmed', 'packed'].includes(order.status);

  const run = async (task) => {
    setBusy(true);
    try {
      await task();
    } catch (e) {
      toast(e.message, 'error');
      reload();
    } finally {
      setBusy(false);
    }
  };
  const pay = () => run(async () => {
    const { payment } = await api(`/orders/${order._id}/pay`, { method: 'POST' });
    const paid = await payOnline({ order, payment, user, storeName: store.name });
    if (paid) {
      setData({ order: paid });
      toast('Payment received.');
    }
  });
  const cancel = () => {
    if (!window.confirm('Cancel this order?')) return;
    run(async () => {
      setData(await api(`/orders/${order._id}/cancel`, { method: 'POST' }));
      toast('Order cancelled.');
    });
  };

  return (
    <div className="wrap page narrow">
      {state?.justPlaced && order.status !== 'cancelled' && (
        <div className="success"><b>Thank you, your order is placed.</b> Keep order number {order.orderNumber} for reference.</div>
      )}
      <div className="print-head"><h2>{store.name}</h2><p>{store.address}{store.gstin ? `, GSTIN ${store.gstin}` : ''}</p></div>
      <div className="page-head">
        <div>
          <h1>Order {order.orderNumber}</h1>
          <p className="muted">Placed {date(order.createdAt)}</p>
        </div>
        <StatusBadge status={order.status} />
      </div>
      {order.status === 'awaiting_payment' && (
        <div className="notice">
          <span>Pay by {dateTime(order.expiresAt)} or this order is cancelled automatically.</span>
          <button className="btn" onClick={pay} disabled={busy}>Pay {inr(order.total)}</button>
        </div>
      )}
      {order.paymentStatus === 'refund_required' && <div className="notice">Your refund of {inr(order.total)} is due. The store will process it to your original payment method.</div>}
      <section className="panel">
        <h2>Delivery progress</h2>
        {order.tracking && <p><b>Tracking:</b> {order.tracking}</p>}
        <Timeline order={order} />
      </section>
      <section className="panel">
        <h2>Items</h2>
        {order.items.map((i) => (
          <div className="line" key={i.product}>
            <div className="line-art"><ProductArt product={i} /></div>
            <div className="line-info"><Link to={`/product/${i.slug}`}>{i.name}</Link><p className="muted">{i.qty} x {inr(i.price)}</p></div>
            <strong className="line-total">{inr(i.price * i.qty)}</strong>
          </div>
        ))}
      </section>
      <div className="two-col">
        <section className="panel"><h2>Delivering to</h2><AddressText address={order.address} /></section>
        <section className="panel">
          <h2>Payment</h2>
          <p>{order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Online payment'}: {PAYMENT_LABELS[order.paymentStatus]}</p>
          <Totals data={order} />
        </section>
      </div>
      <div className="actions">
        <button className="btn btn-outline" onClick={() => window.print()}>Print order summary</button>
        {canCancel && <button className="btn btn-danger" onClick={cancel} disabled={busy}>Cancel order</button>}
        <Link to="/orders">Back to my orders</Link>
      </div>
    </div>
  );
}
