import { Link } from 'react-router';
import ProductArt from './ProductArt.jsx';
import Icon from './Icon.jsx';
import { Price, Stars } from './ui.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function WishButton({ productId }) {
  const { user, toggleWishlist } = useAuth();
  const saved = Boolean(user?.wishlist.includes(productId));
  return (
    <button className={saved ? 'wish saved' : 'wish'} onClick={() => toggleWishlist(productId)} aria-pressed={saved} aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}>
      <Icon name="heart" filled={saved} size={19} />
    </button>
  );
}

export default function ProductCard({ product }) {
  const { add } = useCart();
  const soldOut = product.stock < 1;
  return (
    <article className="card">
      <WishButton productId={product._id} />
      <Link to={`/product/${product.slug}`} className="card-link">
        <div className="card-art"><ProductArt product={product} /></div>
        <span className="brand">{product.brand}</span>
        <h3>{product.name}</h3>
      </Link>
      <Stars value={product.rating} count={product.numReviews} />
      <Price price={product.price} mrp={product.mrp} />
      {!soldOut && product.stock <= 5 && <span className="low">Only {product.stock} left</span>}
      <button className="btn btn-outline" disabled={soldOut} onClick={() => add(product)}>
        {soldOut ? 'Out of stock' : 'Add to cart'}
      </button>
    </article>
  );
}
