// Déroulement d'une partie : état courant, actions des joueurs, chronomètre et tours de l'ordinateur.
// L'affichage est dans render.js, les faisceaux des murs dans wall-light.js, l'accueil dans setup.js.

const $ = selector => document.querySelector(selector);

const PLAYER_COLORS = ['#27e1c4', '#ff817c', '#b78aff', '#f8c962'];
const NEUTRAL_COLOR = '#d8fff7';      // néon de fin de partie et murs sans propriétaire
const AI_DELAY = 350;                 // pause (ms) avant chaque action de l'ordinateur
const CLOCK_INTERVAL = 250;           // rafraîchissement du chronomètre (ms)
const TIMER_URGENT = 10;              // secondes restantes à partir desquelles le chrono passe en alerte

// --- État de la partie et de l'interface -------------------------------------------------------

let state;                  // partie en cours (voir createGame), ou null à l'accueil
let focusIndex = 0;         // case qui porte le focus clavier
let litTurn = null;         // tour pour lequel le néon du plateau a été rallumé
let selected = null;        // pion sélectionné pendant la phase de déplacement
let moves = [];             // trajets possibles du pion sélectionné
let pending = null;         // déplacement effectué, en attente de la pose du mur
let placementType = 'square';
let resultShown = false;    // la victoire de la partie terminée a déjà été comptée
let lastPointer = 'mouse';  // type du dernier pointeur posé sur le plateau (mouse, touch, pen)
let armedBreak = null;      // au tactile, case étoilée touchée une fois : un second toucher confirme
const wins = new Map();      // victoires de la session, par couleur de joueur
let clockId = null, deadline = null;
let aiTimer = null, aiPlan = null;
let undoSnapshot = null;    // état avant la dernière action d'un humain (une seule étape d'annulation)

const shuffle = list => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

// Nouvelle partie à partir des réglages de l'accueil.
// En placement libre, l'ordre des joueurs s'inverse à chaque cycle ; sinon les pions sont tirés au sort.
function createGame({size, square, round, jokers, duration, placement, players}) {
  const game = {
    size,
    startJokers: jokers,
    players: players.map(player => ({...player, jokers, remaining: {square, round}})),
    duration,
    pieces: [],
    walls: new Set(),
    wallOwners: new Map(),
    active: 0,
    phase: 'placement',
    sequence: [],
    turns: 0,
  };
  const count = game.players.length;
  for (let k = 0; k < square + round; k++) {
    const order = Array.from({length: count}, (_, i) => i);
    if (k % 2) order.reverse();
    game.sequence.push(...order);
  }
  if (placement === 'random') {
    const cells = shuffle(Array.from({length: size * size}, (_, i) => i));
    for (let owner = 0; owner < count; owner++) {
      for (const type of ['square', 'round']) {
        for (let n = 0; n < game.players[owner].remaining[type]; n++) {
          game.pieces.push({id: game.pieces.length, owner, type, pos: cells.pop()});
        }
      }
    }
    game.phase = 'move';
  }
  return game;
}

function startGame(settings) {
  state = createGame(settings);
  cancelAI();
  aiPlan = null;
  selected = null;
  pending = null;
  moves = [];
  placementType = settings.square ? 'square' : 'round';
  resultShown = false;
  litTurn = null;
  focusIndex = 0;
  undoSnapshot = null;
  $('#setup').hidden = true;
  $('#game').hidden = false;
  startClock();
  render();
  scrollToTop();
}

// Sur téléphone, le panneau est sous le plateau : sans cela, « Rejouer » laisserait la page en bas.
function scrollToTop() {
  if (typeof window !== 'undefined' && window.scrollTo) window.scrollTo(0, 0);
}

// --- Actions des joueurs ----------------------------------------------------------------------

function clickCell(i) {
  if (checkExpiry()) return;
  const s = state;
  if (s.phase === 'placement') {
    placePiece(i);
    return;
  }
  if (s.phase !== 'move') return;
  const piece = s.pieces.find(p => p.pos === i && p.owner === s.active);
  if (piece) {
    // Toucher à nouveau le pion sélectionné le désélectionne.
    selected = selected?.id === piece.id ? null : piece;
    moves = selected ? legalMoves(s, piece) : [];
    render();
    return;
  }
  const move = chooseDestinationMove(moves, i);
  if (move) applyMove(move);
}

