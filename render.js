// Affichage d'une partie : plateau, emplacements de mur et panneau latéral.
// render() reconstruit tout à partir de l'état ; elle est appelée après chaque action.

const WALL_SIDE_LABELS = {top: 'en haut', bottom: 'en bas', left: 'à gauche', right: 'à droite'};
const SHAPE_NAMES = {square: 'carré', round: 'rond'};
const STATUS_TEXT = {
  placement: 'Placez un pion : choisissez sa forme, puis une case libre',
  wall: 'Construisez un mur autour du pion',
  finished: 'Résultat final',
};

const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`;
// Coordonnées affichées d'une case, à partir de 1 : « colonne, ligne ».
const cellLabel = (size, pos) => `${pos % size + 1}, ${Math.floor(pos / size) + 1}`;

function render() {
  const s = state, board = $('#board');
  if (armedBreak !== null && !(s.phase === 'move' && selected && chooseDestinationMove(moves, armedBreak)?.broken)) {
    armedBreak = null;
  }
  const hadFocus = !!document.activeElement && !!board.contains && board.contains(document.activeElement);
  focusIndex = Math.max(0, Math.min(s.size * s.size - 1, focusIndex));

  renderBoard(s, board);
  if (s.phase === 'wall') renderWallChoices(s, board);
  renderPanel(s);
  drawWallLight(s, board);

  if (hadFocus) {
    const target = s.phase === 'wall'
      ? board.children[pending.to].querySelector?.('.wall-choice')
      : board.children[focusIndex];
    target?.focus?.();
  }
  scheduleAI();
}

// --- Plateau ------------------------------------------------------------------------------------

function renderBoard(s, board) {
  board.style.gridTemplateColumns = `repeat(${s.size},1fr)`;
  board.innerHTML = '';
  board.style.setProperty('--active-color', s.players[s.active].color);
  board.className = s.phase === 'placement' && !isAiTurn() ? `placing-${placementType}` : '';
  lightNeon(s);

  const pieceAt = new Map(s.pieces.map(piece => [piece.pos, piece]));
  const destinations = new Set(moves.map(m => m.to));
  const territory = territoryOwners(s);
  const wallEls = new Map(), breakCells = [];
  board.onpointerdown = e => { lastPointer = e.pointerType || 'mouse'; };
  // Un toucher dans l'espace entre deux cases vaut pour la case la plus proche.
  board.onclick = e => {
    if (e.target !== board) return;
    const i = cellAtPoint(s, board, e);
    if (i !== null) tapCell(i, e);
  };

  for (let i = 0; i < s.size * s.size; i++) {
    const cell = document.createElement('button');
    cell.className = 'cell' + (destinations.has(i) ? ' possible' : '') + (selected?.pos === i ? ' selected' : '')
      + (armedBreak === i ? ' armed' : '');
    if (territory.has(i)) {
      const owner = s.players[territory.get(i)];
      cell.classList.add('territory');
      cell.style.setProperty('--territory-color', owner.color);
      cell.title = `Territoire de ${owner.name}`;
    }
    if (destinations.has(i)) {
      const move = chooseDestinationMove(moves, i);
      if (move.broken) {
        const ends = move.broken.split(':').map(n => cellLabel(s.size, +n));
        cell.classList.add('can-break');
        breakCells.push([cell, move.broken]);
        cell.title = `Casse le mur entre ${ends.join(' et ')} et utilise un joker`;
      }
    }
    cell.setAttribute('aria-label', `Case ${cellLabel(s.size, i)}${destinations.has(i) ? ', destination possible' : ''}${cell.title ? ' : ' + cell.title : ''}`);
    cell.tabIndex = i === focusIndex ? 0 : -1;
    cell.onfocus = () => { focusIndex = i; };
    cell.onclick = e => tapCell(i, e);

    const piece = pieceAt.get(i);
    if (piece) {
      const owner = s.players[piece.owner];
      const el = document.createElement('span');
      el.className = `piece ${piece.type}`;
      el.style.setProperty('--color', owner.color);
      cell.append(el);
      cell.setAttribute('aria-label', `${owner.name}, pion ${SHAPE_NAMES[piece.type]}, case ${cellLabel(s.size, i)}${selected?.pos === i ? ', sélectionné' : ''}`);
    }

    // Chaque case dessine les murs de ses côtés droit et bas.
    for (const [side, next] of [['right', i + 1], ['bottom', i + s.size]]) {
      const inside = side === 'right' ? i % s.size < s.size - 1 : i + s.size < s.size * s.size;
      if (!inside || !s.walls.has(edge(i, next))) continue;
      const wall = document.createElement('span');
      wall.className = `wall ${side}`;
      wall.style.setProperty('--wall-color', s.wallOwners.get(edge(i, next)) || NEUTRAL_COLOR);
      wallEls.set(edge(i, next), wall);
      cell.append(wall);
    }
    board.append(cell);
  }

  // Au survol ou au focus d'une destination étoilée, le mur qui sera détruit s'allume.
  for (const [cell, broken] of breakCells) {
    const highlight = on => wallEls.get(broken)?.classList[on ? 'add' : 'remove']('target');
    const focus = cell.onfocus;
    cell.onmouseenter = () => highlight(true);
    cell.onmouseleave = () => highlight(false);
    cell.onfocus = () => { focus?.(); highlight(true); };
    cell.onblur = () => highlight(false);
  }
  if (armedBreak !== null) wallEls.get(chooseDestinationMove(moves, armedBreak).broken)?.classList.add('target');
}

// --- Toucher et clic sur le plateau -------------------------------------------------------------

// Clic ou toucher sur une case. Au tactile (pas au clavier ni à la souris) :
// - une case étoilée allume d'abord le mur qui sera cassé, un second toucher confirme ;
// - pendant la pose du mur, toucher une case voisine du pion construit le mur de ce côté.
function tapCell(i, e) {
  focusIndex = i;
  if (isAiTurn()) return;
  const touch = !!e && e.detail > 0 && lastPointer !== 'mouse';
  if (state.phase === 'wall') {
    if (touch) wallFromTap(state, $('#board'), e);
    return;
  }
  if (touch && state.phase === 'move' && armedBreak !== i && chooseDestinationMove(moves, i)?.broken) {
    armedBreak = i;
    render();
    return;
  }
  armedBreak = null;
  clickCell(i);
}

// Position d'un point du plateau, en cases (0 à size), à partir des coordonnées du pointeur.
function boardPoint(s, board, e) {
  const rect = board.getBoundingClientRect();
  return {x: (e.clientX - rect.left) / rect.width * s.size, y: (e.clientY - rect.top) / rect.height * s.size};
}

function cellAtPoint(s, board, e) {
  const {x, y} = boardPoint(s, board, e);
  if (x < 0 || y < 0 || x >= s.size || y >= s.size) return null;
  return Math.floor(y) * s.size + Math.floor(x);
}

// Choisit le mur du côté touché autour du pion qui vient de bouger : la direction dominante
// depuis le centre du pion désigne le côté. Un toucher trop central, trop en diagonale
// ou trop loin (au-delà des cases voisines) est ignoré.
function wallFromTap(s, board, e) {
  const pos = pending.to, {x, y} = boardPoint(s, board, e);
  const dx = x - (pos % s.size + 0.5), dy = y - (Math.floor(pos / s.size) + 0.5);
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (Math.max(ax, ay) > 1.5 || Math.max(ax, ay) < 0.2 || Math.abs(ax - ay) < 0.15) return;
  const n = ax > ay ? pos + Math.sign(dx) : pos + Math.sign(dy) * s.size;
  if (!freeWallSpots(s, pos).includes(n) || checkExpiry()) return;
  placeWall(pos, n);
}

// Propriétaire de chaque case de territoire, affiché seulement en fin de partie.
function territoryOwners(s) {
  const owners = new Map();
  if (s.phase !== 'finished') return owners;
  for (const zone of zones(s)) {
    if (zone.owners.length === 1) for (const pos of zone.cells) owners.set(pos, zone.owners[0]);
  }
  return owners;
}

// Emplacements de mur libres autour du pion qui vient de bouger.
function renderWallChoices(s, board) {
  const pos = pending.to, cell = board.children[pos];
  for (const n of freeWallSpots(s, pos)) {
    const side = n === pos + 1 ? 'right' : n === pos - 1 ? 'left' : n > pos ? 'bottom' : 'top';
    const button = document.createElement('button');
    button.className = `wall-choice ${side}`;
    button.setAttribute('aria-label', `Construire un mur ${WALL_SIDE_LABELS[side]}`);
    button.title = `Mur ${WALL_SIDE_LABELS[side]}`;
    button.onclick = e => {
      e.stopPropagation();
      if (isAiTurn() || checkExpiry()) return;
      placeWall(pos, n);
    };
    cell.append(button);
  }
}

// Le contour du plateau prend la couleur du joueur actif et se rallume à chaque changement de tour.
function lightNeon(s) {
  const game = $('#game'), wrap = $('#board-wrap');
  const finished = s.phase === 'finished';
  game.style.setProperty('--active-color', finished ? NEUTRAL_COLOR : s.players[s.active].color);
  const key = finished ? 'end' : s.active;
  if (key === litTurn || !wrap) return;
  litTurn = key;
  wrap.classList.remove('ignite');
  void wrap.offsetWidth; // relance l'animation
  wrap.classList.add('ignite');
}

// --- Panneau latéral ----------------------------------------------------------------------------

function renderPanel(s) {
  const finished = s.phase === 'finished';
  renderTurn(s);
  $('#status').textContent = s.phase === 'move'
    ? (armedBreak !== null ? 'Touchez à nouveau l’étoile pour casser le mur en rouge'
      : selected ? 'Choisissez une destination éclairée' : 'Sélectionnez un de vos pions')
    : STATUS_TEXT[s.phase];
  $('#controls').innerHTML = '';
  if (s.phase === 'placement') renderShapeChoices(s);

  const liveScores = scores(s);
  updateClockDisplay();
  $('#results').hidden = !finished;
  $('#panel-eyebrow').textContent = 'FIN DE PARTIE';
  $('#panel-eyebrow').hidden = !finished;
  $('#players').innerHTML = '';
  if (finished) {
    countVictory(s, liveScores);
    showResults(s, liveScores);
  } else {
    s.players.forEach((player, i) => $('#players').append(playerRow(s, player, i, liveScores[i])));
  }

  $('#hint').textContent = panelHint(s);
  renderUndo(s);
  $('#primary-action').textContent = finished ? 'Rejouer' : 'Clore la partie';
  $('#primary-action').className = finished ? '' : 'secondary';
  const actions = $('.panel-actions');
  if (actions) actions.className = 'panel-actions' + (finished ? '' : ' quiet');
}

// Bouton d'annulation : masqué en fin de partie, inactif tant qu'aucune étape n'est à annuler.
function renderUndo(s) {
  const button = $('#undo');
  button.hidden = s.phase === 'finished';
  button.disabled = !canUndo();
  button.title = s.phase === 'wall' && !isAiTurn()
    ? 'Annuler le déplacement du pion (Ctrl+Z)'
    : 'Revenir au début du dernier tour joué (Ctrl+Z)';
}

function renderTurn(s) {
  const turn = $('#turn');
  if (s.phase === 'finished') {
    turn.textContent = s.interrupted ? 'Partie interrompue' : 'Partie terminée !';
    return;
  }
  turn.textContent = '';
  const who = document.createElement('span');
  who.className = 'turn-name';
  who.textContent = s.players[s.active].name;
  turn.append('Tour de ', who);
}

function panelHint(s) {
  if (isAiTurn()) return 'L’ordinateur réfléchit…';
  const canBreak = s.phase === 'move' && moves.some(m => chooseDestinationMove(moves, m.to).broken);
  return canBreak ? '✦ Une étoile casse un mur et utilise un joker.' : '';
}

// Placement libre : boutons de choix de la forme, avec le nombre de pions restants.
function renderShapeChoices(s) {
  const player = s.players[s.active];
  const types = ['square', 'round']
    .filter(type => s.players.some(p => p.remaining[type] > 0) || s.pieces.some(piece => piece.type === type));
  for (const type of types) {
    const left = player.remaining[type];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'shape-choice' + (placementType === type ? ' active' : '');
    button.setAttribute('aria-pressed', String(placementType === type));
    const icon = document.createElement('span');
    icon.className = `shape-icon ${type}`;
    icon.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = type === 'square' ? 'Carré' : 'Rond';
    const count = document.createElement('small');
    count.textContent = `× ${left}`;
    button.append(icon, label, count);
    button.setAttribute('aria-label', `Pion ${SHAPE_NAMES[type]}, ${left} restant${left > 1 ? 's' : ''}`);
    button.disabled = !left || isAiTurn();
    button.onclick = () => {
      placementType = type;
      render();
    };
    $('#controls').append(button);
  }
}

// Ligne d'un joueur pendant la partie : nom, score en direct, jokers et victoires.
function playerRow(s, player, i, stats) {
  const row = document.createElement('div');
  row.className = 'player' + (i === s.active ? ' active' : '');
  row.style.setProperty('--color', player.color);
  const dot = document.createElement('span');
  dot.className = 'dot';
  dot.style.setProperty('--color', player.color);
  const details = document.createElement('span');
  details.className = 'player-details';
  const name = document.createElement('strong');
  name.textContent = player.name + (player.isAI ? (player.aiLevel === 'hard' ? ' · IA +' : ' · IA') : '');

  const info = document.createElement('small');
  const parts = [plural(stats.score, 'case')];
  const jokersEnabled = s.startJokers === undefined ? player.jokers > 0 : s.startJokers > 0;
  if (jokersEnabled) parts.push(`✦ ${plural(player.jokers, 'joker')}`);
  if (wins.size) parts.push(plural(wins.get(player.color) || 0, 'victoire'));
  info.textContent = parts.join(' · ');

  details.append(name, info);
  row.append(dot, details);
  return row;
}

// Compte la victoire une seule fois par partie, sauf égalité ou partie interrompue.
function countVictory(s, stats) {
  if (resultShown) return;
  resultShown = true;
  const {winners} = ranking(stats);
  if (s.interrupted || winners.length !== 1) return;
  const color = s.players[winners[0].owner].color;
  wins.set(color, (wins.get(color) || 0) + 1);
}

function showResults(s, stats) {
  const {ordered, winners} = ranking(stats);
  $('#results-winner').textContent = s.interrupted
    ? 'Partie interrompue · scores au moment de l’arrêt'
    : (winners.length > 1 ? 'Égalité : ' : 'Victoire de ') + winners.map(x => s.players[x.owner].name).join(', ');

  const list = $('#results-scores');
  list.innerHTML = '';
  ordered.forEach((entry, index) => {
    const player = s.players[entry.owner];
    const victories = wins.get(player.color) || 0;
    const row = document.createElement('li');
    row.className = 'result-row';
    // Les joueurs ex aequo partagent le rang du précédent.
    const rank = document.createElement('span');
    rank.className = 'result-rank';
    rank.textContent = index && sameRank(entry, ordered[index - 1])
      ? list.children[index - 1].firstChild.textContent
      : `${index + 1}.`;
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.setProperty('--color', player.color);
    const details = document.createElement('span');
    details.className = 'result-details';
    const name = document.createElement('strong');
    name.textContent = player.name;
    const sub = document.createElement('small');
    sub.textContent = `Plus grande zone : ${entry.largest} · ${entry.count} territoire${entry.count === 1 ? '' : 's'} · ${victories} victoire${victories === 1 ? '' : 's'}`;
    details.append(name, sub);
    const score = document.createElement('strong');
    score.className = 'result-score';
    score.textContent = `${entry.score} cases`;
    row.append(rank, dot, details, score);
    list.append(row);
  });
  $('#results-turns').textContent = `${s.turns} tour${s.turns === 1 ? '' : 's'} joué${s.turns === 1 ? '' : 's'}`;
}
