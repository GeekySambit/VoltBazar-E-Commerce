import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import ProductCard from '../components/ProductCard.jsx';
import { Spinner, ErrorBox, Empty, Pagination } from '../components/ui.jsx';
import { useApi, useTitle } from '../lib/hooks.js';
import { useStore } from '../context/StoreContext.jsx';

const SORTS = [
  ['popular', 'Popular'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'],
  ['discount', 'Biggest discount'], ['rating', 'Customer rating'], ['newest', 'Newest'],
];

const RANGES = [
  ['Under ₹5,000', '', '5000'], ['₹5,000 to ₹25,000', '5000', '25000'],
  ['₹25,000 to ₹75,000', '25000', '75000'], ['Above ₹75,000', '75000', ''],
];

export default function Shop() {
  const { categories } = useStore();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const query = new URLSearchParams(params);
  query.set('limit', '12');
  const { data, error, loading, reload } = useApi(`/products?${query}`);

  const category = categories.find((c) => c.slug === params.get('category'));
  const q = params.get('q');
  const heading = q ? `Results for “${q}”` : category ? category.label : params.get('deals') ? 'Deals' : 'All products';
  useTitle(heading);

  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  useEffect(() => {
    setMin(params.get('min') || '');
    setMax(params.get('max') || '');
  }, [params]);

  // Any filter change goes back to page 1.
  const update = (changes) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next);
  };

  const brands = (params.get('brand') || '').split(',').filter(Boolean);
  const toggleBrand = (brand) => update({ brand: (brands.includes(brand) ? brands.filter((b) => b !== brand) : [...brands, brand]).join(',') });
  const filtered = ['brand', 'min', 'max', 'rating', 'inStock', 'deals'].some((k) => params.get(k));

  return (
    <div className="wrap page shop">
      <aside className={open ? 'filters open' : 'filters'} aria-label="Filters">
        <fieldset>
          <legend>Category</legend>
          <select value={params.get('category') || ''} onChange={(e) => update({ category: e.target.value, brand: '' })} aria-label="Category">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
          </select>
        </fieldset>
        <fieldset>
          <legend>Price in ₹</legend>
          <form className="range" onSubmit={(e) => { e.preventDefault(); update({ min, max }); }}>
            <input type="number" min="0" value={min} onChange={(e) => setMin(e.target.value)} placeholder="Min" aria-label="Minimum price" />
            <input type="number" min="0" value={max} onChange={(e) => setMax(e.target.value)} placeholder="Max" aria-label="Maximum price" />
            <button className="btn btn-outline">Go</button>
          </form>
          <div className="chips">
            {RANGES.map(([label, lo, hi]) => (
              <button key={label} type="button" className={(params.get('min') || '') === lo && (params.get('max') || '') === hi ? 'chip on' : 'chip'} onClick={() => update({ min: lo, max: hi })}>{label}</button>
            ))}
          </div>
        </fieldset>
        {data?.brands.length > 0 && (
          <fieldset>
            <legend>Brand</legend>
            {data.brands.map((b) => (
              <label key={b} className="check"><input type="checkbox" checked={brands.includes(b)} onChange={() => toggleBrand(b)} />{b}</label>
            ))}
          </fieldset>
        )}
        <fieldset>
          <legend>More</legend>
          <label className="check"><input type="checkbox" checked={params.get('inStock') === '1'} onChange={(e) => update({ inStock: e.target.checked ? '1' : '' })} />In stock only</label>
          <label className="check"><input type="checkbox" checked={params.get('deals') === '1'} onChange={(e) => update({ deals: e.target.checked ? '1' : '' })} />10% off or more</label>
          <label className="check"><input type="checkbox" checked={params.get('rating') === '4'} onChange={(e) => update({ rating: e.target.checked ? '4' : '' })} />Rated 4 stars and up</label>
        </fieldset>
        {filtered && <button className="btn btn-ghost" onClick={() => update({ brand: '', min: '', max: '', rating: '', inStock: '', deals: '' })}>Clear filters</button>}
      </aside>

      <section className="results">
        <div className="shop-head">
          <div>
            <h1>{heading}</h1>
            {data && <p className="muted">{data.total} {data.total === 1 ? 'product' : 'products'}</p>}
          </div>
          <div className="shop-tools">
            <button className="btn btn-outline filter-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide filters' : 'Filters'}</button>
            <select value={params.get('sort') || 'popular'} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort by">
              {SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
        </div>
        {error ? <ErrorBox message={error} onRetry={reload} />
          : loading && !data ? <Spinner />
          : data.items.length === 0 ? <Empty title="No products match" to="/shop" action="Show all products">Try a shorter search or remove a filter.</Empty>
          : (
            <div className={loading ? 'grid dim' : 'grid'}>
              {data.items.map((p) => <ProductCard key={p._id} product={p} />)}
            </div>
          )}
        {data && (
          <Pagination page={data.page} pages={data.pages} onChange={(page) => {
            const next = new URLSearchParams(params);
            next.set('page', page);
            setParams(next);
            window.scrollTo(0, 0);
          }} />
        )}
      </section>
    </div>
  );
}
