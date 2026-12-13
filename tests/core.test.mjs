import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from './load-core.mjs';

const c = loadCore();
const plain = (v) => JSON.parse(JSON.stringify(v)); // vm objects → this realm for deepEqual

const v2 = { id: 'r1', name: 'H', coffee: 20, recTemp: '92°C', stop: '3:30', pours: [
  { time: '0:00', g: 50 }, { time: '0:40', g: 120 }, { time: '1:30', g: 200 }, { time: '2:00', g: 300 }] };

test('parseMS / fmtMS convert m:ss and seconds', () => {
  assert.equal(c.parseMS('1:20'), 80);
  assert.equal(c.parseMS('0:05'), 5);
  assert.equal(c.parseMS(''), null);
  assert.equal(c.parseMS('abc'), null);
  assert.equal(c.fmtMS(75), '1:15');
});

test('parseMS accepts input without a colon (iOS number pad)', () => {
  assert.equal(c.parseMS('130'), 90);
  assert.equal(c.parseMS('045'), 45);
  assert.equal(c.parseMS('45'), 45);
  assert.equal(c.parseMS('5'), 5);
  assert.equal(c.parseMS('1030'), 630);
  assert.equal(c.parseMS('1.30'), 90);
  assert.equal(c.parseMS('1,30'), 90);
  assert.equal(c.parseMS('90'), null);
  assert.equal(c.parseMS('175'), null);
  assert.equal(c.parseMS('1:75'), null);
  assert.equal(c.normMS(' 130 '), '1:30');
  assert.equal(c.normMS('1:5x'), '1:5x');
  assert.equal(c.normMS(''), '');
  assert.equal(c.fmtMS(-3), '0:00');
});

test('parseNum accepts comma decimals and rejects non-positive', () => {
  assert.equal(c.parseNum('15,5'), 15.5);
  assert.equal(c.parseNum('18'), 18);
  assert.equal(c.parseNum('0'), null);
  assert.equal(c.parseNum(''), null);
  assert.equal(c.parseNum('x'), null);
});

test('migrateRecipeV2 turns start times into deadlines', () => {
  const m = c.migrateRecipeV2(v2);
  assert.deepEqual(plain(m.steps.map((s) => s.by)), ['0:40', '1:30', '2:00', '3:30']);
  assert.deepEqual(plain(m.steps.map((s) => s.g)), [50, 120, 200, 300]);
  assert.equal(m.steps.every((s) => s.closed === false), true);
  assert.equal(m.drawdown, '3:30');
  assert.equal(m.grind, null);
  assert.equal(m.needsCheck, false);
});

test('migrateRecipeV2 flags recipes without a stop time', () => {
  const m = c.migrateRecipeV2({ ...v2, stop: '' });
  assert.equal(m.needsCheck, true);
  assert.equal(m.steps[3].by, '');
});

test('scaleSteps scales to dose × ratio and reports per-step adds', () => {
  const m = c.migrateRecipeV2(v2);
  const s = c.scaleSteps(m, 15, 15);
  assert.deepEqual(plain(s.map((x) => x.g)), [38, 90, 150, 225]);
  assert.deepEqual(plain(s.map((x) => x.add)), [38, 52, 60, 75]);
  assert.equal(c.recipeTotal(m), 300);
  assert.equal(c.recipeRatio(m), 15);
});

test('phaseAt picks the step whose deadline has not passed', () => {
  const m = c.migrateRecipeV2(v2);
  assert.deepEqual(plain(c.phaseAt(m.steps, 10)), { kind: 'pour', idx: 0 });
  assert.deepEqual(plain(c.phaseAt(m.steps, 40)), { kind: 'pour', idx: 1 });
  assert.deepEqual(plain(c.phaseAt(m.steps, 9999)), { kind: 'end', idx: 4 });
});

test('phaseAt keeps a last step with no deadline active forever', () => {
  const steps = [{ g: 50, by: '0:40', closed: false }, { g: 300, by: '', closed: false }];
  assert.deepEqual(plain(c.phaseAt(steps, 9999)), { kind: 'pour', idx: 1 });
});

