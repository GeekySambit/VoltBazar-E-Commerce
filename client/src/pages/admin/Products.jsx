import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import ProductArt from '../../components/ProductArt.jsx';
import { Spinner, ErrorBox, Pagination, Field } from '../../components/ui.jsx';
import { useApi, useTitle } from '../../lib/hooks.js';
import { useStore } from '../../context/StoreContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';
import { inr } from '../../lib/format.js';

export function AdminProducts() {
  const [params, setParams] = useSearchParams();
  const { data, error, loading, reload } = useApi(`/admin/products?${params}`);
  const [term, setTerm] = useState(params.get('q') || '');
  const toast = useToast();
  useTitle('Manage products');

  const remove = async (p) => {
    if (!window.confirm(`Delete “${p.name}”?`)) return;
    try {
      toast((await api(`/admin/products/${p._id}`, { method: 'DELETE' })).message);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <>
      <div className="page-head"><h1>Products</h1><Link className="btn" to="/admin/products/new">Add product</Link></div>
      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); setParams(term ? { q: term } : {}); }}>
        <input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search by name or brand" aria-label="Search products" />
        <button className="btn btn-outline">Search</button>
      </form>
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Spinner /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Visibility</th><th>Actions</th></tr></thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p._id}>
                  <td><div className="cell-product"><ProductArt product={p} /><span>{p.name}</span></div></td>
                  <td>{inr(p.price)}</td>
                  <td className={p.stock <= 5 ? 'error-text' : ''}>{p.stock}</td>
                  <td>{p.active ? (p.featured ? 'Featured' : 'Live') : 'Hidden'}</td>
                  <td><div className="line-actions"><Link to={`/admin/products/${p._id}`}>Edit</Link><button className="link" onClick={() => remove(p)}>Delete</button></div></td>
                </tr>
              ))}
              {data.items.length === 0 && <tr><td colSpan="5">No products match.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pagination page={data.page} pages={data.pages} onChange={(page) => setParams({ ...Object.fromEntries(params), page })} />}
    </>
  );
}

const blank = {
  name: '', brand: '', category: 'smartphones', price: '', mrp: '', stock: 0, description: '',
  highlights: '', specs: '', images: [], art: { type: 'phone', color: '#3a4256' }, featured: false, active: true,
};

const toForm = (p) => ({
  ...blank, ...p,
  highlights: p.highlights.join('\n'),
  specs: p.specs.map((s) => `${s.label}: ${s.value}`).join('\n'),
});

