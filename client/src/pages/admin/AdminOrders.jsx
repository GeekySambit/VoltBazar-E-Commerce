import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { AddressText } from '../../components/AddressFields.jsx';
import { Spinner, ErrorBox, Pagination, StatusBadge, Totals, Field } from '../../components/ui.jsx';
import { Timeline } from '../Orders.jsx';
import { useApi, useTitle } from '../../lib/hooks.js';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { inr, date, STATUS_LABELS, PAYMENT_LABELS } from '../../lib/format.js';

export function AdminOrders() {
  const [params, setParams] = useSearchParams();
  const { data, error, loading, reload } = useApi(`/admin/orders?${params}`);
  const [term, setTerm] = useState(params.get('q') || '');
  useEffect(() => {
    setTerm(params.get('q') || '');
  }, [params]);
  useTitle('Manage orders');
  return (
    <>
      <h1>Orders</h1>
      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); setParams(term ? { q: term } : {}); }}>
        <input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search by order number" aria-label="Search orders" />
        <button className="btn btn-outline">Search</button>
        <select aria-label="Filter orders" value={params.get('refunds') ? 'refunds' : params.get('status') || ''} onChange={(e) => {
          const v = e.target.value;
          setParams(v === 'refunds' ? { refunds: '1' } : v ? { status: v } : {});
        }}>
          <option value="">All orders</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          <option value="refunds">Refund due</option>
        </select>
      </form>
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Spinner /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead>
            <tbody>
              {data.orders.map((o) => (
                <tr key={o._id}>
                  <td><Link to={`/admin/orders/${o._id}`}>{o.orderNumber}</Link><br /><span className="muted small">{date(o.createdAt)}</span></td>
                  <td>{o.user?.name}<br /><span className="muted small">{o.address.city}</span></td>
                  <td>{inr(o.total)}</td>
                  <td>{o.paymentMethod === 'cod' ? 'COD' : 'Online'}<br /><span className="muted small">{PAYMENT_LABELS[o.paymentStatus]}</span></td>
                  <td><StatusBadge status={o.status} /></td>
                </tr>
              ))}
              {data.orders.length === 0 && <tr><td colSpan="5">No orders here.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pagination page={data.page} pages={data.pages} onChange={(page) => setParams({ ...Object.fromEntries(params), page })} />}
    </>
  );
}

const NEXT = { placed: 'confirmed', confirmed: 'packed', packed: 'shipped', shipped: 'delivered' };
const NEXT_LABEL = { confirmed: 'Confirm order', packed: 'Mark as packed', shipped: 'Mark as shipped', delivered: 'Mark as delivered' };

export function AdminOrder() {
  const { id } = useParams();
  const { data, error, loading, reload, setData } = useApi(`/admin/orders/${encodeURIComponent(id)}`);
  const [tracking, setTracking] = useState(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useTitle(data ? `Order ${data.order.orderNumber}` : 'Order');
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading && !data) return <Spinner />;
  const { order } = data;
  const next = NEXT[order.status];

  const change = async (body, message) => {
    setBusy(true);
    try {
      setData(await api(`/admin/orders/${order._id}`, { method: 'PATCH', body }));
      setTracking(null);
      toast(message);
    } catch (e) {
      toast(e.message, 'error');
      reload();
    }
    setBusy(false);
  };

  return (
    <>
      <div className="page-head"><h1>Order {order.orderNumber}</h1><StatusBadge status={order.status} /></div>
      <section className="panel">
        <h2>Fulfilment</h2>
        {order.status !== 'cancelled' && order.status !== 'awaiting_payment' && (
          <Field label="Courier and tracking number">
            <input value={tracking ?? order.tracking} maxLength={200} onChange={(e) => setTracking(e.target.value)} />
          </Field>
        )}
        <div className="actions">
          {next && <button className="btn" disabled={busy} onClick={() => change({ status: next, tracking: tracking ?? order.tracking }, 'Order updated.')}>{NEXT_LABEL[next]}</button>}
          {tracking !== null && <button className="btn btn-outline" disabled={busy} onClick={() => change({ tracking }, 'Tracking saved.')}>Save tracking only</button>}
          {!['cancelled', 'delivered'].includes(order.status) && <button className="btn btn-danger" disabled={busy} onClick={() => window.confirm('Cancel this order and return its items to stock?') && change({ status: 'cancelled' }, 'Order cancelled.')}>Cancel order</button>}
        </div>
        {order.paymentStatus === 'refund_required' && (
          <div className="notice">
            <span>Refund {inr(order.total)} in your Razorpay dashboard (payment {order.razorpay?.paymentId || 'reference unavailable'}), then record it here.</span>
            <button className="btn" disabled={busy} onClick={() => window.confirm('Have you sent the refund?') && change({ markRefunded: true }, 'Refund recorded.')}>Mark as refunded</button>
          </div>
        )}
        <Timeline order={order} />
      </section>
      <section className="panel">
        <h2>Items</h2>
        <ul className="mini-lines">{order.items.map((i) => <li key={i.product}><span>{i.qty} x {i.name}</span><span>{inr(i.price * i.qty)}</span></li>)}</ul>
      </section>
      <div className="two-col">
        <section className="panel"><h2>Customer</h2><p>{order.user?.name}<br />{order.user?.email}</p><AddressText address={order.address} /></section>
        <section className="panel"><h2>Payment</h2><p>{order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Online payment'}: {PAYMENT_LABELS[order.paymentStatus]}</p><Totals data={order} /></section>
      </div>
      <Link to="/admin/orders">Back to orders</Link>
    </>
  );
}
