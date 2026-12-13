// Joueur ordinateur : glouton par territoire potentiel, deux niveaux.
// - « normal » : joue le tour complet (pion, destination, mur) qui maximise son évaluation.
// - « hard » : garde ses meilleurs tours et anticipe la meilleure réponse du joueur suivant.
const GoBlockerAI = (() => {
  const rules = typeof module !== 'undefined' && module.exports
    ? require('./game.js')
    : {legalMoves, neighbours, edge, zones, allSeparated, hasMove};

  const SURE = 3;             // points par case d'une zone contrôlée seul
  const POTENTIAL = 1;        // points par case atteinte en premier dans une zone partagée
  const JOKER_COST = 1.5;     // malus pour un joker dépensé
  const HARD_CANDIDATES = 8;  // tours examinés en profondeur par le niveau difficile
  const NOISE = 0.05;         // départage aléatoire des tours de même valeur

  // Territoire de chaque joueur : cases sûres (zones fermées qu'il contrôle seul)
  // et cases potentielles (dans une zone partagée, cases qu'il atteint strictement le premier).
  function territory(state) {
    const sure = state.players.map(() => 0), potential = state.players.map(() => 0);
    for (const zone of rules.zones(state)) {
      if (zone.owners.length === 1) { sure[zone.owners[0]] += zone.cells.length; continue; }
      if (zone.owners.length < 2) continue;
      const inZone = new Set(zone.cells), dist = new Map(), owner = new Map(), queue = [];
      for (const piece of state.pieces) if (inZone.has(piece.pos)) {
        if (!dist.has(piece.pos)) { dist.set(piece.pos, 0); owner.set(piece.pos, piece.owner); queue.push(piece.pos); }
      }
      for (let i = 0; i < queue.length; i++) {
        const pos = queue[i], d = dist.get(pos), who = owner.get(pos);
        for (const next of rules.neighbours(state, pos)) {
          if (state.walls.has(rules.edge(pos, next))) continue;
          if (!dist.has(next)) { dist.set(next, d + 1); owner.set(next, who); queue.push(next); }
          else if (dist.get(next) === d + 1 && owner.get(next) !== who) owner.set(next, -1);
        }
      }
      for (const who of owner.values()) if (who >= 0) potential[who]++;
    }
    return {sure, potential};
  }

  // Valeur d'une position pour un joueur : son territoire moins celui du meilleur adversaire.
  function evaluate(state, owner) {
    const {sure, potential} = territory(state);
    const value = state.players.map((_, p) => sure[p] * SURE + potential[p] * POTENTIAL);
    const others = value.filter((_, p) => p !== owner);
    return value[owner] - (others.length ? Math.max(...others) : 0);
  }

  // Copie du plateau après un tour complet, sans toucher à l'état d'origine.
  function play(state, owner, move, wall) {
    const walls = new Set(state.walls);
    if (move.broken) walls.delete(move.broken);
    walls.add(rules.edge(move.to, wall));
    const pieces = state.pieces.map(p => p.id === move.piece ? {...p, pos: move.to} : p);
    const players = state.players.map((p, i) => i === owner && move.broken ? {...p, jokers: p.jokers - 1} : p);
    return {...state, pieces, walls, players};
  }

  // Tous les tours complets possibles, chacun noté du point de vue de « owner ».
  function candidates(state, owner, random) {
    const list = [];
    for (const piece of state.pieces.filter(p => p.owner === owner)) {
      for (const move of rules.legalMoves(state, piece)) {
        for (const wall of rules.neighbours(state, move.to)) {
          const e = rules.edge(move.to, wall);
          if (state.walls.has(e) && e !== move.broken) continue;
          const next = play(state, owner, move, wall);
          const value = evaluate(next, owner) - (move.broken ? JOKER_COST : 0) + random() * NOISE;
          list.push({move, wall, next, value});
        }
      }
    }
    return list.sort((a, b) => b.value - a.value);
  }

  // Prochain joueur (autre que « owner ») capable de jouer, ou null.
  function nextPlayer(state, owner) {
    for (let n = 1; n < state.players.length; n++) {
      const p = (owner + n) % state.players.length;
      if (rules.hasMove(state, p)) return p;
    }
    return null;
  }

  // Tour complet choisi par l'ordinateur : {move, wall}, ou null s'il est bloqué.
  function chooseTurn(state, owner, {level = 'normal', random = Math.random} = {}) {
    const list = candidates(state, owner, random);
    if (!list.length) return null;
    if (level === 'hard') {
      let best = null, bestValue = -Infinity;
      for (const c of list.slice(0, HARD_CANDIDATES)) {
        let value = c.value;
        const rival = rules.allSeparated(c.next) ? null : nextPlayer(c.next, owner);
        if (rival !== null) {
          const reply = candidates(c.next, rival, () => 0)[0];
          if (reply) value = evaluate(reply.next, owner) - (c.move.broken ? JOKER_COST : 0) + random() * NOISE;
        }
        if (value > bestValue) { bestValue = value; best = c; }
      }
      return {move: best.move, wall: best.wall};
    }
    return {move: list[0].move, wall: list[0].wall};
  }

  // Placement initial : la case libre qui rapporte le plus de territoire potentiel.
  function choosePlacement(state, owner, type, {random = Math.random} = {}) {
    const occupied = new Set(state.pieces.map(p => p.pos));
    let best = null, bestValue = -Infinity;
    for (let pos = 0; pos < state.size * state.size; pos++) {
      if (occupied.has(pos)) continue;
      const pieces = [...state.pieces, {id: -1, owner, type, pos}];
      const value = evaluate({...state, pieces}, owner) + random() * NOISE;
      if (value > bestValue) { bestValue = value; best = pos; }
    }
    return best;
  }

  return {chooseTurn, choosePlacement, evaluate, territory};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = GoBlockerAI;
