const {test}=require('node:test');const assert=require('node:assert/strict');const {edge,legalMoves,zones,scores,finishOrAdvance}=require('./game.js');
const board=()=>({size:7,players:[{jokers:0},{jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:24},{id:1,owner:1,type:'round',pos:48}],walls:new Set(),active:0,phase:'move'});
test('carr� en ligne droite, rond en diagonale',()=>{let s=board();assert.deepEqual(new Set(legalMoves(s,s.pieces[0]).map(m=>m.to)),new Set([25,26,23,22,31,38,17,10]));s.pieces[0].type='round';assert.deepEqual(new Set(legalMoves(s,s.pieces[0]).map(m=>m.to)),new Set([25,23,31,17,32,18,30,16]));});
test('mur, obstacle et joker sur le trajet',()=>{let s=board();s.walls.add(edge(24,25));assert(!legalMoves(s,s.pieces[0]).some(m=>m.to===26));s.players[0].jokers=1;assert(legalMoves(s,s.pieces[0]).some(m=>m.to===26&&m.broken===edge(24,25)));s.pieces.push({id:2,owner:1,type:'round',pos:25});assert(!legalMoves(s,s.pieces[0]).some(m=>m.to===26));});
test('zones contr�l�es et fin de partie',()=>{let s=board();for(let y=0;y<7;y++)s.walls.add(edge(y*7+3,y*7+4));s.pieces[0].pos=0;s.pieces[1].pos=48;assert.equal(zones(s).length,2);assert.deepEqual(scores(s).map(x=>x.score),[28,21]);finishOrAdvance(s);assert.equal(s.phase,'finished');});
test('une zone contest�e ne rapporte rien',()=>{let s=board();assert.deepEqual(scores(s).map(x=>x.score),[0,0]);});

test('un pion rond peut atteindre une destination avec ou sans casser un mur',()=>{
  const s=board();
  s.pieces[0].type='round';
  s.players[0].jokers=1;
  s.walls.add(edge(24,25));
  const routes=legalMoves(s,s.pieces[0]).filter(m=>m.to===32);
  assert(routes.some(m=>m.broken===edge(24,25)));
  assert(routes.some(m=>m.broken===null));
  s.players[0].jokers=0;
  assert(legalMoves(s,s.pieces[0]).filter(m=>m.to===32).every(m=>m.broken===null));
});

test('un joker ne permet pas de traverser deux murs sur le même trajet',()=>{
  const s=board();
  s.players[0].jokers=1;
  s.walls.add(edge(24,25));
  s.walls.add(edge(25,26));
  assert(!legalMoves(s,s.pieces[0]).some(m=>m.to===26));
});
