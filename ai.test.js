const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chooseTurn}=require('./ai.js');
const {edge,legalMoves,neighbours}=require('./game.js');

test('l’ordinateur choisit un déplacement et un mur légaux sans modifier le plateau',()=>{
  const state={size:7,players:[{jokers:1},{jokers:1}],pieces:[{id:0,owner:0,type:'square',pos:24},{id:1,owner:1,type:'round',pos:48}],walls:new Set([edge(24,25)])};
  const before=JSON.stringify({...state,walls:[...state.walls]});
  const turn=chooseTurn(state,0,()=>0);
  assert(turn);
  assert(legalMoves(state,state.pieces[0]).some(m=>m.to===turn.move.to&&m.broken===turn.move.broken));
  assert(neighbours(state,turn.move.to).includes(turn.wall));
  assert(!state.walls.has(edge(turn.move.to,turn.wall))||turn.move.broken===edge(turn.move.to,turn.wall));
  assert.equal(JSON.stringify({...state,walls:[...state.walls]}),before);
});

test('un ordinateur bloqué ne choisit aucun tour',()=>{
  const state={size:7,players:[{jokers:0},{jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:0},{id:1,owner:1,type:'round',pos:48}],walls:new Set([edge(0,1),edge(0,7)])};
  assert.equal(chooseTurn(state,0),null);
});
