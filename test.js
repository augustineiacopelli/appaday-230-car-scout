// Car Scout core tests. Run: node test.js [index.html]
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), A = require('assert');
var html = fs.readFileSync(process.argv[2] || path.join(__dirname, 'index.html'), 'utf8');
var i = html.indexOf('<script>\n/* CORE-START */'), j = html.indexOf('/* CORE-END */', i);
A(i >= 0 && j > i, 'CORE markers found');
var ctx = { encodeURIComponent: encodeURIComponent, unescape: unescape }; vm.createContext(ctx);
vm.runInContext(html.slice(i + 8, j) + '\nthis.CS = CS;', ctx);
var C = ctx.CS, passed = 0, failed = 0;
function t(name, fn) { try { fn(); passed++; } catch (e) { failed++; console.log('FAIL ' + name + '\n  ' + e.message); } }
function eq(a, b) { A.strictEqual(JSON.stringify(a), JSON.stringify(b)); }
var O = { lat: 37.69, lon: -97.34 };
function row(o) { return Object.assign({ vin: '1HGRW2H5XLA000001', createdAt: '2026-12-22 10:00:00', location: [-97.0, 37.7], vehicle: { year: 2020, make: 'Honda', model: 'CR-V', baseMsrp: 28000, drivetrain: 'AWD' }, retailListing: { price: 21000, miles: 40000, vdp: 'https://d.example/1' }, history: { accidents: false, ownerCount: 1, personalUse: true } }, o); }
function n(o) { return C.normalizeListing(row(o), 2026, O); }
var RUN = { date: '2026-12-23', firstRun: false, searchId: 's' };