test('dialFor adds the zero offset, null when zero unknown', () => {
  assert.equal(c.dialFor(17, 3), 20);
  assert.equal(c.dialFor(17, -2), 15);
  assert.equal(c.dialFor(17, null), null);
});

test('beansKey normalises case and whitespace', () => {
  assert.equal(c.beansKey('  Ethiopia   Guji '), 'ethiopia guji');
});

test('normalizeBlob migrates v2 recipes and fills missing parts', () => {
  const n = c.normalizeBlob({ recipes: [v2], log: [], v: 2 });
  assert.equal(n.recipes[0].steps.length, 4);
  assert.deepEqual(plain(n.beans), []);
  assert.equal(n.grinder, null);
  assert.equal(c.normalizeBlob({ log: [] }).recipes, null);
});

test('normalizeBlob never lets an empty recipe list wipe recipes', () => {
  const n = c.normalizeBlob({ recipes: [], log: [{ id: 'e1' }], beans: ['A'], grinder: { zero: 9, history: [], u: 'dial' }, v: 4 });
  assert.equal(n.recipes, null);
  assert.deepEqual(plain(n.beans), ['A']);
  assert.equal(n.grinder.zero, 9);
  assert.equal(n.log.length, 1);
});

test('validateRecipe reports falling grams and bad times', () => {
  const m = c.migrateRecipeV2(v2);
  assert.deepEqual(plain(c.validateRecipe(m)), []);
  assert.ok(c.validateRecipe({ ...m, steps: [{ g: 50, by: '0:40' }, { g: 40, by: '1:00' }] }).length > 0);
  assert.ok(c.validateRecipe({ ...m, steps: [{ g: 50, by: '1:00' }, { g: 90, by: '0:40' }] }).length > 0);
  assert.ok(c.validateRecipe({ ...m, name: ' ' }).length > 0);
  assert.ok(c.validateRecipe({ ...m, coffee: 0 }).length > 0);
  assert.deepEqual(plain(c.validateRecipe({ ...m, steps: [{ g: 50, by: '0:40' }, { g: 90, by: '' }] })), []);
});

test('normalizeBlob coerces recipe and log numbers so markup cannot ride in', () => {
  const evil = '"><img src=x onerror=alert(1)>';
  const n = c.normalizeBlob({
    recipes: [{ id: 'x', name: 'N', coffee: evil, grind: evil, steps: [{ g: evil, by: '0:40', closed: 'yes' }], drawdown: '' }],
    log: [{ id: 'e', dose: evil, ratio: '15', tot: evil, grindClicks: evil, grindZero: '3', ice: evil }],
  });
  const r = n.recipes[0];
  assert.equal(r.coffee, 0); assert.equal(r.grind, null);
  assert.equal(r.steps[0].g, 0); assert.equal(r.steps[0].closed, true);
  const e = n.log[0];
  assert.equal(e.dose, null); assert.equal(e.ratio, 15); assert.equal(e.tot, null);
  assert.equal(e.grindClicks, null); assert.equal(e.grindZero, 3); assert.equal(e.ice, null);
});

test('upsertById replaces by id, appends when the id is gone', () => {
  const list = [{ id: 'a', v: 1 }, { id: 'b', v: 2 }];
  assert.deepEqual(plain(c.upsertById(list, { id: 'b', v: 9 })), [{ id: 'a', v: 1 }, { id: 'b', v: 9 }]);
  assert.deepEqual(plain(c.upsertById([{ id: 'a', v: 1 }], { id: 'z', v: 3 })), [{ id: 'a', v: 1 }, { id: 'z', v: 3 }]);
});

