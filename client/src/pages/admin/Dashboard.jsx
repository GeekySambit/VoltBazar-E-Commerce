import { Link } from 'react-router';
import { Spinner, ErrorBox, StatusBadge } from '../../components/ui.jsx';
import { useApi, useTitle } from '../../lib/hooks.js';
import { inr, date, STATUS_LABELS } from '../../lib/format.js';

const shortDay = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export default function Dashboard() {
  const { data, error, loading, reload } = useApi('/admin/stats');
  useTitle('Dashboard');
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading && !data) return <Spinner />;
  const peak = Math.max(1, ...data.series.map((d) => d.total));
  const open = ['placed', 'confirmed', 'packed'].reduce((n, s) => n + (data.byStatus[s] || 0), 0);
  const period = data.series.reduce((n, d) => n + d.total, 0);
  return (
    <>
      <h1>Dashboard</h1>
      <div className="stats">
        <div><span>Money received</span><strong>{inr(data.revenue)}</strong></div>
        <Link to="/admin/orders"><span>Orders to ship</span><strong>{open}</strong></Link>
        <div><span>Customers</span><strong>{data.customers}</strong></div>
        <div><span>Live products</span><strong>{data.products}</strong></div>
      </div>
      {data.refunds > 0 && <div className="notice"><span>{data.refunds} {data.refunds === 1 ? 'order needs' : 'orders need'} a refund.</span><Link className="btn" to="/admin/orders?refunds=1">Review refunds</Link></div>}
      <section className="panel">
        <h2>Order value, last 14 days</h2>
        <p className="muted">{inr(period)} in total, up to {inr(peak === 1 ? 0 : peak)} in a day. Cancelled and unpaid online orders are left out.</p>
        <div className="chart" role="list">
          {data.series.map((d) => (
            <div key={d.date} role="listitem" aria-label={`${shortDay(d.date)}: ${inr(d.total)} from ${d.orders} orders`} title={`${shortDay(d.date)}: ${inr(d.total)} (${d.orders} orders)`}>
              <div className="bar-space"><div className="bar" style={{ height: `${(d.total / peak) * 100}%` }} /></div>
              <span>{new Date(`${d.date}T12:00:00`).getDate()}</span>
            </div>
          ))}
        </div>
      </section>
      <div className="two-col">
        <section className="panel">
          <h2>Latest orders</h2>
          {data.recent.length === 0 && <p className="muted">No orders yet.</p>}
          {data.recent.map((o) => (
            <Link to={`/admin/orders/${o._id}`} key={o._id} className="list-row">
              <span><b>{o.orderNumber}</b><br /><span className="muted small">{o.user?.name}, {date(o.createdAt)}</span></span>
              <span className="order-end"><strong>{inr(o.total)}</strong><StatusBadge status={o.status} /></span>
            </Link>
          ))}
        </section>
        <div>
          <section className="panel">
            <h2>Low stock</h2>
            {data.lowStock.length === 0 && <p className="muted">Every product has more than 5 units.</p>}
            {data.lowStock.map((p) => (
              <Link to={`/admin/products/${p._id}`} key={p._id} className="list-row"><span>{p.name}</span><b>{p.stock} left</b></Link>
            ))}
          </section>
          <section className="panel">
            <h2>Orders by status</h2>
            {Object.entries(STATUS_LABELS).map(([key, label]) => (
              <Link to={`/admin/orders?status=${key}`} className="list-row" key={key}><span>{label}</span><b>{data.byStatus[key] || 0}</b></Link>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}
