const {test} = require('node:test');
const assert = require('node:assert/strict');
const {edge, legalMoves, chooseDestinationMove, zones, allSeparated, scores, ranking, finishOrAdvance} = require('./game.js');

const board = () => ({
  size: 7,
  players: [{jokers: 0}, {jokers: 0}],
  pieces: [{id: 0, owner: 0, type: 'square', pos: 24}, {id: 1, owner: 1, type: 'round', pos: 48}],
  walls: new Set(),
  active: 0,
  phase: 'move',
});

// Sépare le plateau 7 × 7 en deux par un mur vertical entre les colonnes 4 et 5.
const splitBoard = s => { for (let y = 0; y < 7; y++) s.walls.add(edge(y * 7 + 3, y * 7 + 4)); };

test('carré en ligne droite, rond en diagonale', () => {
  const s = board();
  assert.deepEqual(new Set(legalMoves(s, s.pieces[0]).map(m => m.to)), new Set([25, 26, 23, 22, 31, 38, 17, 10]));
  s.pieces[0].type = 'round';
  assert.deepEqual(new Set(legalMoves(s, s.pieces[0]).map(m => m.to)), new Set([25, 23, 31, 17, 32, 18, 30, 16]));
});

test('mur, obstacle et joker sur le trajet', () => {
  const s = board();
  s.walls.add(edge(24, 25));
  assert(!legalMoves(s, s.pieces[0]).some(m => m.to === 26));
  s.players[0].jokers = 1;
  assert(legalMoves(s, s.pieces[0]).some(m => m.to === 26 && m.broken === edge(24, 25)));
  s.pieces.push({id: 2, owner: 1, type: 'round', pos: 25});
  assert(!legalMoves(s, s.pieces[0]).some(m => m.to === 26));
});

test('zones contrôlées et fin de partie', () => {
  const s = board();
  splitBoard(s);
  s.pieces[0].pos = 0;
  s.pieces[1].pos = 48;
  assert.equal(zones(s).length, 2);
  assert.deepEqual(scores(s).map(x => x.score), [28, 21]);
  finishOrAdvance(s);
  assert.equal(s.phase, 'finished');
});

test('une zone contestée ne rapporte rien', () => {
  const s = board();
  assert.deepEqual(scores(s).map(x => x.score), [0, 0]);
});

test('un pion rond peut atteindre une destination avec ou sans casser un mur', () => {
  const s = board();
  s.pieces[0].type = 'round';
  s.players[0].jokers = 1;
  s.walls.add(edge(24, 25));
  const routes = legalMoves(s, s.pieces[0]).filter(m => m.to === 32);
  assert(routes.some(m => m.broken === edge(24, 25)));
  assert(routes.some(m => m.broken === null));
  s.players[0].jokers = 0;
  assert(legalMoves(s, s.pieces[0]).filter(m => m.to === 32).every(m => m.broken === null));
});

test('un joker ne permet pas de traverser deux murs sur le même trajet', () => {
  const s = board();
  s.players[0].jokers = 1;
  s.walls.add(edge(24, 25));
  s.walls.add(edge(25, 26));
  assert(!legalMoves(s, s.pieces[0]).some(m => m.to === 26));
});

test('le trajet sans destruction est choisi en priorité pour une même destination', () => {
  const s = board();
  s.pieces[0].type = 'round';
  s.players[0].jokers = 1;
  s.walls.add(edge(24, 25));
  const moves = legalMoves(s, s.pieces[0]);
  assert.equal(chooseDestinationMove(moves, 32).broken, null);
  assert.equal(chooseDestinationMove(moves, 25).broken, edge(24, 25));
  assert.equal(chooseDestinationMove(moves, 0), undefined);
});

test('les joueurs sont séparés dès qu’aucune zone n’est partagée', () => {
  const s = board();
  assert.equal(allSeparated(s), false);
  splitBoard(s);
  s.pieces[0].pos = 0;
  assert.equal(allSeparated(s), true);
});

test('classement : points, puis plus grande zone ; égalité parfaite partagée', () => {
  const stats = [
    {owner: 0, score: 20, largest: 12, count: 2},
    {owner: 1, score: 20, largest: 15, count: 2},
    {owner: 2, score: 25, largest: 10, count: 3},
  ];
  const {ordered, winners} = ranking(stats);
  assert.deepEqual(ordered.map(x => x.owner), [2, 1, 0]);
  assert.deepEqual(winners.map(x => x.owner), [2]);
  stats[0].largest = 15;
  stats[2].score = 0;
  assert.deepEqual(ranking(stats).winners.map(x => x.owner), [0, 1]);
});