test('importKind tells full backups from per-beans exports', () => {
  assert.equal(c.importKind({ recipes: [], log: [], v: 4 }), 'full');
  assert.equal(c.importKind({ log: [] }), 'full');
  assert.equal(c.importKind({ beans: 'Kenya', log: [], v: 4 }), 'beans');
  assert.equal(c.importKind({ foo: 1 }), 'invalid');
  assert.equal(c.importKind(null), 'invalid');
});

test('rescaleSteps scales every step so the last hits the new total', () => {
  const steps = [{ g: 50, by: '0:40', closed: false }, { g: 120, by: '1:30', closed: true }, { g: 300, by: '2:00', closed: false }];
  const out = c.rescaleSteps(steps, 250);
  assert.deepEqual(plain(out.map((s) => s.g)), [42, 100, 250]);
  assert.equal(out[1].closed, true); assert.equal(out[1].by, '1:30');
  assert.deepEqual(plain(c.rescaleSteps(steps, 0).map((s) => s.g)), [50, 120, 300]); // invalid total → unchanged
});

test('parseRatio accepts 15, 15,5 and 1:15', () => {
  assert.equal(c.parseRatio('15'), 15);
  assert.equal(c.parseRatio('15,5'), 15.5);
  assert.equal(c.parseRatio('1:16'), 16);
  assert.equal(c.parseRatio(''), null);
});

test('Q Air notation parse/format', () => {
  assert.equal(c.parseGrind('1.9.2'), 59);
  assert.equal(c.parseGrind('1,9,2'), 59);
  assert.equal(c.parseGrind(' 0.0.0 '), 0);
  assert.equal(c.parseGrind('1.9'), 57);
  assert.equal(c.parseGrind('59'), 59);
  assert.equal(c.parseGrind('-2'), -2);
  assert.equal(c.parseGrind('-0.0.2'), -2);
  assert.equal(c.parseGrind('1.8.7'), null);
  assert.equal(c.parseGrind('1.10.0'), null);
  assert.equal(c.parseGrind(''), null);
  assert.equal(c.parseGrind('abc'), null);
  assert.equal(c.fmtQAir(59), '1.9.2');
  assert.equal(c.fmtQAir(120), '4.0.0');
  assert.equal(c.fmtQAir(-2), '-0.0.2');
  assert.equal(c.grindLabel(59), '59 klik');
  assert.equal(c.fmtClicks(55), '55');
  assert.equal(c.fmtClicks(-2), '-2');
  assert.equal(c.fmtClicks(null), '');
  assert.equal(c.fmtClicks(54.6), '55');
  assert.equal(c.grindLabel(null), '');
});

test('grinder conversion matches the site V60 rows', () => {
  assert.equal(Math.round(c.umFor('qair', 59)), 669);
  assert.equal(c.convertClicks('c40', 20, 'qair'), 48);
  assert.equal(c.fmtQAir(c.convertClicks('c40', 15, 'qair')), '1.2.0'); // V60 low end
  assert.deepEqual(plain(c.bandsAt(545)).includes('V60'), true);
  assert.equal(plain(c.bandsAt(1500)).length, 0);
});

test('parseGrind rejects malformed input and normalises -0', () => {
  assert.equal(c.parseGrind('1.9.3'), null);
  assert.equal(c.parseGrind('-'), null);
  assert.equal(c.parseGrind('1.'), null);
  assert.equal(c.parseGrind('.5'), null);
  assert.ok(Object.is(c.parseGrind('-0'), 0));
  assert.ok(Object.is(c.parseGrind('-0.0.0'), 0));
});

test('fmtQAir is safe for non-finite and non-integer input', () => {
  assert.equal(c.fmtQAir(NaN), '');
  assert.equal(c.fmtQAir(Infinity), '');
  assert.equal(c.fmtQAir(17.4), c.fmtQAir(17));
  assert.equal(c.fmtQAir(17.5), c.fmtQAir(18));
});

