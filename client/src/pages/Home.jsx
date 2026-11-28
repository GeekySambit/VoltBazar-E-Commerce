import { Link } from 'react-router';
import ProductArt from '../components/ProductArt.jsx';
import ProductCard from '../components/ProductCard.jsx';
import Icon from '../components/Icon.jsx';
import { Spinner, ErrorBox } from '../components/ui.jsx';
import { useApi, useTitle } from '../lib/hooks.js';
import { useStore } from '../context/StoreContext.jsx';
import { inr } from '../lib/format.js';

const TILE_COLORS = ['#3150c8', '#6b7691', '#8a5a9e', '#33477a', '#2f7a6b', '#2d6f9a', '#59606f', '#3752a3', '#5b6275'];

function Shelf({ title, to, query }) {
  const { data, error, loading, reload } = useApi(`/products?${query}`);
  if (!loading && !error && !data.items.length) return null;
  return (
    <section className="wrap section">
      <div className="section-head">
        <h2>{title}</h2>
        <Link to={to}>See all</Link>
      </div>
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading ? <Spinner /> : (
        <div className="grid">{data.items.map((p) => <ProductCard key={p._id} product={p} />)}</div>
      )}
    </section>
  );
}

function Hero() {
  const { data } = useApi('/products?featured=1&sort=price_desc&limit=48');
  const pick = (category) => data?.items.find((p) => p.category === category);
  const main = pick('smartphones') || data?.items[0];
  const side = [pick('laptops'), pick('audio')].filter((p) => p && p !== main);
  return (
    <section className="hero">
      <div className="wrap hero-inner">
        <div className="hero-copy">
          <h1>Good tech, priced in plain rupees.</h1>
          <p>Mobiles, laptops, TVs, cameras and more. The price you see includes GST, with delivery across India.</p>
          <div className="hero-actions">
            <Link className="btn btn-tag" to="/shop">Shop all products</Link>
            <Link className="btn btn-light" to="/shop?deals=1&sort=discount">See current deals</Link>
          </div>
        </div>
        <div className="hero-shelf">
          {main && (
            <Link to={`/product/${main.slug}`} className="hero-main">
              <ProductArt product={main} />
              <span className="tag">
                <small>{main.name}</small>
                <strong>{inr(main.price)}</strong>
              </span>
            </Link>
          )}
          <div className="hero-side">
            {side.map((p) => (
              <Link key={p._id} to={`/product/${p.slug}`}>
                <ProductArt product={p} />
                <span className="tag tag-small"><strong>{inr(p.price)}</strong></span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const { categories, shipping, onlinePayments, coupons } = useStore();
  useTitle('');
  return (
    <>
      <Hero />
      <section className="wrap promises">
        <div><Icon name="truck" /><span><b>Free delivery</b> on orders of {inr(shipping.freeAbove)} or more</span></div>
        <div><Icon name="rupee" /><span><b>{onlinePayments ? 'UPI, cards or cash' : 'Cash on delivery'}</b> {onlinePayments ? 'at checkout' : 'when your order arrives'}</span></div>
        <div><Icon name="shield" /><span><b>GST included</b> in every price shown</span></div>
      </section>
      <section className="wrap section">
        <div className="section-head"><h2>Shop by category</h2></div>
        <div className="cat-grid">
          {categories.map((c, i) => (
            <Link key={c.slug} to={`/shop?category=${c.slug}`}>
              <ProductArt product={{ name: '', art: { type: c.art, color: TILE_COLORS[i % TILE_COLORS.length] } }} />
              <span>{c.label}</span>
            </Link>
          ))}
        </div>
      </section>
      <Shelf title="Popular right now" to="/shop" query="sort=popular&limit=8" />
      {coupons.length > 0 && (
        <section className="wrap section">
          <h2>Coupons you can use</h2>
          <div className="coupons">
            {coupons.map((c) => (
              <div className="coupon" key={c.code}><code>{c.code}</code><span>{c.description}</span></div>
            ))}
          </div>
        </section>
      )}
      <Shelf title="Biggest discounts" to="/shop?deals=1&sort=discount" query="deals=1&sort=discount&limit=4" />
      <Shelf title="Headphones, earbuds and speakers" to="/shop?category=audio" query="category=audio&limit=4" />
    </>
  );
}
