import { Link } from 'react-router';
import { inr, STATUS_LABELS } from '../lib/format.js';

export const Spinner = () => <div className="center"><div className="spinner" aria-label="Loading" /></div>;

export function ErrorBox({ message, onRetry }) {
  return (
    <div className="empty" role="alert">
      <h2>That did not load</h2>
      <p>{message}</p>
      {onRetry && <button className="btn" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Empty({ title, children, to, action }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      <p>{children}</p>
      {to && <Link className="btn" to={to}>{action}</Link>}
    </div>
  );
}

export function Price({ price, mrp }) {
  const off = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  return (
    <div className="price">
      <strong>{inr(price)}</strong>
      {off > 0 && (
        <>
          <s aria-label={`MRP ${inr(mrp)}`}>{inr(mrp)}</s>
          <span className="off">{off}% off</span>
        </>
      )}
    </div>
  );
}

export function Stars({ value, count }) {
  if (!count) return <span className="muted small">No reviews yet</span>;
  return (
    <span className="stars" role="img" aria-label={`Rated ${value} out of 5 from ${count} reviews`}>
      <span className="stars-track" aria-hidden="true">
        ★★★★★<span style={{ width: `${(value / 5) * 100}%` }}>★★★★★</span>
      </span>
      <span className="muted small">({count})</span>
    </span>
  );
}

export const StatusBadge = ({ status }) => <span className={`badge badge-${status}`}>{STATUS_LABELS[status] || status}</span>;

export function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return (
    <nav className="pagination" aria-label="Pages">
      <button className="btn btn-ghost" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="btn btn-ghost" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
    </nav>
  );
}

export function Field({ label, children, hint, wide }) {
  return (
    <label className={wide ? 'field wide' : 'field'}>
      <span>{label}</span>
      {children}
      {hint && <small className="muted">{hint}</small>}
    </label>
  );
}

export function Totals({ data }) {
  return (
    <dl className="totals">
      <div><dt>Items</dt><dd>{inr(data.subtotal)}</dd></div>
      {data.discount > 0 && <div className="saving"><dt>Coupon {data.couponCode}</dt><dd>-{inr(data.discount)}</dd></div>}
      <div><dt>Delivery</dt><dd>{data.shippingFee ? inr(data.shippingFee) : 'Free'}</dd></div>
      <div className="grand"><dt>Total</dt><dd>{inr(data.total)}</dd></div>
      <div className="gst"><dt>Includes GST of</dt><dd>{inr(data.gstIncluded)}</dd></div>
    </dl>
  );
}
