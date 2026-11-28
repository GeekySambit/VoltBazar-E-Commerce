import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router';
import Icon from './Icon.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { inr } from '../lib/format.js';

function Search() {
  const [params] = useSearchParams();
  const [term, setTerm] = useState(params.get('q') || '');
  const navigate = useNavigate();
  useEffect(() => {
    setTerm(params.get('q') || '');
  }, [params]);
  const submit = (e) => {
    e.preventDefault();
    navigate(term.trim() ? `/shop?q=${encodeURIComponent(term.trim())}` : '/shop');
  };
  return (
    <form className="search" role="search" onSubmit={submit}>
      <input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search phones, laptops, headphones" aria-label="Search products" maxLength={80} />
      <button type="submit" aria-label="Search"><Icon name="search" /></button>
    </form>
  );
}

function AccountMenu() {
  const { user, logout } = useAuth();
  const ref = useRef(null);
  const location = useLocation();
  useEffect(() => { if (ref.current) ref.current.open = false; }, [location]);
  useEffect(() => {
    const outside = (e) => { if (ref.current?.open && !ref.current.contains(e.target)) ref.current.open = false; };
    document.addEventListener('click', outside);
    return () => document.removeEventListener('click', outside);
  }, []);
  if (!user) {
    return (
      <Link className="head-link" to="/login" state={{ from: location.pathname + location.search }} aria-label="Log in">
        <Icon name="user" /><span>Log in</span>
      </Link>
    );
  }
  return (
    <details className="menu" ref={ref}>
      <summary className="head-link" aria-label="Your account"><Icon name="user" /><span>{user.name.split(' ')[0]}</span></summary>
      <div className="menu-panel">
        {user.role === 'admin' && <Link to="/admin">Admin panel</Link>}
        <Link to="/orders">My orders</Link>
        <Link to="/wishlist">Wishlist</Link>
        <Link to="/account">Account settings</Link>
        <button onClick={logout}>Log out</button>
      </div>
    </details>
  );
}

export default function Layout() {
  const { store, categories, shipping } = useStore();
  const { count } = useCart();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  const onShop = pathname === '/shop';
  const current = (match) => (match ? 'active' : undefined);

  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="header">
        <div className="wrap header-row">
          <Link to="/" className="logo">
            <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#ffc531" /><path d="M18 4 8 18h7l-2 10 11-15h-7z" fill="#16182b" /></svg>
            {store.name}
          </Link>
          <Search />
          <div className="header-actions">
            <AccountMenu />
            <Link className="head-link" to="/cart" aria-label={`Cart, ${count} items`}>
              <Icon name="cart" /><span>Cart</span>
              {count > 0 && <b className="count">{count}</b>}
            </Link>
          </div>
        </div>
        <nav className="cats" aria-label="Categories">
          <div className="wrap">
            <Link to="/shop" className={current(onShop && !params.get('category') && !params.get('deals'))}>All products</Link>
            {categories.map((c) => (
              <Link key={c.slug} to={`/shop?category=${c.slug}`} className={current(onShop && params.get('category') === c.slug)}>{c.label}</Link>
            ))}
            <Link to="/shop?deals=1&sort=discount" className={current(onShop && params.get('deals'))}>Deals</Link>
          </div>
        </nav>
      </header>

      <main id="main"><Outlet /></main>

      <footer className="footer">
        <div className="wrap footer-grid">
          <div>
            <h2>{store.name}</h2>
            <p>Electronics delivered across India. Prices include GST. Free delivery on orders of {inr(shipping.freeAbove)} or more.</p>
          </div>
          <div>
            <h3>Shop</h3>
            {categories.slice(0, 5).map((c) => <Link key={c.slug} to={`/shop?category=${c.slug}`}>{c.label}</Link>)}
          </div>
          <div>
            <h3>Help</h3>
            <Link to="/shipping">Shipping policy</Link>
            <Link to="/returns">Returns and refunds</Link>
            <Link to="/contact">Contact us</Link>
            <Link to="/orders">Track an order</Link>
          </div>
          <div>
            <h3>Company</h3>
            <Link to="/about">About</Link>
            <Link to="/privacy">Privacy policy</Link>
            <Link to="/terms">Terms of use</Link>
          </div>
        </div>
        <div className="wrap footer-note">© {new Date().getFullYear()} {store.name}. Product names and brands belong to their owners.</div>
      </footer>
    </>
  );
}
