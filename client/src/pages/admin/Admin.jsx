import { NavLink, Route, Routes } from 'react-router';
import Dashboard from './Dashboard.jsx';
import { AdminProducts, ProductForm } from './Products.jsx';
import { AdminOrders, AdminOrder } from './AdminOrders.jsx';
import Coupons from './Coupons.jsx';
import Users from './Users.jsx';
import { Empty } from '../../components/ui.jsx';

export default function Admin() {
  return (
    <div className="wrap page admin">
      <nav className="admin-nav" aria-label="Admin">
        <NavLink to="/admin" end>Dashboard</NavLink>
        <NavLink to="/admin/orders">Orders</NavLink>
        <NavLink to="/admin/products">Products</NavLink>
        <NavLink to="/admin/coupons">Coupons</NavLink>
        <NavLink to="/admin/users">Customers</NavLink>
      </nav>
      <div>
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="orders/:id" element={<AdminOrder />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="products/:id" element={<ProductForm />} />
          <Route path="coupons" element={<Coupons />} />
          <Route path="users" element={<Users />} />
          <Route path="*" element={<Empty title="Page not found" to="/admin" action="Go to dashboard">That admin page does not exist.</Empty>} />
        </Routes>
      </div>
    </div>
  );
}