export function ProductForm() {
  const { id } = useParams();
  const isNew = id === 'new';
  const { categories, artTypes } = useStore();
  const [form, setForm] = useState(isNew ? blank : null);
  const [loadedStock, setLoadedStock] = useState();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState('');
  const toast = useToast();
  const navigate = useNavigate();
  useTitle(isNew ? 'Add product' : 'Edit product');

  useEffect(() => {
    if (isNew) {
      setForm(blank);
      return;
    }
    api(`/admin/products/${encodeURIComponent(id)}`)
      .then(({ product }) => { setForm(toForm(product)); setLoadedStock(product.stock); })
      .catch((e) => setError(e.message));
  }, [id, isNew]);

  if (error) return <ErrorBox message={error} />;
  if (!form) return <Spinner />;
  const set = (changes) => setForm((f) => ({ ...f, ...changes }));
  const bind = (key) => ({ value: form[key], onChange: (e) => set({ [key]: e.target.value }) });

  const upload = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast('Choose an image up to 2 MB.', 'error'); return; }
    const body = new FormData();
    body.append('image', file);
    setBusy(true);
    try {
      const { url } = await api('/admin/images', { method: 'POST', body });
      setForm((f) => ({ ...f, images: [...f.images, url].slice(0, 6) }));
      toast('Photo uploaded. Save the product to keep it.');
    } catch (err) {
      toast(err.message, 'error');
    }
    setBusy(false);
  };

  const addLink = () => {
    if (!/^https:\/\/\S+$/.test(link.trim())) { toast('Paste a link that starts with https://', 'error'); return; }
    set({ images: [...form.images, link.trim()].slice(0, 6) });
    setLink('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const body = {
      ...form,
      price: Number(form.price), mrp: Number(form.mrp), stock: Number(form.stock), loadedStock,
      highlights: form.highlights.split('\n').filter((l) => l.trim()),
      specs: form.specs.split('\n').filter((l) => l.includes(':')).map((l) => {
        const [label, ...rest] = l.split(':');
        return { label, value: rest.join(':') };
      }),
    };
    try {
      await api(isNew ? '/admin/products' : `/admin/products/${id}`, { method: isNew ? 'POST' : 'PUT', body });
      toast('Product saved.');
      navigate('/admin/products');
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head"><h1>{isNew ? 'Add product' : 'Edit product'}</h1><Link to="/admin/products">Back to products</Link></div>
      <form className="panel form" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Product name" wide><input {...bind('name')} required minLength={3} maxLength={150} /></Field>
          <Field label="Brand"><input {...bind('brand')} required maxLength={60} /></Field>
          <Field label="Category">
            <select value={form.category} onChange={(e) => {
              const art = categories.find((c) => c.slug === e.target.value).art;
              set({ category: e.target.value, art: { ...form.art, type: art } });
            }}>{categories.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}</select>
          </Field>
          <Field label="Selling price (₹)" hint="Including GST"><input {...bind('price')} type="number" min="1" step="1" required /></Field>
          <Field label="MRP (₹)"><input {...bind('mrp')} type="number" min="1" step="1" required /></Field>
          <Field label="Stock"><input {...bind('stock')} type="number" min="0" step="1" required /></Field>
          <Field label="Description" wide><textarea {...bind('description')} rows={4} maxLength={3000} /></Field>
          <Field label="Highlights" hint="One per line, up to 8"><textarea {...bind('highlights')} rows={5} /></Field>
          <Field label="Specifications" hint="One per line, as Label: value"><textarea {...bind('specs')} rows={5} /></Field>
        </div>
        <h2>Pictures</h2>
        <div className="photo-row">
          {form.images.map((url) => (
            <figure key={url}><img src={url} alt="" /><button type="button" className="link" onClick={() => set({ images: form.images.filter((u) => u !== url) })}>Remove</button></figure>
          ))}
          {form.images.length === 0 && <figure><ProductArt product={{ ...form, images: [] }} /><figcaption className="muted small">Illustration</figcaption></figure>}
        </div>
        <div className="form-grid">
          <Field label="Upload a photo" hint="JPG, PNG or WebP up to 2 MB"><input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={busy || form.images.length >= 6} /></Field>
          <div className="field">
            <span>Or paste an image link</span>
            <div className="range">
              <input type="url" value={link} onChange={(e) => setLink(e.target.value)} aria-label="Image link" placeholder="https://" />
              <button type="button" className="btn btn-outline" onClick={addLink}>Add</button>
            </div>
          </div>
          <Field label="Illustration shape"><select value={form.art.type} onChange={(e) => set({ art: { ...form.art, type: e.target.value } })}>{artTypes.map((a) => <option key={a}>{a}</option>)}</select></Field>
          <Field label="Illustration colour"><input type="color" value={form.art.color} onChange={(e) => set({ art: { ...form.art, color: e.target.value } })} /></Field>
        </div>
        <label className="check"><input type="checkbox" checked={form.featured} onChange={(e) => set({ featured: e.target.checked })} />Feature on the home page</label>
        <label className="check"><input type="checkbox" checked={form.active} onChange={(e) => set({ active: e.target.checked })} />Visible in the store</label>
        <button className="btn" disabled={busy}>Save product</button>
      </form>
    </>
  );
}
