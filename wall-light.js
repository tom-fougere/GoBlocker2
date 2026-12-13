// Faisceaux lumineux des murs : chaque mur projette une lumière diffuse de sa couleur,
// du côté où se trouvait le pion lors de la pose, jusqu'au bord du plateau ou jusqu'au
// premier mur en travers. Là où deux couleurs différentes se croisent, la lumière s'éteint.

// Intensité du faisceau : 0.32 = maquette de référence ; atténuation de 60 % pour toutes
// les couleurs (réglable par couleur si besoin).
const WALL_LIGHT_BASE_ALPHA = .32;
const WALL_LIGHT_ATTENUATION = {default: .6};
const WALL_LIGHT_BLUR = .25; // flou, en fraction de la largeur d'une case
const wallLightAlpha = color =>
  WALL_LIGHT_BASE_ALPHA * (1 - (WALL_LIGHT_ATTENUATION[color] ?? WALL_LIGHT_ATTENUATION.default));

function drawWallLight(s, board) {
  if (s.phase === 'finished' || !s.wallOwners || !s.wallOwners.size || !board.offsetWidth) return;
  const canvas = document.createElement('canvas');
  if (!canvas.getContext) return;

  const W = board.offsetWidth, H = board.offsetHeight;
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const layer = () => {
    const c = document.createElement('canvas');
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    return [c, ctx];
  };

  // Un calque blanc par couleur : il sert de masque pour éteindre les croisements.
  const masks = new Map();
  for (const [wall, color] of s.wallOwners) {
    if (!masks.has(color)) masks.set(color, layer());
    drawBeam(s, board, wall, masks.get(color)[1], W, H);
  }

  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const out = canvas.getContext('2d');
  for (const [color, [mask]] of masks) {
    const [tinted, ctx] = layer();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(mask, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    for (const [other, [otherMask]] of masks) if (other !== color) ctx.drawImage(otherMask, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.globalAlpha = wallLightAlpha(color);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, tinted.width, tinted.height);
    out.drawImage(tinted, 0, 0);
  }

  canvas.className = 'wall-light';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.filter = `blur(${Math.round(board.children[0].offsetWidth * WALL_LIGHT_BLUR)}px)`;
  board.append(canvas);
}

// Côté éclairé : celui du pion lors de la pose (wallSides) ; à défaut, vers le bord le plus proche.
function beamDirection(s, wall, a, b, vertical) {
  const n = s.size, side = s.wallSides?.get(wall);
  if (vertical) {
    const column = a % n;
    return side === a ? 'left' : side === b ? 'right' : (column + 1) <= n - (column + 1) ? 'left' : 'right';
  }
  const row = Math.floor(a / n);
  return side === a ? 'up' : side === b ? 'down' : (row + 1) <= n - (row + 1) ? 'up' : 'down';
}

// Dernière case éclairée avant un mur posé en travers du faisceau, ou null s'il atteint le bord.
function beamStop(s, start, dir, vertical, row) {
  const n = s.size, step = {left: -1, right: 1, up: -n, down: n}[dir];
  let cell = start;
  while (true) {
    const next = cell + step;
    const inside = vertical ? next >= row * n && next < row * n + n : next >= 0 && next < n * n;
    if (!inside) return null;
    if (s.walls.has(edge(cell, next))) return cell;
    cell = next;
  }
}

// Dessine en blanc le faisceau d'un mur (dégradé jusqu'au bord, coupé au premier mur rencontré).
function drawBeam(s, board, wall, ctx, W, H) {
  const cells = board.children;
  const [a, b] = wall.split(':').map(Number), vertical = b === a + 1, row = Math.floor(a / s.size);
  const A = cells[a], B = cells[b];
  const dir = beamDirection(s, wall, a, b, vertical);

  // Position du mur (milieu de l'interstice entre A et B) et longueur du segment éclairé.
  const wx = vertical ? (A.offsetLeft + A.offsetWidth + B.offsetLeft) / 2 : A.offsetLeft;
  const wy = vertical ? A.offsetTop : (A.offsetTop + A.offsetHeight + B.offsetTop) / 2;
  const len = vertical ? A.offsetHeight : A.offsetWidth;
  const toEdge = {left: wx, right: W - wx, up: wy, down: H - wy}[dir];

  const stop = beamStop(s, dir === 'left' || dir === 'up' ? a : b, dir, vertical, row);
  const reach = stop === null ? toEdge : {
    left: wx - cells[stop].offsetLeft,
    right: cells[stop].offsetLeft + cells[stop].offsetWidth - wx,
    up: wy - cells[stop].offsetTop,
    down: cells[stop].offsetTop + cells[stop].offsetHeight - wy,
  }[dir];

  const gradient = vertical
    ? ctx.createLinearGradient(wx, 0, dir === 'left' ? wx - toEdge : wx + toEdge, 0)
    : ctx.createLinearGradient(0, wy, 0, dir === 'up' ? wy - toEdge : wy + toEdge);
  gradient.addColorStop(0, '#fff');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  if (vertical) ctx.fillRect(dir === 'left' ? wx - reach : wx, wy, reach, len);
  else ctx.fillRect(wx, dir === 'up' ? wy - reach : wy, len, reach);
}