// Placement initial : pose un pion de la forme choisie, puis passe au joueur suivant de la séquence.
function placePiece(i) {
  const s = state, player = s.players[s.active];
  if (s.pieces.some(p => p.pos === i) || !player.remaining[placementType]) return;
  rememberForUndo();
  s.pieces.push({id: s.pieces.length, owner: s.active, type: placementType, pos: i});
  player.remaining[placementType]--;
  s.sequence.shift();
  if (s.sequence.length) {
    s.active = s.sequence[0];
  } else {
    s.active = 0;
    s.phase = 'move';
    if (!hasMove(s, 0)) finishOrAdvance(s);
    startClock();
  }
  if (!s.players[s.active].remaining[placementType]) {
    placementType = placementType === 'square' ? 'round' : 'square';
  }
  render();
}

function applyMove(move) {
  const s = state;
  rememberForUndo();
  if (move.broken) {
    s.walls.delete(move.broken);
    s.wallOwners.delete(move.broken);
    s.wallSides?.delete(move.broken);
    s.players[s.active].jokers--;
  }
  s.pieces.find(p => p.id === move.piece).pos = move.to;
  pending = move;
  selected = null;
  moves = [];
  s.phase = 'wall';
  render();
}

// Pose le mur entre la case du pion déplacé (pos) et sa voisine n, puis termine le tour.
// On retient aussi le côté du pion (wallSides) pour orienter le faisceau lumineux du mur.
function placeWall(pos, n) {
  const s = state, player = s.players[s.active], wall = edge(pos, n);
  s.walls.add(wall);
  s.wallOwners.set(wall, player.color);
  (s.wallSides || (s.wallSides = new Map())).set(wall, pos);
  s.turns++;
  pending = null;
  finishOrAdvance(s);
  startClock();
  render();
}

// --- Annulation d'une étape -------------------------------------------------------------------
// Avant chaque placement ou déplacement d'un humain, on garde une copie de la partie.
// « Annuler » la restaure : le déplacement en attente de mur, ou bien le dernier tour joué
// (avec les tours de l'ordinateur qui l'ont suivi). Une seule étape est conservée.

function copyGame(s) {
  return {
    players: s.players.map(p => ({...p, ...(p.remaining && {remaining: {...p.remaining}})})),
    pieces: s.pieces.map(p => ({...p})),
    walls: new Set(s.walls),
    wallOwners: new Map(s.wallOwners),
    wallSides: s.wallSides && new Map(s.wallSides),
    active: s.active,
    phase: s.phase,
    sequence: s.sequence && [...s.sequence],
    turns: s.turns,
  };
}

function rememberForUndo() {
  if (isAiTurn()) return;
  undoSnapshot = {game: copyGame(state), placementType};
}

const canUndo = () => !!state && !!undoSnapshot && state.phase !== 'finished';

function undo() {
  if (!canUndo()) return false;
  const {game, placementType: type} = undoSnapshot;
  undoSnapshot = null;
  cancelAI();
  aiPlan = null;
  Object.assign(state, game);
  if (!game.wallSides) delete state.wallSides;
  placementType = type;
  selected = null;
  moves = [];
  pending = null;
  startClock();
  render();
  return true;
}

const freeWallSpots = (s, pos) => neighbours(s, pos).filter(n => !s.walls.has(edge(pos, n)));

// Un clic hors du plateau (et hors des contrôles) désélectionne le pion.
function deselectOutsideBoard(target) {
  if (!state || state.phase !== 'move' || !selected || isAiTurn() || $('#game').hidden) return false;
  if (target?.closest?.('#board, button, a, input, select, label, textarea')) return false;
  selected = null;
  moves = [];
  render();
  return true;
}

// --- Chronomètre --------------------------------------------------------------------------------

function stopClock() {
  if (clockId !== null) {
    clearInterval(clockId);
    clockId = null;
  }
  deadline = null;
}

function startClock() {
  stopClock();
  if (!state || state.phase !== 'move' || !state.duration) return;
  deadline = Date.now() + state.duration * 1000;
  clockId = setInterval(() => {
    if (!checkExpiry()) updateClockDisplay();
  }, CLOCK_INTERVAL);
}

