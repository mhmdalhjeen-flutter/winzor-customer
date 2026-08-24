import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const card = fs.readFileSync(path.join(root, 'src/components/CompetitionCardItem.jsx'), 'utf8');
const dialog = fs.readFileSync(path.join(root, 'src/components/competition/CompetitionDetailDialog.jsx'), 'utf8');
const compact = fs.readFileSync(path.join(root, 'src/components/competition/CompactCompetitionCard.jsx'), 'utf8');

test('competition card always opens the detail dialog regardless of points', () => {
  assert.match(card, /onClick=\{openDialog\}/);
  // Must not gate the open control behind eligible === true only
  assert.doesNotMatch(
    card,
    /\{eligible \?\s*\(\s*<button[\s\S]*onClick=\{openDialog\}[\s\S]*\)\s*:\s*\(\s*<div/,
  );
});

test('detail dialog disables join when points are insufficient', () => {
  assert.match(dialog, /disabled=\{!eligible \|\| joining \|\| cost > userPoints\}/);
  assert.match(dialog, /userPoints < minRequired \|\| joinCost > userPoints/);
});

test('compact competition card remains fully clickable', () => {
  assert.match(compact, /onClick=\{openDialog\}/);
});
