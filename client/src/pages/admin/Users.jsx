import { useState } from 'react';
import { Spinner, ErrorBox, Pagination } from '../../components/ui.jsx';
import { useApi, useTitle } from '../../lib/hooks.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { date } from '../../lib/format.js';

export default function Users() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi(`/admin/users?page=${page}`);
  const { user } = useAuth();
  const toast = useToast();
  useTitle('Customers');

  const setRole = async (target, role) => {
    if (!window.confirm(role === 'admin' ? `Give ${target.email} full admin access?` : `Remove admin access from ${target.email}?`)) return;
    try {
      await api(`/admin/users/${target._id}`, { method: 'PATCH', body: { role } });
      toast('Role updated.');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading && !data) return <Spinner />;
  return (
    <>
      <h1>Customers</h1>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Name</th><th>Contact</th><th>Joined</th><th>Role</th></tr></thead>
          <tbody>
            {data.users.map((u) => (
              <tr key={u._id}>
                <td>{u.name}</td>
                <td>{u.email}<br /><span className="muted small">{u.phone}</span></td>
                <td>{date(u.createdAt)}</td>
                <td>
                  {u._id === user.id ? 'Admin (you)' : (
                    <select value={u.role} onChange={(e) => setRole(u, e.target.value)} aria-label={`Role for ${u.email}`}>
                      <option value="customer">Customer</option><option value="admin">Admin</option>
                    </select>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={data.page} pages={data.pages} onChange={setPage} />
    </>
  );
}
