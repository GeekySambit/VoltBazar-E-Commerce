import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import ProductArt from '../components/ProductArt.jsx';
import ProductCard, { WishButton } from '../components/ProductCard.jsx';
import Icon from '../components/Icon.jsx';
import { Spinner, ErrorBox, Stars, Field } from '../components/ui.jsx';
import { useApi, useTitle } from '../lib/hooks.js';
import { useStore } from '../context/StoreContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { inr, date } from '../lib/format.js';

const blankReview = { rating: 5, title: '', comment: '' };

function Reviews({ product, reviews, reload }) {
  const { user } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const mine = reviews.find((r) => r.user === user?.id);
  const [form, setForm] = useState(blankReview);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setForm(mine ? { rating: mine.rating, title: mine.title, comment: mine.comment } : blankReview);
  }, [mine?._id, product._id]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/products/${product._id}/reviews`, { method: 'POST', body: { ...form, rating: Number(form.rating) } });
      toast('Review saved.');
      reload();
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id) => {
    if (!window.confirm('Delete this review?')) return;
    try {
      await api(`/products/${product._id}/reviews/${id}`, { method: 'DELETE' });
      toast('Review deleted.');
      reload();
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  return (
    <section className="section reviews">
      <h2>Customer reviews</h2>
      <div className="two-col">
        <div>
          {reviews.length === 0 && <p className="muted">No reviews yet. Be the first to share how this product works for you.</p>}
          {reviews.map((r) => (
            <article key={r._id} className="review">
              <Stars value={r.rating} count={1} />
              {r.title && <h3>{r.title}</h3>}
              <p>{r.comment}</p>
              <p className="muted small">
                {r.name}, {date(r.createdAt)}
                {r.verified && <span className="verified"><Icon name="check" size={14} /> Verified purchase</span>}
                {(user?.role === 'admin' || r.user === user?.id) && <button className="link" onClick={() => remove(r._id)}>Delete</button>}
              </p>
            </article>
          ))}
        </div>
        {user ? (
          <form className="panel form" onSubmit={submit}>
            <h3>{mine ? 'Update your review' : 'Write a review'}</h3>
            <Field label="Rating">
              <select value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })}>
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'star' : 'stars'}</option>)}
              </select>
            </Field>
            <Field label="Title (optional)"><input value={form.title} maxLength={100} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Your review"><textarea required minLength={5} maxLength={1500} rows={4} value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} /></Field>
            <button className="btn" disabled={busy}>{mine ? 'Update review' : 'Post review'}</button>
          </form>
        ) : (
          <div className="panel"><p><Link to="/login" state={{ from: location.pathname }}>Log in</Link> to write a review.</p></div>
        )}
      </div>
    </section>
  );
}

export default function Product() {
  const { slug } = useParams();
  const { data, error, loading, reload } = useApi(`/products/${encodeURIComponent(slug)}`);
  const { categories, shipping, onlinePayments, codLimit, maxQtyPerItem } = useStore();
  const { add, items } = useCart();
  const navigate = useNavigate();
  const [qty, setQty] = useState(1);
  const [photo, setPhoto] = useState(0);
  useTitle(data?.product.name || 'Product');
  useEffect(() => { setQty(1); setPhoto(0); }, [slug]);

  if (error) return <div className="wrap page"><ErrorBox message={error} onRetry={reload} /></div>;
  if (loading && !data) return <Spinner />;
  const { product, related, reviews } = data;
  const category = categories.find((c) => c.slug === product.category);
  const limit = Math.min(maxQtyPerItem, product.stock);
  const soldOut = product.stock < 1;
  const codOk = !codLimit || product.price * qty <= codLimit;

  const buyNow = () => {
    if (items.some((i) => i.productId === product._id) || add(product, qty)) navigate('/cart');
  };

  return (
    <div className="wrap page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link><span>/</span>
        <Link to={`/shop?category=${product.category}`}>{category?.label}</Link><span>/</span>
        <span aria-current="page">{product.name}</span>
      </nav>
      <div className="detail">
        <div>
          <div className="detail-art">
            <ProductArt product={{ ...product, images: product.images.slice(photo) }} />
          </div>
          {product.images.length > 1 && (
            <div className="thumbs">
              {product.images.map((url, i) => (
                <button key={url} className={i === photo ? 'on' : ''} onClick={() => setPhoto(i)} aria-label={`Photo ${i + 1}`}><img src={url} alt="" /></button>
              ))}
            </div>
          )}
          {product.images.length === 0 && <p className="muted small note">Illustration only. The actual product looks different.</p>}
        </div>
        <div className="detail-info">
          <div className="detail-top">
            <Link className="brand" to={`/shop?brand=${encodeURIComponent(product.brand)}`}>{product.brand}</Link>
            <WishButton productId={product._id} />
          </div>
          <h1>{product.name}</h1>
          <Stars value={product.rating} count={product.numReviews} />
          <div className="price-block">
            <span className="tag tag-big"><strong>{inr(product.price)}</strong></span>
            {product.mrp > product.price && (
              <p><s>MRP {inr(product.mrp)}</s> <span className="off">You save {inr(product.mrp - product.price)} ({product.discount}%)</span></p>
            )}
            <p className="muted small">Price includes GST.</p>
          </div>
          {product.highlights.length > 0 && <ul className="highlights">{product.highlights.map((h) => <li key={h}><Icon name="check" size={16} />{h}</li>)}</ul>}
          <p className={soldOut ? 'stock out' : product.stock <= 5 ? 'stock low' : 'stock'}>
            {soldOut ? 'Out of stock' : product.stock <= 5 ? `Only ${product.stock} left` : 'In stock'}
          </p>
          {!soldOut && (
            <div className="buy">
              <select value={qty} onChange={(e) => setQty(Number(e.target.value))} aria-label="Quantity">
                {Array.from({ length: limit }, (_, i) => <option key={i} value={i + 1}>Qty {i + 1}</option>)}
              </select>
              <button className="btn btn-outline" onClick={() => add(product, qty)}>Add to cart</button>
              <button className="btn" onClick={buyNow}>Buy now</button>
            </div>
          )}
          <ul className="assurances">
            <li><Icon name="truck" />{product.price * qty >= shipping.freeAbove ? 'Free delivery' : `${inr(shipping.fee)} delivery, free from ${inr(shipping.freeAbove)}`}</li>
            <li><Icon name="rupee" />{[codOk && 'Cash on delivery', onlinePayments && 'UPI, cards and net banking'].filter(Boolean).join(', ') || 'Contact us to buy this item'}</li>
            <li><Icon name="shield" /><Link to="/returns">Returns and warranty terms</Link></li>
          </ul>
        </div>
      </div>

      <section className="section two-col">
        <div><h2>About this product</h2><p className="prose">{product.description}</p></div>
        {product.specs.length > 0 && (
          <div>
            <h2>Specifications</h2>
            <table className="specs">
              <tbody>{[{ label: 'Brand', value: product.brand }, ...product.specs].map((s) => <tr key={s.label}><th scope="row">{s.label}</th><td>{s.value}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </section>

      <Reviews product={product} reviews={reviews} reload={reload} />

      {related.length > 0 && (
        <section className="section">
          <h2>More in {category?.label}</h2>
          <div className="grid">{related.map((p) => <ProductCard key={p._id} product={p} />)}</div>
        </section>
      )}
    </div>
  );
}
