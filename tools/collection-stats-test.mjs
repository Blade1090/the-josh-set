import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const realParser=read('app.js').split('\n').find(x=>x.startsWith('function parseCSV('));
assert.ok(realParser);
const store=new Map(),window={},document={readyState:'loading',addEventListener(){}};
const context=vm.createContext({window,document,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});
vm.runInContext(realParser+'\n'+read('collection-stats-v001.js'),context);
const s=window.SHELFCHECK_STATS,header='Platform,Category,UserRecordType,Title,CreatedAt,YourPrice,PricePaid,Country,Publisher,Genre';
const csv=[header,'Sony PlayStation 4,Games,Owned,"Game, A","Jun 3, 2026",20,10,US,Publisher,"Action, RPG"','Sony PlayStation 4,Games,Owned,Game B,"Nov 3, 2025",?,-1,US,Missing Field,Missing Field','Sony PlayStation 4,Games,Owned,Game C,?,30,?,JP,Publisher,RPG','Nintendo Switch,Games,Owned,Game D,"Aug 21, 2026",40,?,JP,Publisher,RPG','Sony PlayStation 4,Games,Wishlist,Wish,"Jun 3, 2026",50,?,US,Publisher,RPG','Sony PlayStation 4,Systems,Owned,Console,"Jun 3, 2026",200,?,US,Publisher,RPG'].join('\r\n');
const i=s.parse('\uFEFF'+csv,'full','2026-12-15');
assert.equal(i.rows.length,4);assert.equal(i.rows[0].title,'Game, A');
const a=s.aggregate(i.rows.filter(r=>r.platform==='Sony PlayStation 4'),2026);
assert.equal(a.count,3);assert.equal(a.dated.length,1);assert.equal(a.monthly[5],1);assert.equal(a.unknown,1);assert.equal(a.prior,1);assert.equal(a.value,50);assert.equal(a.spent,10);assert.equal(a.paid.length,1);
assert.equal(s.date('Feb 30, 2026'),null);assert.equal(s.date('Aug 21, 2026'),'2026-08-21');assert.equal(s.price('-1.0'),null);
assert.throws(()=>s.parse('foo,bar\n1,2','bad','2026-12-15'));
let state=s.addInventory({version:1,inventories:[],history:[]},i);
state=s.addInventory(state,s.parse(header+'\nSony PlayStation 4,Games,Owned,Old,"Jan 1, 2026",10,?,US,Publisher,Action','old','2026-08-21'));
assert.equal(state.inventories.length,2);assert.equal(state.history.length,2);assert.equal(state.history[0].count,1);assert.equal(state.history[1].count,3);
state=s.addInventory(state,i);assert.equal(state.history.length,2);assert.equal(state.inventories.length,2);
assert.equal(store.size,0,'pure stats calculations must not mutate storage');
console.log('collection stats: parsing, scope, date, price, history and no-write assertions passed');

const records=s.collectionRecords(s.parse(header+',metacritic,Developer,ReleaseType\nPS4,Games,Owned,A,2026-01-01,20,10,US,P,Action,90,D,Official\nPS4,Games,Owned,B,2026-01-02,4,?,US,P,Action,33,D,Official\nPS4,Games,Owned,C,2026-01-03,0,0,US,P,Action,Missing Field,D,Official\nPS4,Games,Owned,D,2026-01-05,?,0,US,P,Action,101,D,Official','records','2026-12-15').rows);
assert.equal(records.mean,12);assert.equal(records.median,12);assert.equal(records.longest,3);assert.equal(records.rated.length,2);assert.equal(records.meanRating,61.5);assert.equal(records.paid.length,1);assert.equal(records.valued[0].title,'B');assert.equal(records.valued.at(-1).title,'A');assert.equal(records.bands.reduce((n,b)=>n+b[1],0),2);assert.equal(records.bargains.length,1);assert.equal(records.days,4);
const play=s.playtimeRecords([{title:'Long',h:50},{title:'Short',h:3},{title:'Unknown',h:null},{title:'Zero',h:0}],x=>x.h);assert.equal(play.known.length,2);assert.equal(play.long.x.title,'Long');assert.equal(play.short.x.title,'Short');assert.equal(play.total,53);assert.equal(play.mean,26.5);assert.equal(s.collectionRecords([]).median,null);assert.equal(s.playtimeRecords([],()=>null).long,null);
console.log('collection records: price/paid separation, score coverage, streak, bands, HLTB extrema and empty data passed');