test('imported grind numbers are rounded to whole clicks', () => {
  const n = c.normalizeBlob({ log: [{ id: 'e1', grindClicks: 17.4, grindZero: 2.6 }], grinder: { zero: 1.4, history: [], u: 'dial' } });
  assert.equal(n.log[0].grindClicks, 17);
  assert.equal(n.log[0].grindZero, 3);
  assert.equal(n.grinder.zero, 1);
  assert.equal(c.normalizeBlob({ grinder: { zero: 'x', history: [] } }).grinder.zero, null);
});

test('shiftBloom moves every later deadline and the draw-down by the bloom change', () => {
  const steps = [{ g: 50, by: '0:40' }, { g: 120, by: '1:30' }, { g: 200, by: '2:00' }, { g: 300, by: '' }];
  const r = plain(c.shiftBloom(steps, '3:30', 30));
  assert.deepEqual(r.steps.map((x) => x.by), ['0:30', '1:20', '1:50', '']);
  assert.equal(r.drawdown, '3:20');
  const r2 = plain(c.shiftBloom(steps, '3:30', 50));
  assert.deepEqual(r2.steps.map((x) => x.by), ['0:50', '1:40', '2:10', '']);
  assert.equal(r2.drawdown, '3:40');
  assert.equal(steps[0].by, '0:40'); // input untouched
});

test('shiftBloom leaves the recipe as is without a bloom time or a recipe bloom deadline', () => {
  const steps = [{ g: 50, by: '0:40' }, { g: 120, by: '1:30' }];
  assert.deepEqual(plain(c.shiftBloom(steps, '3:00', null).steps.map((x) => x.by)), ['0:40', '1:30']);
  const noBy = [{ g: 50, by: '' }, { g: 120, by: '' }];
  assert.deepEqual(plain(c.shiftBloom(noBy, '', 30).steps.map((x) => x.by)), ['', '']);
});

test('parseDialZero reads a dial number with optional ticks into clicks', () => {
  assert.equal(c.parseDialZero('3'), 9);
  assert.equal(c.parseDialZero('3+1'), 10);
  assert.equal(c.parseDialZero('3 + 2'), 11);
  assert.equal(c.parseDialZero('0'), 0);
  assert.equal(c.parseDialZero('9+2'), 29);
  assert.equal(c.parseDialZero('3+3'), null);
  assert.equal(c.parseDialZero('12'), null);
  assert.equal(c.parseDialZero('-1'), null);
  assert.equal(c.parseDialZero(''), null);
});

test('dialPos / zeroLabel describe a dial position by number, tick and turn', () => {
  assert.deepEqual(plain(c.dialPos(59)), { num: 9, tick: 2, rot: 2 }); // zero at 3 + 50 clicks
  assert.deepEqual(plain(c.dialPos(9)), { num: 3, tick: 0, rot: 1 });
  assert.equal(c.dialPos(-1), null);
  assert.equal(c.zeroLabel(9), 'angka 3');
  assert.equal(c.zeroLabel(10), 'angka 3 + 1 tick');
  assert.equal(c.zeroLabel(null), '');
});

test('a grinder zero saved before dial units is read as a dial number', () => {
  const n = c.normalizeBlob({ grinder: { zero: 3, history: [{ zero: 3, at: 'x' }, { zero: 2, at: 'y' }] },
    log: [{ id: 'e1', grindClicks: 50, grindZero: 3 }, { id: 'e2', grindClicks: 40, grindZero: null }] });
  assert.equal(n.grinder.zero, 9);
  assert.equal(n.grinder.u, 'dial');
  assert.deepEqual(plain(n.grinder.history.map((h) => h.zero)), [9, 6]);
  assert.equal(n.log[0].grindZero, 9);
  assert.equal(n.log[0].grindClicks, 50); // grind itself is still clicks from zero
  assert.equal(n.log[1].grindZero, null);
  // already in dial units: untouched
  const m = c.normalizeBlob({ grinder: { zero: 9, history: [], u: 'dial' }, log: [{ id: 'e1', grindZero: 9 }] });
  assert.equal(m.grinder.zero, 9);
  assert.equal(m.log[0].grindZero, 9);
});
