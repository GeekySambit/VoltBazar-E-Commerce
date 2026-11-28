import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import Layout from './components/Layout.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { Spinner, Empty } from './components/ui.jsx';
import { useAuth } from './context/AuthContext.jsx';
import Home from './pages/Home.jsx';
import Shop from './pages/Shop.jsx';
import Product from './pages/Product.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import { Orders, OrderDetail } from './pages/Orders.jsx';
import Wishlist from './pages/Wishlist.jsx';
import Account from './pages/Account.jsx';
import { Login, Register, ForgotPassword, ResetPassword } from './pages/Auth.jsx';
import Info from './pages/Info.jsx';

// The admin panel is downloaded only when an admin opens it.
const Admin = lazy(() => import('./pages/admin/Admin.jsx'));

function Private({ children, admin }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (admin && user.role !== 'admin') return <div className="wrap page"><Empty title="Admins only" to="/" action="Go to the store">Log in with an admin account to manage the store.</Empty></div>;
  return children;
}

export default function App() {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary key={pathname.split('/')[1]}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="product/:slug" element={<Product />} />
          <Route path="cart" element={<Cart />} />
          <Route path="checkout" element={<Private><Checkout /></Private>} />
          <Route path="orders" element={<Private><Orders /></Private>} />
          <Route path="orders/:id" element={<Private><OrderDetail /></Private>} />
          <Route path="wishlist" element={<Private><Wishlist /></Private>} />
          <Route path="account" element={<Private><Account /></Private>} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password/:token" element={<ResetPassword />} />
          <Route path="admin/*" element={<Private admin><Suspense fallback={<Spinner />}><Admin /></Suspense></Private>} />
          {['about', 'contact', 'shipping', 'returns', 'privacy', 'terms'].map((page) => (
            <Route key={page} path={page} element={<Info page={page} />} />
          ))}
          <Route path="*" element={<div className="wrap page"><Empty title="Page not found" to="/shop" action="Browse products">The link may be old or mistyped.</Empty></div>} />
        </Route>
      </Routes>
    </ErrorBoundary>
  );
}
