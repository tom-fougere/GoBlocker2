// Règles pures de Go Blocker II : aucun accès au DOM.
// Le plateau est une grille carrée de `size` × `size` cases, numérotées ligne par ligne
// (pos = y * size + x). Un mur est identifié par l'arête entre deux cases voisines.

const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Identifiant d'une arête, indépendant de l'ordre des deux cases : « petite:grande ».
const edge = (a, b) => [a, b].sort((x, y) => x - y).join(':');

const inBoard = (size, x, y) => x >= 0 && y >= 0 && x < size && y < size;

// Cases voisines (haut, bas, gauche, droite) à l'intérieur du plateau.
function neighbours(state, pos) {
  const x = pos % state.size, y = Math.floor(pos / state.size);
  return DIRECTIONS
    .map(([dx, dy]) => [x + dx, y + dy])
    .filter(([nx, ny]) => inBoard(state.size, nx, ny))
    .map(([nx, ny]) => ny * state.size + nx);
}

// Un pion se déplace toujours de deux pas au plus :
// - carré : une ou deux cases en ligne droite ;
// - rond : une case, puis éventuellement une seconde à 90°.
// Un joker permet de traverser un seul mur par trajet (`broken`).
// Une destination n'est retenue que si elle laisse au moins un côté libre pour poser un mur.
function legalMoves(state, piece) {
  const found = [];
  const occupied = new Set(state.pieces.map(p => p.pos));
  const hasJoker = state.players[piece.owner].jokers > 0;

  const canTurn = (dx, dy, dir) => piece.type === 'square'
    ? dx === dir[0] && dy === dir[1]
    : dx * dir[0] + dy * dir[1] === 0;

  function walk(pos, path, broken, dir, depth) {
    if (depth > 0) {
      const wallSpots = neighbours(state, pos)
        .filter(n => !state.walls.has(edge(pos, n)) || edge(pos, n) === broken);
      if (wallSpots.length) found.push({piece: piece.id, to: pos, path: [...path], broken});
    }
    if (depth === 2) return;
    for (const [dx, dy] of DIRECTIONS) {
      if (depth === 1 && !canTurn(dx, dy, dir)) continue;
      const x = pos % state.size + dx, y = Math.floor(pos / state.size) + dy;
      if (!inBoard(state.size, x, y)) continue;
      const next = y * state.size + x, wall = edge(pos, next);
      if (occupied.has(next)) continue;
      const crossesWall = state.walls.has(wall);
      if (crossesWall && (broken || !hasJoker)) continue;
      walk(next, [...path, next], crossesWall ? wall : broken, dir || [dx, dy], depth + 1);
    }
  }

  walk(piece.pos, [], null, null, 0);
  return found;
}

// Parmi les trajets menant à `to`, privilégier celui qui ne casse aucun mur.
function chooseDestinationMove(moves, to) {
  const routes = moves.filter(m => m.to === to);
  return routes.find(m => !m.broken) || routes[0];
}

// Zones connexes du plateau (séparées par les murs), avec les joueurs qui y ont un pion.
function zones(state) {
  const seen = new Set(), result = [];
  for (let start = 0; start < state.size * state.size; start++) {
    if (seen.has(start)) continue;
    const cells = [start], owners = new Set();
    seen.add(start);
    for (let n = 0; n < cells.length; n++) {
      const pos = cells[n];
      state.pieces.filter(piece => piece.pos === pos).forEach(piece => owners.add(piece.owner));
      for (const next of neighbours(state, pos)) {
        if (!seen.has(next) && !state.walls.has(edge(pos, next))) {
          seen.add(next);
          cells.push(next);
        }
      }
    }
    result.push({cells, owners: [...owners]});
  }
  return result;
}

// Les joueurs sont tous séparés : aucune zone n'est partagée entre deux joueurs.
const allSeparated = state => zones(state).every(zone => zone.owners.length < 2);

// Score de chaque joueur : une case par case de zone contrôlée seul.
function scores(state) {
  const stats = state.players.map((_, owner) => ({owner, score: 0, largest: 0, count: 0}));
  for (const zone of zones(state)) {
    if (zone.owners.length !== 1) continue;
    const player = stats[zone.owners[0]];
    player.score += zone.cells.length;
    player.largest = Math.max(player.largest, zone.cells.length);
    player.count++;
  }
  return stats;
}

// Classement : points, puis plus grand territoire. Les vainqueurs sont ex aequo sur les deux critères.
const sameRank = (a, b) => a.score === b.score && a.largest === b.largest;
function ranking(stats) {
  const ordered = [...stats].sort((a, b) => b.score - a.score || b.largest - a.largest);
  const winners = ordered.filter(entry => sameRank(entry, ordered[0]));
  return {ordered, winners};
}

function hasMove(state, owner) {
  return state.pieces.some(piece => piece.owner === owner && legalMoves(state, piece).length);
}

// Après un tour : termine la partie si les joueurs sont séparés, sinon donne la main
// au prochain joueur capable de jouer (le joueur actif compris, en dernier recours).
function finishOrAdvance(state) {
  if (allSeparated(state)) {
    state.phase = 'finished';
    return;
  }
  for (let n = 1; n <= state.players.length; n++) {
    const player = (state.active + n) % state.players.length;
    if (hasMove(state, player)) {
      state.active = player;
      state.phase = 'move';
      return;
    }
  }
  state.phase = 'finished';
}

if (typeof module !== 'undefined') {
  module.exports = {
    edge, neighbours, legalMoves, chooseDestinationMove, zones, allSeparated,
    scores, sameRank, ranking, hasMove, finishOrAdvance,
  };
}
