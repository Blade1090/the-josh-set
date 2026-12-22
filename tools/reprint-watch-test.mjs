// Unit test for the reprint / restock diff rules (tools/lib/reprint-watch.mjs). No network.
import assert from 'node:assert/strict';
import { isPs4Product, snapshot, diffSnapshots, fromNewsPost, fromWooProduct, mergeSnapshot } from './lib/reprint-watch.mjs';

const P = (id, title, { tags = [], available = false, price = '34.99', handle } = {}) => ({ id, title, handle: handle || title.toLowerCase().replace(/[^a-z0-9]+/g, '-'), tags, published_at: '2026-01-01', updated_at: '2026-01-01', variants: [{ id: id * 10, title: 'Default', available, price, sku: null }] });

assert.equal(isPs4Product(P(1, 'Limited Run #250: A Hole New World (PS4)')), true);
assert.equal(isPs4Product(P(2, 'Some Game (Switch)')), false);
assert.equal(isPs4Product(P(3, 'Some Game Standard Edition (Switch, PS5, PS4)')), true);
assert.equal(isPs4Product(P(4, 'Some Game (PS5)')), false);
assert.equal(isPs4Product(P(5, 'Soundtrack Vinyl', { tags: ['Vinyl'] })), false);

const ids = { 'game a': 101, 'game b': 102, 'game c': 103 };
const resolve = (t) => ids[t.toLowerCase().replace(/\s*\(ps4\)|\s*reprint/g, '').trim()] ?? null;
const prev = snapshot([
  P(1, 'Game A (PS4)', { tags: ['In Production'], available: false }),
  P(2, 'Game B (PS4)', { tags: ['Shipping Complete'], available: false }),
  P(3, 'Game C (PS4)', { available: true, price: '29.99' }),
  P(9, 'Gone Game (PS4)', { available: false }),
], 'Test Pub');
const next = snapshot([
  P(1, 'Game A (PS4)', { tags: ['Shipping Complete'], available: false }),
  P(2, 'Game B (PS4)', { tags: ['Shipping Complete'], available: true }),
  P(3, 'Game C (PS4)', { available: false, price: '24.99', tags: ['Reprint'] }),
  P(4, 'Game A Reprint (PS4)', { available: true }),
  P(5, 'Brand New (PS4)', { available: true }),
  P(6, 'Game Not In Census (PS4)', { available: true }),
], 'Test Pub');
// Resolver for this fixture: 'Brand New' maps to a census identity that had no product before.
const res2 = (t) => (/brand new/i.test(t) ? 104 : resolve(t));
const ev = diffSnapshots(prev, next, res2);
const kinds = (k) => ev.filter((e) => e.kind === k).map((e) => e.productId);
assert.deepEqual(kinds('STATUS'), [1], 'In Production -> Shipping Complete is a status event');
assert.deepEqual(ev.find((e) => e.kind === 'STATUS').to, 'shipped');
assert.deepEqual(kinds('RESTOCK'), [2], 'unavailable -> available is a restock');
assert.deepEqual(kinds('SOLD_OUT'), [3]);
assert.deepEqual(kinds('PRICE'), [3]);
assert.deepEqual(kinds('REPRINT_TAG'), [3], 'a new Reprint tag is reported');
assert.deepEqual(kinds('NEW_PRINTING'), [4], 'a new product for an identity that already had one is a new printing');
assert.deepEqual(kinds('NEW_RELEASE'), [5]);
assert.deepEqual(kinds('NEW_UNMATCHED'), [6], 'unmatched new products are surfaced as possible omissions');
assert.deepEqual(kinds('REMOVED'), [9]);
assert.equal(ev[0].kind, 'NEW_PRINTING', 'reprints sort first');
assert.deepEqual(diffSnapshots(next, next, res2), [], 'identical snapshots produce no events');
// Adapters for the sources that do not run on Shopify.
const post = (id, title) => ({ id, link: 'https://x/' + id, date: '2026-12-01', modified: '2026-12-01', title: { rendered: title } });
const news = snapshot([post(1, 'Game A | PlayStation 4, Nintendo Switch | Label'), post(2, 'Game&#8217;s End | PlayStation 5'), post(3, 'Game B &#038; More | PlayStation 4')].map(fromNewsPost), 'News');
assert.deepEqual(news.products.map((p) => p.title), ['Game A (PS4)', 'Game B & More (PS4)'], 'only PS4 announcements, entities decoded, platform list folded to (PS4)');
const later = mergeSnapshot(news, snapshot([post(9, 'Game A Reprint | PlayStation 4')].map(fromNewsPost), 'News'));
assert.deepEqual(diffSnapshots(news, later, resolve).map((e) => e.kind), ['NEW_PRINTING'], 'an incremental news fetch reports the new post and no removals');
const woo = snapshot([{ id: 5, name: 'Game C &#8211; PS4', permalink: 'https://y/5', prices: { price: '3999', currency_minor_unit: 2 }, categories: [], is_in_stock: true, is_purchasable: true }].map(fromWooProduct), 'Woo');
assert.deepEqual([woo.products[0].title, woo.products[0].available, woo.products[0].priceMin], ['Game C – PS4', true, 39.99]);

console.log('PASS: reprint watch - PS4 product detection, status/restock/sold-out/price/reprint-tag/new-printing/new-release/unmatched/removed events, ordering, no-op diff.');