const games=[{id:1,title:'A'},{id:2,title:'B'},{id:3,title:'C'},{id:4,title:'D'}];
const mapped=s.matchRouletteRecords([
 {title:'A [Premium Edition]',platform:'PS4',rating:97,value:15,date:'2026-01-01'},
 {title:'B',platform:'PS4',rating:33,value:4,date:'2025-01-01'},
 {title:'Bundle',platform:'PS4',rating:99,value:90,date:'2024-01-01'},
 {title:'D',platform:'Nintendo Switch',rating:100,value:1,date:'2023-01-01'},
 {title:'A',platform:'PS4',rating:97,value:16,date:'2026-02-01'}
],games,{normalize:v=>String(v).toLowerCase(),products:k=>k==='bundle'?{ids:[3,4]}:null});
assert.equal(mapped.size,2);assert.equal(mapped.get(1).rating,97);assert.equal(mapped.get(1).value,null);assert.equal(mapped.get(1).date,'2026-01-01');assert.equal(mapped.get(2).rating,33);
const rw={},rd={readyState:'loading',createElement:()=>({textContent:''}),head:{appendChild(){}},addEventListener(){}};
vm.runInContext(read('shelf-roulette-v001.js'),vm.createContext({window:rw,document:rd}));
const rr=rw.SHELFCHECK_ROULETTE,ps=[{id:1,title:'A',h:5},{id:2,title:'B',h:41},{id:3,title:'C',h:0},{id:4,title:'D',h:6},{id:5,title:'E',h:50}];
const meta=new Map([[1,{rating:90,value:19,date:'2026-01-01'}],[2,{rating:33,value:9,date:'2025-01-01'}],[3,{rating:80,value:50,date:'2026-03-01'}],[4,{rating:null,value:0,date:null}],[5,{rating:60,value:10,date:'2026-04-01'}]]);
const mode=(id,ready=true)=>Array.from(rr.filterMode(id,ps,ps,meta,x=>x.h,x=>x.id!==4,ready),x=>x.id);
assert.equal(rr.modes.length,10);
for(const [id,expected] of Object.entries({classic:[1,2,3,4,5],dumpster:[2],critical:[1],gems:[1],quick:[1],commitment:[2,5],expensive:[3],dust:[2],cheap:[2],blind:[]}))assert.deepEqual(mode(id),expected,id);
assert.deepEqual(mode('dumpster',false),[]);assert.deepEqual(mode('quick',false),[1]);
assert.deepEqual(Array.from(rr.filterMode('blind',ps,ps,meta,x=>x.h,()=>true,true),x=>x.id),[4]);
console.log('roulette modes: all ten rules, missing data, exact identity matching and compilation isolation passed');

const cb=s.completionBreakdown([{id:1},{id:2},{id:3},{id:4}],new Set([1,3]),
 {publishers:{lrg:'Limited Run Games',rag:'Red Art Games'},ids:{1:[1,'lrg',1,3],2:[5,'lrg,rag',0,3],4:[1,'rag',-1,3]}},
 {bits:{US:1,NA:2,EU:8},map:[[1,1],[2,10],[3,8]]});
assert.deepEqual(JSON.parse(JSON.stringify(cb.publishers)),[['Limited Run Games',1,2],['Red Art Games',0,2]]);
assert.deepEqual(JSON.parse(JSON.stringify(cb.regions)),[['Europe',1,2],['No confirmed region yet',0,1],['North American listing',0,1],['US-verified',1,1]]);
assert.deepEqual(JSON.parse(JSON.stringify(s.completionBreakdown([{id:1}],new Set(),null,null))),{publishers:[],regions:[]});
console.log('completion breakdown: multi-publisher, multi-region, unknown region and missing layers passed');
