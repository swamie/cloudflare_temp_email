// Self-check for predicted.ts:  node worker/src/ow_api/predicted.check.mjs   (Node 22.6+ loads the .ts module itself)
import assert from 'node:assert/strict';
import { parsePrediction, parseRank } from './predicted.ts';

assert.equal(parseRank('platinum 4'), 'Platinum 4');
assert.equal(parseRank('  GRANDMASTER 1 '), 'Grandmaster 1');
assert.equal(parseRank('champion5'), 'Champion 5');
assert.equal(parseRank('gold 6'), null);
assert.equal(parseRank('gold 0'), null);
assert.equal(parseRank('emerald 2'), 'Emerald 2');
assert.equal(parseRank('Emerald5'), 'Emerald 5');
assert.equal(parseRank('ultimate 3'), 'Champion 3', 'OverFast name for Champion');
assert.equal(parseRank('emerald 6'), null);
assert.equal(parseRank('gold'), null);
assert.equal(parseRank('plat 3'), null);

assert.deepEqual(parsePrediction({ role: 'tank', rank: 'diamond 2', games: 3 }), { role: 'tank', value: { rank: 'Diamond 2', games: 3 } });
assert.deepEqual(parsePrediction({ role: 'support', rank: 'gold 1', games: '0' }), { role: 'support', value: { rank: 'Gold 1', games: 0 } });
assert.deepEqual(parsePrediction({ role: 'damage', clear: true }), { role: 'damage', value: null });
assert.deepEqual(parsePrediction({ role: 'damage', rank: '' }), { role: 'damage', value: null });
assert.ok('error' in parsePrediction({ role: 'open', rank: 'gold 1' }), '6v6 has no predictions');
assert.ok('error' in parsePrediction({ role: 'tank', rank: 'gold 1', games: -1 }));
assert.ok('error' in parsePrediction({ role: 'tank', rank: 'gold 1', games: 2.5 }));
assert.ok('error' in parsePrediction({ role: 'tank', rank: 'wood 1', games: 2 }));
console.log('predicted.ts: all checks pass');
