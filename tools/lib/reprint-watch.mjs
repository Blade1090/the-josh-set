// Reprint / restock watch: pure functions (no I/O) so the diff rules are testable.
// Input is a publisher's Shopify products.json feed (the publisher's own store data; no social media).

const PS4 = /\(\s*ps4\s*\)|\bps4\b|playstation\s*4/i;
const OTHER_ONLY = /\((?:[^)]*\b(switch|ps5|xbox|vita|pc|steam)\b)[^)]*\)/i;
// Tags worth tracking: shipping state, reprint/vault/restock markers, pre-order state.
const TRACKED_TAG = /shipping|in production|pre-?order|reprint|restock|vault|archive|sold out|second print|limited/i;

export function isPs4Product(p) {
  const t = String(p.title || ''), tags = (p.tags || []).map(String), handle = String(p.handle || '');
  if (/\(\s*ps4\s*\)/i.test(t)) return true;
  if (OTHER_ONLY.test(t) && !PS4.test(t)) return false;
  return tags.some((g) => /^ps4$|^playstation 4$/i.test(g)) || /(^|-)ps4(-|$)/i.test(handle) || PS4.test(t);
}

export function normalizeProduct(p, publisher) {
  const variants = (p.variants || []).map((v) => ({ id: v.id, title: v.title, available: v.available === true, price: v.price != null ? Number(v.price) : null, sku: v.sku || null }));
  return {
    publisher, id: p.id, handle: p.handle, title: p.title,
    tags: (p.tags || []).map(String).filter((g) => TRACKED_TAG.test(g)).sort(),
    available: variants.some((v) => v.available), variants,
    priceMin: variants.map((v) => v.price).filter((n) => Number.isFinite(n)).reduce((a, b) => Math.min(a, b), Infinity),
    publishedAt: p.published_at || null, updatedAt: p.updated_at || null,
  };
}

export function snapshot(feedProducts, publisher) {
  const products = feedProducts.filter(isPs4Product).map((p) => normalizeProduct(p, publisher));
  for (const p of products) if (!Number.isFinite(p.priceMin)) p.priceMin = null;
  products.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return { publisher, products };
}

const shippingState = (tags) => tags.find((g) => /shipping complete/i.test(g)) ? 'shipped'
  : tags.find((g) => /in production/i.test(g)) ? 'in production'
  : tags.find((g) => /pre-?order/i.test(g)) ? 'preorder'
  : tags.find((g) => /^shipping$/i.test(g)) ? 'shipping' : null;

// Diff two snapshots of the same publisher. `resolve(title) -> census id | null`.
// Event kinds:
//   NEW_PRINTING   a new PS4 product for an identity that already had one (reprint, variant, new edition)
//   NEW_RELEASE    a new PS4 product for an identity with no earlier product in this feed
//   NEW_UNMATCHED  a new PS4 product matching no census identity (possible census omission)
//   RESTOCK        a product went from no available variant to at least one
//   SOLD_OUT       the reverse
//   STATUS         the shipping state tag changed (e.g. In Production -> Shipping Complete)
//   REPRINT_TAG    a reprint/restock/second-print tag appeared
//   PRICE          the lowest variant price changed
//   REMOVED        the product left the feed (delisted or archived out of the store)
export function diffSnapshots(prev, next, resolve = () => null) {
  const before = new Map((prev?.products || []).map((p) => [String(p.id), p]));
  const after = new Map((next?.products || []).map((p) => [String(p.id), p]));
  const idsBefore = new Set([...before.values()].map((p) => resolve(p.title)).filter(Boolean));
  const ev = [];
  const base = (p) => ({ publisher: next.publisher, productId: p.id, title: p.title, handle: p.handle, censusId: resolve(p.title) });
  for (const [k, p] of after) {
    const o = before.get(k);
    if (!o) {
      const id = resolve(p.title);
      ev.push({ kind: !id ? 'NEW_UNMATCHED' : idsBefore.has(id) ? 'NEW_PRINTING' : 'NEW_RELEASE', ...base(p), available: p.available, state: shippingState(p.tags) });
      continue;
    }
    if (!o.available && p.available) ev.push({ kind: 'RESTOCK', ...base(p) });
    if (o.available && !p.available) ev.push({ kind: 'SOLD_OUT', ...base(p) });
    const s0 = shippingState(o.tags), s1 = shippingState(p.tags);
    if (s0 !== s1) ev.push({ kind: 'STATUS', ...base(p), from: s0, to: s1 });
    const rp = p.tags.filter((g) => /reprint|restock|second print/i.test(g) && !o.tags.includes(g));
    if (rp.length) ev.push({ kind: 'REPRINT_TAG', ...base(p), tags: rp });
    if (o.priceMin != null && p.priceMin != null && o.priceMin !== p.priceMin) ev.push({ kind: 'PRICE', ...base(p), from: o.priceMin, to: p.priceMin });
  }
  for (const [k, o] of before) if (!after.has(k)) ev.push({ kind: 'REMOVED', ...base(o) });
  const order = ['NEW_PRINTING', 'RESTOCK', 'REPRINT_TAG', 'NEW_RELEASE', 'STATUS', 'NEW_UNMATCHED', 'PRICE', 'SOLD_OUT', 'REMOVED'];
  return ev.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || String(a.title).localeCompare(String(b.title)));
}

// Adapters: other sources mapped onto the Shopify product shape above, so the same diff rules apply.
const ENT = { amp: '&', quot: '"', apos: "'", rsquo: '’', lsquo: '‘', ndash: '–', mdash: '—', hellip: '…', nbsp: ' ', eacute: 'é' };
export const decode = (s) => String(s || '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&(\w+);/g, (m, n) => ENT[n] ?? m);

// Limited Game News (WordPress posts API): one post per announcement, titled "Game | PlayStation 4, Nintendo Switch | Label".
// It covers many labels but reports announcements, not stock, so its products are never "available".
export function fromNewsPost(post) {
  const [game, ...rest] = decode(post.title?.rendered).split(/\s*\|\s*/); const meta = rest.join(' | ');
  const ps4 = /playstation\s*4|\bps4\b/i.test(meta) || /playstation\s*4|\bps4\b/i.test(game);
  return { id: post.id, handle: post.link, title: game.trim() + (ps4 ? ' (PS4)' : meta ? ` (${meta})` : ''), tags: /reprint|restock|second print/i.test(decode(post.title?.rendered)) ? ['Reprint'] : [], variants: [], published_at: post.date, updated_at: post.modified };
}

// WooCommerce Store API (Pixelheart).
export function fromWooProduct(p) {
  const unit = 10 ** (p.prices?.currency_minor_unit ?? 2), n = Number(p.prices?.price);
  return { id: p.id, handle: p.permalink, title: decode(p.name), tags: (p.categories || []).map((c) => decode(c.name)).concat(p.is_on_backorder ? ['Pre-order'] : []),
    variants: [{ id: p.id, title: 'default', available: p.is_in_stock === true && p.is_purchasable === true, price: Number.isFinite(n) && n > 0 ? (n / unit).toFixed(2) : null, sku: p.sku || null }], published_at: null, updated_at: null };
}

// A news archive only grows: carry earlier posts forward and overlay the newly fetched ones, so nothing looks "removed".
export function mergeSnapshot(prev, next) {
  const m = new Map((prev?.products || []).map((p) => [String(p.id), p])); for (const p of next.products) m.set(String(p.id), p);
  return { ...next, products: [...m.values()].sort((a, b) => String(a.id).localeCompare(String(b.id))) };
}
