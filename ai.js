// Choisit un tour complet légal en évaluant les territoires après le mur.
const GoBlockerAI = (() => {
  const rules = typeof module !== 'undefined' && module.exports ? require('./game.js') : {legalMoves, neighbours, edge, scores};
  function chooseTurn(state, owner, random = Math.random) {
    let best = null, bestValue = -Infinity;
    for (const piece of state.pieces.filter(p => p.owner === owner)) {
      for (const move of rules.legalMoves(state, piece)) {
        const walls = new Set(state.walls);
        if (move.broken) walls.delete(move.broken);
        const pieces = state.pieces.map(p => p.id === piece.id ? {...p, pos: move.to} : p);
        for (const neighbour of rules.neighbours(state, move.to)) {
          const wall = rules.edge(move.to, neighbour);
          if (walls.has(wall)) continue;
          walls.add(wall);
          const result = rules.scores({...state, pieces, walls});
          const opponents = result.filter(p => p.owner !== owner).reduce((sum, p) => sum + p.score, 0);
          const value = result[owner].score * 2 - opponents - (move.broken ? 0.25 : 0) + random() * 0.1;
          if (value > bestValue) { bestValue = value; best = {move, wall: neighbour}; }
          walls.delete(wall);
        }
      }
    }
    return best;
  }
  return {chooseTurn};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = GoBlockerAI;
