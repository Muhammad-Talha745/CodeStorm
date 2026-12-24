import assert from 'node:assert/strict';
import { test } from 'node:test';
import { closeMatches, NO_MATCH } from '../../frontend/schedule/no-match.js';

const areas = [
  { name: 'TANGA STAND', grid: 'AIRPORT' },
  { name: 'FALAK NAZ', grid: 'AIRPORT' },
  { name: 'RETA PLOT', grid: 'AIRPORT 2' },
  { name: '33/E', grid: 'KORANGI TOWN' },
  { name: '36 B RMU +', grid: 'KORANGI EAST' },
  { name: 'KHALID NAGORI (Ex-BAGHDADI MASJID)', grid: 'JAIL ROAD' },
];

test('the message has the agreed English wording, in three languages', () => {
  assert.equal(NO_MATCH.en, "No match found. Check the spelling, or look for your feeder name at the top of your KE bill, in the KE Live app (Power tab), or by calling 118. If the name is right, it isn't in the K-Electric list we use, so check with K-Electric.");
  for (const lang of ['ur', 'roman']) for (const part of ['KE Live', 'Power', '118']) assert.ok(NO_MATCH[lang].includes(part));
});

test('typos lead to the right names', () => {
  assert.equal(closeMatches(areas, 'airpoort')[0], 'AIRPORT');
  assert.equal(closeMatches(areas, ' Kornagi ')[0], 'KORANGI');
  assert.deepEqual(closeMatches(areas, 'tanga  stnd'), ['TANGA STAND']);
  assert.deepEqual(closeMatches(areas, 'khalid nagory'), ['KHALID NAGORI']);
});

test('made-up, short, empty and Urdu text get no guesses', () => {
  for (const query of ['zzzz', 'qwertyuiop', 'ai', '', null, 'کورنگی']) assert.deepEqual(closeMatches(areas, query), []);
  assert.deepEqual(closeMatches([], 'airpoort'), []);
});

test('at most three, and each one finds an area', () => {
  const many = ['BALDIA A', 'BALDIA B', 'BALDIA C', 'BALDIA D'].map((name) => ({ name, grid: 'SITE' }));
  const found = closeMatches(many, 'baldia x');
  assert.equal(found.length, 3);
  for (const text of found) assert.ok(many.some((a) => `${a.name} ${a.grid}`.includes(text)));
});
