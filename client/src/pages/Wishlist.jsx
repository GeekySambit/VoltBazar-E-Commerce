import ProductCard from '../components/ProductCard.jsx';
import { Spinner, ErrorBox, Empty } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApi, useTitle } from '../lib/hooks.js';

export default function Wishlist() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi('/account/wishlist');
  useTitle('Wishlist');
  if (error) return <div className="wrap page"><ErrorBox message={error} onRetry={reload} /></div>;
  if (loading && !data) return <Spinner />;
  const items = data.items.filter((p) => user.wishlist.includes(p._id));
  return (
    <div className="wrap page">
      <h1>Wishlist</h1>
      {items.length === 0
        ? <Empty title="Nothing saved yet" to="/shop" action="Browse products">Tap the heart on any product to keep it here.</Empty>
        : <div className="grid">{items.map((p) => <ProductCard key={p._id} product={p} />)}</div>}
    </div>
  );
}
