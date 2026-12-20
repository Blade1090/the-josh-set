// Unit test for the reprint / restock diff rules (tools/lib/reprint-watch.mjs). No network.
import assert from 'node:assert/strict';
import { isPs4Product, snapshot, diffSnapshots } from './lib/reprint-watch.mjs';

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
console.log('PASS: reprint watch - PS4 product detection, status/restock/sold-out/price/reprint-tag/new-printing/new-release/unmatched/removed events, ordering, no-op diff.');
