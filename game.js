// Pure game rules for Go Blocker II. The UI never mutates the board directly.
const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
const edge = (a,b) => [a,b].sort((x,y)=>x-y).join(':');
const neighbours = (s,p) => dirs.map(([dx,dy])=>[p%s.size+dx,Math.floor(p/s.size)+dy]).filter(([x,y])=>x>=0&&y>=0&&x<s.size&&y<s.size).map(([x,y])=>y*s.size+x);
function legalMoves(s, piece) {
  const found=[]; const occupied=new Set(s.pieces.map(p=>p.pos));
  function walk(pos,path,broken,dir,depth) {
    if(depth>0) {
      const walls = neighbours(s,pos).filter(n=>!s.walls.has(edge(pos,n)) || edge(pos,n)===broken);
      if(walls.length) found.push({piece:piece.id,to:pos,path:[...path],broken});
    }
    if(depth===2) return;
    for (const [dx,dy] of dirs) {
      if(depth===1 && (piece.type==='square' ? dx!==dir[0]||dy!==dir[1] : dx*dir[0]+dy*dir[1]!==0)) continue;
      const x=pos%s.size+dx,y=Math.floor(pos/s.size)+dy;
      if(x<0||y<0||x>=s.size||y>=s.size) continue;
      const next=y*s.size+x, wall=edge(pos,next);
      if(occupied.has(next)) continue;
      const hit=s.walls.has(wall);
      if(hit && (broken || !s.players[piece.owner].jokers)) continue;
      walk(next,[...path,next],hit?wall:broken,dir||[dx,dy],depth+1);
    }
  }
  walk(piece.pos,[],null,null,0); return found;
}
function zones(s) {
  const seen=new Set(), result=[];
  for(let i=0;i<s.size*s.size;i++) {
    if(seen.has(i)) continue;
    const cells=[i],owners=new Set(); seen.add(i);
    for(let n=0;n<cells.length;n++) {
      const p=cells[n]; s.pieces.filter(q=>q.pos===p).forEach(q=>owners.add(q.owner));
      for(const q of neighbours(s,p)) if(!seen.has(q)&&!s.walls.has(edge(p,q))) {seen.add(q);cells.push(q);}
    }
    result.push({cells,owners:[...owners]});
  }
  return result;
}
function scores(s) {
  const stats=s.players.map((_,owner)=>({owner,score:0,largest:0,count:0}));
  for(const z of zones(s)) if(z.owners.length===1) {const a=stats[z.owners[0]];a.score+=z.cells.length;a.largest=Math.max(a.largest,z.cells.length);a.count++;}
  return stats;
}
function hasMove(s,owner) {return s.pieces.some(p=>p.owner===owner&&legalMoves(s,p).length);}
function finishOrAdvance(s) {
  if(zones(s).every(z=>z.owners.length<2)) {s.phase='finished';return;}
  for(let n=1;n<=s.players.length;n++) {const p=(s.active+n)%s.players.length;if(hasMove(s,p)){s.active=p;s.phase='move';return;}}
  s.phase='finished';
}
if(typeof module!=='undefined') module.exports={edge,neighbours,legalMoves,zones,scores,hasMove,finishOrAdvance};

