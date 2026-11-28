import { useState } from 'react';
import { Spinner, ErrorBox, Field } from '../../components/ui.jsx';
import { useApi, useTitle } from '../../lib/hooks.js';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { inr, date } from '../../lib/format.js';

const blank = { code: '', description: '', type: 'percent', value: '', minOrder: 0, maxDiscount: 0, expiresAt: '', oncePerUser: false, active: true };

export default function Coupons() {
  const { data, error, loading, reload } = useApi('/admin/coupons');
  const [form, setForm] = useState(null);
  const toast = useToast();
  useTitle('Coupons');

  const save = async (e) => {
    e.preventDefault();
    try {
      await api(form._id ? `/admin/coupons/${form._id}` : '/admin/coupons', {
        method: form._id ? 'PUT' : 'POST',
        body: { ...form, value: Number(form.value), minOrder: Number(form.minOrder), maxDiscount: Number(form.maxDiscount) },
      });
      toast('Coupon saved. Shoppers see the change after reloading the store.');
      setForm(null);
      reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  };
  const remove = async (c) => {
    if (!window.confirm(`Delete coupon ${c.code}?`)) return;
    try {
      await api(`/admin/coupons/${c._id}`, { method: 'DELETE' });
      toast('Coupon deleted.');
      reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  };
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  const day = (value) => (value ? new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '');

  return (
    <>
      <div className="page-head"><h1>Coupons</h1>{!form && <button className="btn" onClick={() => setForm(blank)}>Add coupon</button>}</div>
      {form && (
        <form className="panel form" onSubmit={save}>
          <div className="form-grid">
            <Field label="Code"><input {...bind('code')} required minLength={3} maxLength={30} pattern="[A-Za-z0-9]+" /></Field>
            <Field label="Type"><select {...bind('type')}><option value="percent">Percentage off</option><option value="flat">Fixed amount off</option></select></Field>
            <Field label={form.type === 'percent' ? 'Percent off' : 'Rupees off'}><input {...bind('value')} type="number" min="1" max={form.type === 'percent' ? 90 : undefined} required /></Field>
            <Field label="Minimum order (₹)"><input {...bind('minOrder')} type="number" min="0" /></Field>
            <Field label="Maximum discount (₹)" hint="0 means no cap"><input {...bind('maxDiscount')} type="number" min="0" /></Field>
            <Field label="Last valid day (optional)"><input {...bind('expiresAt')} type="date" /></Field>
            <Field label="Description shown to shoppers" wide><input {...bind('description')} maxLength={150} /></Field>
          </div>
          <label className="check"><input type="checkbox" checked={form.oncePerUser} onChange={(e) => setForm({ ...form, oncePerUser: e.target.checked })} />One use per customer</label>
          <label className="check"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />Active</label>
          <div className="actions"><button className="btn">Save coupon</button><button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Close</button></div>
        </form>
      )}
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Spinner /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Code</th><th>Discount</th><th>Minimum order</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {data.coupons.map((c) => (
                <tr key={c._id}>
                  <td><b>{c.code}</b></td>
                  <td>{c.type === 'percent' ? `${c.value}%${c.maxDiscount ? ` up to ${inr(c.maxDiscount)}` : ''}` : inr(c.value)}</td>
                  <td>{inr(c.minOrder)}</td>
                  <td>{!c.active ? 'Off' : c.expiresAt && new Date(c.expiresAt) < new Date() ? 'Expired' : c.expiresAt ? `Until ${date(c.expiresAt)}` : 'Active'}</td>
                  <td><div className="line-actions">
                    <button className="link" onClick={() => setForm({ ...blank, ...c, expiresAt: day(c.expiresAt) })}>Edit</button>
                    <button className="link" onClick={() => remove(c)}>Delete</button>
                  </div></td>
                </tr>
              ))}
              {data.coupons.length === 0 && <tr><td colSpan="5">No coupons yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