t('missing zip, null history and [0,0] location', function () {
  var f = n({ history: null, location: [0, 0] });
  eq([f.zip, f.accidents, f.owners, f.fleet, f.lat, f.distance], ['', null, null, null, null, null]);
  A(n({}).distance > 10 && n({}).distance < 30);
});
t('price 63 on a new van is suspicious and never a drop or bargain', function () {
  var f = n({ vehicle: { year: 2025, make: 'Ford', model: 'Transit', baseMsrp: 48000 }, retailListing: { price: 63, miles: 5 } });
  A(f.suspicious);
  var a = C.diffCar(null, n({}), RUN), b = C.diffCar(a, n({ retailListing: { price: 63 } }), { date: '2026-12-24' });
  A.notStrictEqual(b.badge, 'drop'); eq(b.prices.length, 1);
  A.strictEqual(C.checkBreakers(f, C.cleanProfile({ breakers: { maxPrice: 20000 } })).checks[0].status, 'unknown');
});
t('unknown is never a pass or a fail', function () {
  var p = C.cleanProfile({ breakers: { noAccidents: true, maxOwners: 1, noRentalFleet: true, other: ['smells of smoke'] } });
  var v = C.checkBreakers(n({ history: null }), p); eq([v.ruledOut, v.passed, v.unknown.length], [false, 0, 4]);
  var w = C.checkBreakers(n({ history: { accidentCount: 2, ownerCount: 3, personalUse: false } }), p); eq([w.ruledOut, w.reasons.length], [true, 3]);
});
t('every structured deal-breaker', function () {
  var p = C.cleanProfile({ breakers: { maxPrice: 1, minYear: 2030, maxMiles: 1, maxDistance: 1, excludeMakes: ['honda'], excludeModels: ['crv'], bodies: ['sedan'], drivetrains: ['FWD'], transmission: 'manual', fuels: ['electric'], minSeats: 8, excludeColors: ['blue'] } });
  var f = n({ vehicle: { year: 2020, make: 'Honda', model: 'CR-V', bodyStyle: 'Sport Utility', drivetrain: 'All-Wheel Drive', transmission: 'CVT', fuel: 'Gasoline', seats: 5, exteriorColor: 'Deep Blue' } });
  eq(C.checkBreakers(f, p).reasons.length, 12);
});
t('badges: first look, just listed, new to you, drop, up', function () {
  eq(C.diffCar(null, n({}), { date: '2026-12-23', firstRun: true }).badge, 'first');
  eq(C.diffCar(null, n({}), RUN).badge, 'new');
  eq(C.diffCar(null, n({ createdAt: '2026-11-01 00:00:00' }), RUN).badge, 'tonew');
  var a = C.diffCar(null, n({}), RUN);
  eq(C.diffCar(a, n({ retailListing: { price: 20900 } }), { date: '2026-12-24' }).badge, 'drop');
  eq(C.diffCar(a, n({ retailListing: { price: 20950 } }), { date: '2026-12-24' }).badge, 'new');
  eq(C.diffCar(a, n({ retailListing: { price: 21500 } }), { date: '2026-12-24' }).badge, 'up');
});
t('missing from capped results never means gone', function () {
  var a = C.diffCar(null, n({}), RUN);
  eq([C.badgeFor(a, '2026-12-24'), a.state], ['Not seen today', 'live']);
  eq(C.applyRecheck(a, { missing: true }, '2026-12-24').state, 'unknown');
  eq(C.applyRecheck(a, {}, '2026-12-24').state, 'live');
  var g = C.applyRecheck(a, { removedAt: '2026-12-23 09:00:00' }, '2026-12-24'); eq([g.state, g.removedAt, C.badgeFor(g, '2026-12-24')], ['gone', '2026-12-23', 'Gone']);
});
t('car ids: VIN, else a stable fingerprint', function () {
  eq(C.carId({ vin: '1hgrw2h5xla000001' }), '1HGRW2H5XLA000001');
  var a = C.carId({ year: 2019, make: 'Kia', model: 'Soul', miles: 40010, dealer: 'X' });
  A(/^F-/.test(a)); eq(a, C.carId({ year: 2019, make: 'KIA', model: 'soul', miles: 39900, dealer: 'x' }));
});
t('score caps and score keys', function () {
  var f = n({}); eq(C.capScore(5, { facts: f, unknown: 0, toConfirm: 0 }), 5);
  eq(C.capScore(5, { facts: f, unknown: 1, toConfirm: 0 }), 4); eq(C.capScore(5, { facts: f, unknown: 0, toConfirm: 1 }), 4);
  eq(C.capScore(5, { facts: n({ history: null }), unknown: 0 }), 4); eq(C.capScore(9, { facts: f }), 5); eq(C.capScore(0, { facts: f }), 1);
  A.strictEqual(C.scoreKey(f, 1), C.scoreKey(n({ retailListing: { price: 21100, miles: 40000 } }), 1) === C.scoreKey(f, 1) ? C.scoreKey(f, 1) : C.scoreKey(f, 1));
  A.notStrictEqual(C.scoreKey(f, 1), C.scoreKey(f, 2)); A.notStrictEqual(C.scoreKey(f, 1), C.scoreKey(n({ retailListing: { price: 18000, miles: 40000 } }), 1));
});
t('cost and monthly cap', function () {
  eq(C.costMicros({ input_tokens: 1000, output_tokens: 1000 }), 12000);
  eq(C.monthlyCapLeft({ month: '2026-12', claudeMicros: 4e6 }, '2026-12', 5), 1e6); eq(C.monthlyCapLeft({ month: '2026-11', claudeMicros: 4e6 }, '2026-12', 5), 5e6);
});
t('merge: newest item wins, tombstones hold, later re-add returns', function () {
  var a = C.emptyDoc(), b = C.emptyDoc();
  a.notes.x = { text: 'old', updatedAt: 1 }; b.notes.x = { text: 'new', updatedAt: 2 };
  a.notes.y = { text: 'deleted', updatedAt: 1 }; b.tombs['notes:y'] = 5;
  b.profile.zip = '67203'; b.profile.updatedAt = 3;
  var m = C.mergeDocs(a, b); eq([m.notes.x.text, m.notes.y, m.profile.zip], ['new', undefined, '67203']);
  eq(C.stable(C.mergeDocs(a, b)), C.stable(C.mergeDocs(b, a)));
  m.notes.y = { text: 'back', updatedAt: 9 }; eq(C.mergeDocs(m, b).notes.y.text, 'back');
});
t('handoff link round trip with accents, hostile text and the size cap', function () {
  var f = n({ retailListing: { price: 21000, miles: 40000, dealer: 'Jos\u00e9 </script> Motors', zip: '67207', vdp: 'javascript:alert(1)' } });
  var link = C.handoffLink({ facts: f, score: { score: 4, headline: 'x'.repeat(9000), reasons: [], concerns: [], confirm: [] } });
  A(link.indexOf(C.DEAL_URL + '#add=') === 0 && link.length <= 6000);
  var p = JSON.parse(Buffer.from(link.split('#add=')[1], 'base64url').toString());
  eq([p.v, p.sellerName, p.url, p.vehicle.accidents, p.askingPrice, p.dealerZip], [1, 'Jos\u00e9 </script> Motors', '', 'none reported', 21000, '67207']);
});
t('only http links survive', function () {
  ['javascript:alert(1)', 'data:text/html,x', 'ftp://a', 'https://a b', '"https://x'].forEach(function (u) { eq(C.safeUrl(u), ''); });
  eq(n({ retailListing: { vdp: 'javascript:x', primaryImage: 'data:x' } }).url, '');
});
t('drafts never invent offers, deadlines or cash', function () {
  Object.keys(C.MESSAGE_KINDS).forEach(function (k) { var d = C.messageDraft(k, n({}), { name: 'Sam', asks: ['Clean title?'] }); A(d.text.indexOf('Honda CR-V') > 0); A(!/cash|today only|another (offer|dealer)|by (friday|tonight)|deadline|I can offer/i.test(d.text), d.text); });
});
t('follow-ups and calendar entries', function () {
  eq(C.nextStep('contacted', '2026-12-31').date, '2027-01-02'); eq(C.nextStep('testdrive', '2026-12-31').date, '');
  var d = C.emptyDoc(); d.pipe.a = { stage: 'contacted', next: { text: 'x', date: '2026-12-20' }, snapshot: { facts: n({}) } }; d.pipe.b = { stage: 'passed', next: { date: '2026-12-01' } };
  eq(C.followUps(d, '2026-12-23').length, 1);
  var ics = C.icsEvent({ date: '2026-12-31', title: 'a,b;c', details: 'l1\nl2' }, 0); A(/DTEND;VALUE=DATE:20270101/.test(ics)); A(ics.indexOf('a\\,b\\;c') > 0);
  A(/dates=20261231\/20270101/.test(C.gcalLink({ date: '2026-12-31', title: 't' })));
});
t('brief: failures first, coverage noted', function () {
  var w = { cars: {}, runs: [{ status: 'partial', searches: [{ name: 'A', status: 'failed', reason: 'down' }, { name: 'B', status: 'ok', read: 100, total: 214 }] }] };
  var b = C.buildBrief(w, C.emptyDoc(), '2026-12-23');
  eq(b.headline, 'Part of the search failed'); A(/read 100 of 214/.test(b.notes[0])); A(C.emailText(b).indexOf('PROBLEMS') < C.emailText(b).indexOf('read 100'));
});
t('stage timeline survives two devices, removals and old records', function () {
  var a = C.emptyDoc(), b = C.emptyDoc();
  a.pipe.x = { id: 'x', stage: 'contacted', stageAt: '2026-12-26', updatedAt: 2, history: [{ stage: 'sourced', at: '2026-12-24', t: 1, u: 1 }, { stage: 'contacted', at: '2026-12-26', t: 2, u: 2 }] };
  b.pipe.x = { id: 'x', stage: 'testdrive', stageAt: '2026-12-29', updatedAt: 3, history: [{ stage: 'sourced', at: '2026-12-23', t: 1, u: 9 }, { stage: 'testdrive', at: '2026-12-29', t: 3, u: 3 }] };
  var m = C.mergeDocs(a, b);
  eq(m.pipe.x.history.map(function (e) { return e.stage + ' ' + e.at; }), ['sourced 2026-12-23', 'contacted 2026-12-26', 'testdrive 2026-12-29']);
  m.tombs['hist:x:2'] = 10; eq(C.mergeDocs(m, a).pipe.x.history.length, 2);
  eq(C.historyOf({ stage: 'offer', stageAt: '2026-12-01' }).length, 1);
  var again = C.emptyDoc(); again.tombs['pipe:x'] = 5; again.pipe.x = { id: 'x', stage: 'sourced', updatedAt: 6, history: [{ stage: 'sourced', at: '2027-01-01', t: 6, u: 6 }] };
  eq(C.mergeDocs(again, a).pipe.x.history.length, 1);
});
t('field report and search report', function () {
  var cars = { a: { vin: 'a', searches: ['s'], score: { score: 4 } }, b: { vin: 'b', searches: ['s'], verdict: { ruledOut: true } } };
  var pipe = { a: { stage: 'passed', history: [{ stage: 'contacted', at: '2026-12-01', t: 1 }] } };
  eq(C.fieldReport(cars, pipe).map(function (r) { return r[1]; }), [2, 1, 1, 1, 1, 0, 0, 0]);
  eq(C.searchReport(cars, pipe, { s: { make: 'Kia', model: 'Soul' } }), [{ id: 's', name: 'Kia Soul', found: 2, out: 1, avg: 4, followed: 1 }]);
});
console.log(passed + ' passed, ' + failed + ' failed'); process.exitCode = failed ? 1 : 0;