function updateClockDisplay() {
  const visible = !!state && state.phase !== 'placement' && state.phase !== 'finished';
  $('#timer').hidden = !visible || !state.duration;
  if (!visible) return;
  const remaining = deadline === null ? null : Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  $('#timer-value').textContent = remaining === null
    ? 'Illimité'
    : `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  $('#timer').className = 'timer' + (remaining !== null && remaining <= TIMER_URGENT ? ' urgent' : '');
}

// Temps écoulé : un mur aléatoire est posé si le pion a déjà bougé, sinon le tour est passé.
// Renvoie true si le temps était écoulé.
function checkExpiry() {
  if (deadline === null || Date.now() < deadline || !state || !['move', 'wall'].includes(state.phase)) return false;
  stopClock();
  const s = state;
  if (s.phase === 'wall') {
    const choices = freeWallSpots(s, pending.to);
    if (choices.length) {
      placeWall(pending.to, choices[Math.floor(Math.random() * choices.length)]);
      return true;
    }
  }
  selected = null;
  moves = [];
  finishOrAdvance(s);
  startClock();
  render();
  return true;
}

// --- Joueurs contrôlés par l'ordinateur ---------------------------------------------------------

function isAiTurn() {
  return !!state && state.phase !== 'finished' && !!state.players[state.active].isAI;
}

function cancelAI() {
  if (aiTimer !== null) {
    clearTimeout(aiTimer);
    aiTimer = null;
  }
}

// Programme l'action de l'ordinateur ; elle est abandonnée si la partie a changé entre-temps.
function scheduleAI() {
  cancelAI();
  if (!isAiTurn()) return;
  const game = state, owner = state.active, phase = state.phase;
  aiTimer = setTimeout(() => {
    aiTimer = null;
    if (state !== game || !isAiTurn() || state.active !== owner || state.phase !== phase || checkExpiry()) return;
    playAI();
  }, AI_DELAY);
}

// Une action de l'ordinateur : placement, déplacement (le mur est choisi en même temps) ou pose du mur.
function playAI() {
  const s = state, player = s.players[s.active];
  if (s.phase === 'placement') {
    const types = ['square', 'round'].filter(type => player.remaining[type] > 0);
    const occupied = new Set(s.pieces.map(piece => piece.pos));
    const hasEmptyCell = Array.from({length: s.size * s.size}, (_, i) => i).some(i => !occupied.has(i));
    if (!types.length || !hasEmptyCell) return;
    placementType = types[0];
    clickCell(GoBlockerAI.choosePlacement(s, s.active, placementType));
    return;
  }
  if (s.phase === 'move') {
    aiPlan = GoBlockerAI.chooseTurn(s, s.active, {level: player.aiLevel});
    if (checkExpiry()) return;
    if (!aiPlan) {
      finishOrAdvance(s);
      startClock();
      render();
      return;
    }
    applyMove(aiPlan.move);
    return;
  }
  if (s.phase === 'wall') {
    const pos = pending.to, valid = freeWallSpots(s, pos);
    const wall = aiPlan && valid.includes(aiPlan.wall) ? aiPlan.wall : valid[0];
    aiPlan = null;
    if (wall !== undefined) placeWall(pos, wall);
  }
}

// --- Commandes de la partie ---------------------------------------------------------------------

// Les flèches déplacent le focus d'une case à l'autre, sans sortir du plateau.
$('#board').onkeydown = e => {
  if (!state || e.target?.classList?.contains('wall-choice')) return;
  const n = state.size, steps = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n};
  if (!(e.key in steps)) return;
  const next = focusIndex + steps[e.key];
  const leavesRow = Math.abs(steps[e.key]) === 1 && Math.floor(next / n) !== Math.floor(focusIndex / n);
  if (next < 0 || next >= n * n || leavesRow) return;
  e.preventDefault();
  const cells = $('#board').children;
  cells[focusIndex].tabIndex = -1;
  focusIndex = next;
  cells[next].tabIndex = 0;
  cells[next].focus();
};

$('#home').onclick = () => {
  if (state.phase !== 'finished' && !confirm('Revenir à l’accueil et quitter la partie en cours ?')) return;
  stopClock();
  cancelAI();
  wins.clear();
  state = null;
  undoSnapshot = null;
  $('#game').hidden = true;
  $('#setup').hidden = false;
  selected = null;
  moves = [];
  scrollToTop();
};

$('#undo').onclick = () => undo();

// « Rejouer » en fin de partie, « Clore la partie » pendant le jeu.
$('#primary-action').onclick = () => {
  if (state.phase === 'finished') {
    $('#settings').requestSubmit();
    return;
  }
  if (!confirm('Clore cette partie ? Les scores seront affichés sans ajouter de victoire.')) return;
  state.interrupted = true;
  state.phase = 'finished';
  stopClock();
  cancelAI();
  selected = null;
  moves = [];
  pending = null;
  render();
};

if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('resize', () => {
    if (state && !$('#game').hidden) render();
  });
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', e => deselectOutsideBoard(e.target));
  // Ctrl+Z (ou Cmd+Z) annule aussi la dernière étape, hors des champs de saisie.
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
    if (!state || $('#game').hidden || e.target?.closest?.('input, textarea, select')) return;
    if (undo()) e.preventDefault();
  });
}
