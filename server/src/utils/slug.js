import Product from '../models/Product.js';

export const slugify = (text) =>
  text.toLowerCase().replace(/\+/g, ' plus ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'product';

export async function uniqueSlug(name) {
  const base = slugify(name);
  let slug = base;
  for (let n = 2; await Product.exists({ slug }); n += 1) slug = `${base}-${n}`;
  return slug;
}
