// Écran d'accueil : joueurs, règles de la partie et grille interactive de taille du plateau.

const form = $('#settings');
const MIN_SIZE = 7, MAX_SIZE = 13;
const OPTIONAL_PLAYERS = [2, 3];   // joueurs 3 et 4, ajoutés par les cartes « + »

// --- Règles de la partie ------------------------------------------------------------------------

function fillOptions(name, start, end, selected) {
  form.elements[name].innerHTML = Array.from({length: end - start + 1}, (_, i) => {
    const value = i + start;
    return `<option value="${value}" ${value === selected ? 'selected' : ''}>${value}</option>`;
  }).join('');
}

fillOptions('square', 0, 4, 1);
fillOptions('round', 0, 4, 1);
// Au moins un pion au total : mettre une forme à zéro quand l'autre l'est déjà remet l'autre à un.
for (const [type, other] of [['square', 'round'], ['round', 'square']]) {
  form.elements[type].onchange = () => {
    if (+form.elements[type].value === 0 && +form.elements[other].value === 0) form.elements[other].value = '1';
  };
}
fillOptions('jokers', 0, 5, 1);
for (const i of [1, 2, 3]) form.elements['type' + i].value = 'human';

// --- Grille de taille du plateau ----------------------------------------------------------------

const preview = $('#board-preview');
const previewCells = [];
const isSizeChoice = (x, y) => x === y && x >= MIN_SIZE;

for (let y = 1; y <= MAX_SIZE; y++) {
  for (let x = 1; x <= MAX_SIZE; x++) {
    // Les cases de la diagonale (7 à 13) sont des boutons, pour choisir au clavier.
    const isChoice = isSizeChoice(x, y);
    const cell = document.createElement(isChoice ? 'button' : 'span');
    cell.className = 'preview-cell';
    if (isChoice) {
      cell.type = 'button';
      cell.textContent = x;
      cell.setAttribute('aria-label', `Choisir un plateau ${x} × ${x}`);
      cell.onfocus = () => paintPreview(x);
      cell.onclick = e => {
        e.stopPropagation();
        selectSize(x);
      };
    }
    preview.append(cell);
    previewCells.push({cell, x, y});
  }
}

// Colore la sélection et, si besoin, la taille survolée.
function paintPreview(hoverSize = null) {
  const selected = +form.elements.size.value;
  for (const {cell, x, y} of previewCells) {
    const chosen = x <= selected && y <= selected;
    const hovered = hoverSize !== null && x <= hoverSize && y <= hoverSize;
    cell.className = 'preview-cell' + (chosen ? ' preview-active' : '') + (hovered ? ' preview-hover' : '');
    if (isSizeChoice(x, y)) cell.setAttribute('aria-pressed', String(x === selected));
  }
  const hoverText = hoverSize !== null && hoverSize !== selected ? ` · Survol : ${hoverSize} × ${hoverSize}` : '';
  $('#board-size-description').textContent = `Sélection : ${selected} × ${selected}${hoverText}`;
}

function selectSize(size) {
  form.elements.size.value = String(size);
  paintPreview(size);
}

// Taille correspondant à la position du pointeur sur la grille.
function previewSizeAt(e) {
  const rect = preview.getBoundingClientRect();
  const x = Math.floor((e.clientX - rect.left) / rect.width * MAX_SIZE) + 1;
  const y = Math.floor((e.clientY - rect.top) / rect.height * MAX_SIZE) + 1;
  return Math.max(MIN_SIZE, Math.min(MAX_SIZE, Math.max(x, y)));
}

preview.onmousemove = e => paintPreview(previewSizeAt(e));
preview.onmouseleave = () => paintPreview();
preview.onclick = e => selectSize(previewSizeAt(e));

// --- Joueurs optionnels -------------------------------------------------------------------------

for (const i of OPTIONAL_PLAYERS) {
  const addButton = $('#add-player' + i), card = $('#optional-player' + i);
  addButton.onclick = () => {
    addButton.hidden = true;
    card.hidden = false;
    const input = form.elements['name' + i];
    if (!input.value.trim()) input.value = `Joueur ${i + 1}`;
    input.focus();
  };
  $('#remove-player' + i).onclick = () => {
    form.elements['name' + i].value = '';
    form.elements['type' + i].value = 'human';
    card.hidden = true;
    addButton.hidden = false;
    addButton.focus();
  };
}

paintPreview();

form.elements.unlimited.onchange = () => {
  form.elements.duration.disabled = form.elements.unlimited.checked;
};
form.elements.unlimited.onchange();

// --- Lancement de la partie ---------------------------------------------------------------------

// Joueurs 1 et 2 toujours présents ; joueurs 3 et 4 seulement s'ils ont un nom.
function readPlayers() {
  return PLAYER_COLORS
    .map((color, slot) => {
      const type = form.elements['type' + slot]?.value;
      return {
        name: form.elements['name' + slot].value.trim(),
        color,
        slot,
        isAI: slot > 0 && type.startsWith('ai'),
        aiLevel: type === 'ai-hard' ? 'hard' : 'normal',
      };
    })
    .filter(player => player.slot < 2 || player.name)
    .map(player => ({...player, name: player.name || `Joueur ${player.slot + 1}`}));
}

form.onsubmit = e => {
  e.preventDefault();
  if (!+form.elements.square.value && !+form.elements.round.value) form.elements.square.value = '1';
  startGame({
    size: +form.elements.size.value,
    square: +form.elements.square.value,
    round: +form.elements.round.value,
    jokers: +form.elements.jokers.value,
    duration: form.elements.unlimited.checked ? 0 : +form.elements.duration.value,
    placement: form.elements.placement.value,
    players: readPlayers(),
  });
};
