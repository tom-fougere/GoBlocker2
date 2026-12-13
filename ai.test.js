const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chooseTurn,choosePlacement,territory}=require('./ai.js');
const {edge,legalMoves,neighbours}=require('./game.js');
const snapshot=s=>JSON.stringify({...s,walls:[...s.walls]});

for(const level of ['normal','hard'])test(`niveau ${level} : déplacement et mur légaux sans modifier le plateau`,()=>{
  const state={size:7,players:[{jokers:1},{jokers:1}],pieces:[{id:0,owner:0,type:'square',pos:24},{id:1,owner:1,type:'round',pos:48}],walls:new Set([edge(24,25)])};
  const before=snapshot(state);
  const turn=chooseTurn(state,0,{level,random:()=>0});
  assert(turn);
  assert(legalMoves(state,state.pieces[0]).some(m=>m.to===turn.move.to&&m.broken===turn.move.broken));
  assert(neighbours(state,turn.move.to).includes(turn.wall));
  assert(!state.walls.has(edge(turn.move.to,turn.wall))||turn.move.broken===edge(turn.move.to,turn.wall));
  assert.equal(snapshot(state),before);
});

test('un ordinateur bloqué ne choisit aucun tour',()=>{
  const state={size:7,players:[{jokers:0},{jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:0},{id:1,owner:1,type:'round',pos:48}],walls:new Set([edge(0,1),edge(0,7)])};
  assert.equal(chooseTurn(state,0),null);
  assert.equal(chooseTurn(state,0,{level:'hard'}),null);
});

test('territoire potentiel : chaque case revient au pion qui l’atteint le premier, les égalités restent neutres',()=>{
  const state={size:7,players:[{jokers:0},{jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:0},{id:1,owner:1,type:'round',pos:48}],walls:new Set()};
  const {sure,potential}=territory(state);
  assert.deepEqual(sure,[0,0]);
  assert.deepEqual(potential,[21,21]);
});

test('une zone fermée est comptée comme territoire sûr',()=>{
  const state={size:7,players:[{jokers:0},{jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:0},{id:1,owner:1,type:'round',pos:48}],walls:new Set([edge(0,1),edge(0,7)])};
  const {sure,potential}=territory(state);
  assert.deepEqual(sure,[1,48]);
  assert.deepEqual(potential,[0,0]);
});

test('l’ordinateur ferme le passage qui lui assure la plus grande zone',()=>{
  // Une barrière sépare la colonne de gauche du reste, sauf entre (0,6) et (1,6).
  const walls=new Set(Array.from({length:6},(_,y)=>edge(y*7,y*7+1)));
  const state={size:7,players:[{jokers:0},{jokers:0}],pieces:[{id:0,owner:0,type:'round',pos:36},{id:1,owner:1,type:'square',pos:0}],walls};
  for(const level of ['normal','hard']){
    const turn=chooseTurn(state,0,{level,random:()=>0});
    const after=new Set(walls);after.add(edge(turn.move.to,turn.wall));
    const {sure}=territory({...state,walls:after,pieces:state.pieces.map(p=>p.id===0?{...p,pos:turn.move.to}:p)});
    assert(sure[0]>=42&&sure[1]<=7,`${level} : ${sure}`);
  }
});

test('placement initial : une case libre, loin de l’adversaire plutôt que contre le bord',()=>{
  const state={size:7,players:[{jokers:0},{jokers:0}],pieces:[{id:0,owner:1,type:'square',pos:0}],walls:new Set()};
  const pos=choosePlacement(state,0,'square',{random:()=>0});
  assert.notEqual(pos,0);
  const {potential}=territory({...state,pieces:[...state.pieces,{id:1,owner:0,type:'square',pos}]});
  assert(potential[0]>potential[1]);
});
