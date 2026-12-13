const $=s=>document.querySelector(s), form=$('#settings'), colors=['#27e1c4','#ff817c','#b78aff','#f8c962'];
const options=(name,start,end,selected)=>{form.elements[name].innerHTML=Array.from({length:end-start+1},(_,i)=>`<option value="${i+start}" ${i+start===selected?'selected':''}>${i+start}</option>`).join('');};
options('square',0,4,1);options('round',0,4,1);for(const [type,other] of [['square','round'],['round','square']])form.elements[type].onchange=()=>{if(+form.elements[type].value===0&&+form.elements[other].value===0)form.elements[other].value='1';};options('jokers',0,5,1);
for(const i of [1,2,3])form.elements['type'+i].value='human';
const preview=$('#board-preview');
const previewCells=[];
for(let y=1;y<=13;y++)for(let x=1;x<=13;x++){
  const isChoice=x===y&&x>=7;
  const cell=document.createElement(isChoice?'button':'span');cell.className='preview-cell';
  if(isChoice){cell.type='button';cell.textContent=x;cell.setAttribute('aria-label',`Choisir un plateau ${x} × ${x}`);cell.onfocus=()=>paintPreview(x);cell.onclick=e=>{e.stopPropagation();selectSize(x);};}
  preview.append(cell);previewCells.push({cell,x,y});
}
function paintPreview(hoverSize=null){const selected=+form.elements.size.value;for(const {cell,x,y} of previewCells){const chosen=x<=selected&&y<=selected;const hovered=hoverSize!==null&&x<=hoverSize&&y<=hoverSize;cell.className='preview-cell'+(chosen?' preview-active':'')+(hovered?' preview-hover':'');if(x===y&&x>=7)cell.setAttribute('aria-pressed',String(x===selected));}$('#board-size-description').textContent=`Sélection : ${selected} × ${selected}${hoverSize!==null&&hoverSize!==selected?` · Survol : ${hoverSize} × ${hoverSize}`:''}`;}
function selectSize(size){form.elements.size.value=String(size);paintPreview(size);}
function previewSizeAt(e){const rect=preview.getBoundingClientRect();const x=Math.floor((e.clientX-rect.left)/rect.width*13)+1;const y=Math.floor((e.clientY-rect.top)/rect.height*13)+1;return Math.max(7,Math.min(13,Math.max(x,y)));}
preview.onmousemove=e=>paintPreview(previewSizeAt(e));
preview.onmouseleave=()=>paintPreview();
preview.onclick=e=>selectSize(previewSizeAt(e));
for(const i of [2,3]){
  $('#add-player'+i).onclick=()=>{$('#add-player'+i).hidden=true;$('#optional-player'+i).hidden=false;const input=form.elements['name'+i];if(!input.value.trim())input.value=`Joueur ${i+1}`;input.focus();};
  $('#remove-player'+i).onclick=()=>{form.elements['name'+i].value='';form.elements['type'+i].value='human';$('#optional-player'+i).hidden=true;$('#add-player'+i).hidden=false;$('#add-player'+i).focus();};
}
paintPreview();
let state, focusIndex=0, litTurn=null, selected=null, moves=[], pending=null, placementType='square', resultShown=false, wins=new Map(), clockId=null, deadline=null, aiTimer=null, aiPlan=null;
form.elements.unlimited.onchange=()=>{form.elements.duration.disabled=form.elements.unlimited.checked;};
form.elements.unlimited.onchange();
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
form.onsubmit=e=>{e.preventDefault();const size=+form.elements.size.value,square=+form.elements.square.value,round=+form.elements.round.value,jokers=+form.elements.jokers.value;let players=colors.map((color,i)=>({name:form.elements['name'+i].value.trim(),color,jokers,remaining:{square,round},slot:i,isAI:i>0&&form.elements['type'+i].value.startsWith('ai'),aiLevel:form.elements['type'+i]?.value==='ai-hard'?'hard':'normal'})).filter(player=>player.slot<2||player.name).map(player=>({...player,name:player.name||`Joueur ${player.slot+1}`}));if(!square&&!round){form.elements.square.value='1';return form.onsubmit(e);}const count=players.length;state={size,startJokers:jokers,players,duration:form.elements.unlimited.checked?0:+form.elements.duration.value,pieces:[],walls:new Set(),wallOwners:new Map(),active:0,phase:'placement',sequence:[],turns:0};for(let k=0;k<square+round;k++){let order=Array.from({length:count},(_,i)=>i);if(k%2)order.reverse();state.sequence.push(...order);}if(form.elements.placement.value==='random'){const cells=shuffle(Array.from({length:size*size},(_,i)=>i));for(let p=0;p<count;p++)for(const type of ['square','round'])for(let n=0;n<players[p].remaining[type];n++)state.pieces.push({id:state.pieces.length,owner:p,type,pos:cells.pop()});state.phase='move';}cancelAI();aiPlan=null;selected=null;pending=null;moves=[];placementType=square?'square':'round';resultShown=false;litTurn=null;focusIndex=0;$('#setup').hidden=true;$('#game').hidden=false;startClock();render();};
function render(){const s=state,p=s.players[s.active], board=$('#board');const hadFocus=!!document.activeElement&&!!board.contains&&board.contains(document.activeElement);board.style.gridTemplateColumns=`repeat(${s.size},1fr)`;board.innerHTML='';board.style.setProperty('--active-color', p.color);board.className=s.phase==='placement'&&!isAiTurn()?`placing-${placementType}`:'';focusIndex=Math.max(0,Math.min(s.size*s.size-1,focusIndex));lightNeon(s);const byPos=new Map(s.pieces.map(x=>[x.pos,x]));const destinations=new Set(moves.map(m=>m.to));const territory=new Map(),wallEls=new Map(),breakCells=[];if(s.phase==='finished')for(const zone of zones(s))if(zone.owners.length===1)for(const pos of zone.cells)territory.set(pos,zone.owners[0]);for(let i=0;i<s.size*s.size;i++){const cell=document.createElement('button');cell.className='cell'+(destinations.has(i)?' possible':'')+(selected?.pos===i?' selected':'');if(territory.has(i)){const owner=territory.get(i);cell.classList.add('territory');cell.style.setProperty('--territory-color',s.players[owner].color);cell.title=`Territoire de ${s.players[owner].name}`;}if(destinations.has(i)) { const move=chooseDestinationMove(moves,i); if(move.broken) { const points=move.broken.split(':').map(n=>`${+n%s.size+1}, ${Math.floor(+n/s.size)+1}`); cell.classList.add('can-break');breakCells.push([cell,move.broken]); cell.title=`Casse le mur entre ${points.join(' et ')} et utilise un joker`; } }cell.setAttribute('aria-label',`Case ${i%s.size+1}, ${Math.floor(i/s.size)+1}${destinations.has(i)?', destination possible':''}${cell.title ? ' : '+cell.title : ''}`);cell.tabIndex=i===focusIndex?0:-1;cell.onfocus=()=>{focusIndex=i;};cell.onclick=()=>{focusIndex=i;if(!isAiTurn())clickCell(i);};const piece=byPos.get(i);if(piece){const el=document.createElement('span');el.className=`piece ${piece.type}`;el.style.setProperty('--color',s.players[piece.owner].color);cell.append(el);cell.setAttribute('aria-label',`${s.players[piece.owner].name}, pion ${piece.type==='square'?'carré':'rond'}, case ${i%s.size+1}, ${Math.floor(i/s.size)+1}${selected?.pos===i?', sélectionné':''}`);}for(const [d,n] of [['right',i+1],['bottom',i+s.size]])if((d==='right'?i%s.size<s.size-1:i+s.size<s.size*s.size)&&s.walls.has(edge(i,n))){const w=document.createElement('span');w.className=`wall ${d}`;w.style.setProperty('--wall-color',s.wallOwners.get(edge(i,n)) || '#d8fff7');wallEls.set(edge(i,n),w);cell.append(w);}board.append(cell);}
  for(const [cell,broken] of breakCells){const target=on=>{const w=wallEls.get(broken);if(w)w.classList[on?'add':'remove']('target');};const focus=cell.onfocus;cell.onmouseenter=()=>target(true);cell.onmouseleave=()=>target(false);cell.onfocus=()=>{focus?.();target(true);};cell.onblur=()=>target(false);}
  if(s.phase==='wall'){const pos=pending.to,cell=board.children[pos];for(const n of neighbours(s,pos)){if(s.walls.has(edge(pos,n)))continue;const d=n===pos+1?'right':n===pos-1?'left':n>pos?'bottom':'top';const b=document.createElement('button');b.className=`wall-choice ${d}`;b.setAttribute('aria-label',`Construire un mur ${wallSides[d]}`);b.title=`Mur ${wallSides[d]}`;b.onclick=e=>{e.stopPropagation();if(isAiTurn()||checkExpiry())return;placeWall(pos,n);};cell.append(b);}}
  const turn=$('#turn');if(s.phase==='finished')turn.textContent=s.interrupted?'Partie interrompue':'Partie terminée !';else{turn.textContent='';const who=document.createElement('span');who.className='turn-name';who.textContent=p.name;turn.append('Tour de ',who);}$('#status').textContent=({placement:'Placez un pion : choisissez sa forme, puis une case libre',move:selected?'Choisissez une destination éclairée':'Sélectionnez un de vos pions',wall:'Construisez un mur autour du pion',finished:'Résultat final'})[s.phase];$('#controls').innerHTML='';$('#hint').textContent='';
  if(s.phase==='placement'){for(const type of ['square','round'].filter(type=>s.players.some(player=>player.remaining[type]>0)||s.pieces.some(piece=>piece.type===type))){const b=document.createElement('button');b.type='button';b.className='shape-choice'+(placementType===type?' active':'');b.setAttribute('aria-pressed',String(placementType===type));const icon=document.createElement('span');icon.className=`shape-icon ${type}`;icon.setAttribute('aria-hidden','true');const label=document.createElement('span');label.textContent=type==='square'?'Carré':'Rond';const count=document.createElement('small');count.textContent=`× ${p.remaining[type]}`;b.append(icon,label,count);b.setAttribute('aria-label',`Pion ${type==='square'?'carré':'rond'}, ${p.remaining[type]} restant${p.remaining[type]>1?'s':''}`);b.disabled=!p.remaining[type]||isAiTurn();b.onclick=()=>{placementType=type;render();};$('#controls').append(b);}}
  if(s.phase==='move'&&[...destinations].some(to=>chooseDestinationMove(moves,to).broken))$('#hint').textContent='✦ Une étoile casse un mur et utilise un joker.';
  const liveScores=scores(s);
  const stats=s.phase==='finished'?liveScores:null;
  updateClockDisplay();
  $('#results').hidden=!stats;
  $('#panel-eyebrow').textContent='FIN DE PARTIE';$('#panel-eyebrow').hidden=!stats;
  $('#players').innerHTML='';
  if(!stats)s.players.forEach((pl,i)=>{
    const row=document.createElement('div');row.className='player'+(i===s.active?' active':'');row.style.setProperty('--color',pl.color);
    const dot=document.createElement('span');dot.className='dot';dot.style.setProperty('--color',pl.color);
    const details=document.createElement('span');details.className='player-details';
    const name=document.createElement('strong');name.textContent=pl.name+(pl.isAI?(pl.aiLevel==='hard'?' · IA +':' · IA'):'');
    const info=document.createElement('small');const won=wins.get(pl.color)||0;const parts=[`${liveScores[i].score} case${liveScores[i].score>1?'s':''}`];if(s.startJokers===undefined?pl.jokers>0:s.startJokers>0)parts.push(`✦ ${pl.jokers} joker${pl.jokers>1?'s':''}`);if(wins.size)parts.push(`${won} victoire${won>1?'s':''}`);info.textContent=parts.join(' · ');
    details.append(name,info);row.append(dot,details);$('#players').append(row);
  });
  if(stats){
    const ranking=[...stats].sort((a,b)=>b.score-a.score||b.largest-a.largest);
    const winners=ranking.filter(x=>x.score===ranking[0].score&&x.largest===ranking[0].largest);
    if(!resultShown){resultShown=true;if(!s.interrupted&&winners.length===1){const color=s.players[winners[0].owner].color;wins.set(color,(wins.get(color)||0)+1);}}
    showResults(s,stats);
    $('#hint').textContent='';
  }
  $('#primary-action').textContent=stats?'Rejouer':'Clore la partie';$('#primary-action').className=stats?'':'secondary';$('.panel-actions')&&($('.panel-actions').className='panel-actions'+(stats?'':' quiet'));
  if(isAiTurn())$('#hint').textContent='L’ordinateur réfléchit…';
  drawWallLight(s,board);
  if(hadFocus){const target=s.phase==='wall'?board.children[pending.to].querySelector?.('.wall-choice'):board.children[focusIndex];target?.focus?.();}
  scheduleAI();

}
// Intensité du faisceau : 0.32 = maquette de référence ; atténuation de 60 % pour toutes les couleurs (à ajuster après essais).
const WALL_LIGHT_ATTENUATION={default:.6}, wallLightAlpha=color=>.32*(1-(WALL_LIGHT_ATTENUATION[color]??WALL_LIGHT_ATTENUATION.default));
// Faisceau lumineux diffus projeté par chaque mur, du côté où se trouvait le pion lors de la pose, jusqu'au bord ; éteint là où deux couleurs se croisent.
function drawWallLight(s,board){
  if(s.phase==='finished'||!s.wallOwners||!s.wallOwners.size||!board.offsetWidth)return;
  const canvas=document.createElement('canvas');if(!canvas.getContext)return;
  const n=s.size,W=board.offsetWidth,H=board.offsetHeight,dpr=Math.min(2,globalThis.devicePixelRatio||1),cells=board.children;
  const layer=()=>{const c=document.createElement('canvas');c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);const x=c.getContext('2d');x.scale(dpr,dpr);return [c,x];};
  const masks=new Map();
  for(const [e,color] of s.wallOwners){
    const [a,b]=e.split(':').map(Number),vertical=b===a+1,r=Math.floor(a/n),c=a%n,A=cells[a],B=cells[b];
    const side=s.wallSides?.get(e);const dir=vertical?(side===a?'left':side===b?'right':(c+1)<=n-(c+1)?'left':'right'):(side===a?'up':side===b?'down':(r+1)<=n-(r+1)?'up':'down');
    const wx=vertical?(A.offsetLeft+A.offsetWidth+B.offsetLeft)/2:A.offsetLeft,wy=vertical?A.offsetTop:(A.offsetTop+A.offsetHeight+B.offsetTop)/2,len=vertical?A.offsetHeight:A.offsetWidth;
    const d={left:wx,right:W-wx,up:wy,down:H-wy}[dir];
    // Le faisceau s'arrête au premier mur posé en travers de son chemin.
    const step={left:-1,right:1,up:-n,down:n}[dir];let cell=dir==='left'||dir==='up'?a:b,stop=null;
    while(true){const next=cell+step,inside=vertical?next>=r*n&&next<r*n+n:next>=0&&next<n*n;if(!inside)break;if(s.walls.has(edge(cell,next))){stop=cell;break;}cell=next;}
    const reach=stop===null?d:{left:wx-cells[stop].offsetLeft,right:cells[stop].offsetLeft+cells[stop].offsetWidth-wx,up:wy-cells[stop].offsetTop,down:cells[stop].offsetTop+cells[stop].offsetHeight-wy}[dir];
    if(!masks.has(color))masks.set(color,layer());const x=masks.get(color)[1];
    const g=vertical?x.createLinearGradient(wx,0,dir==='left'?wx-d:wx+d,0):x.createLinearGradient(0,wy,0,dir==='up'?wy-d:wy+d);
    g.addColorStop(0,'#fff');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;
    if(vertical)x.fillRect(dir==='left'?wx-reach:wx,wy,reach,len);else x.fillRect(wx,dir==='up'?wy-reach:wy,len,reach);
  }
  canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);const out=canvas.getContext('2d');
  for(const [color,[mask]] of masks){
    const [t,tx]=layer();tx.setTransform(1,0,0,1,0,0);tx.drawImage(mask,0,0);
    tx.globalCompositeOperation='destination-out';for(const [other,[m]] of masks)if(other!==color)tx.drawImage(m,0,0);
    tx.globalCompositeOperation='source-in';tx.globalAlpha=wallLightAlpha(color);tx.fillStyle=color;tx.fillRect(0,0,t.width,t.height);
    out.drawImage(t,0,0);
  }
  canvas.className='wall-light';canvas.setAttribute('aria-hidden','true');canvas.style.filter=`blur(${Math.round(cells[0].offsetWidth*.25)}px)`;board.append(canvas);
}
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('resize',()=>{if(state&&!$('#game').hidden)render();});
const wallSides={top:'en haut',bottom:'en bas',left:'à gauche',right:'à droite'};
function lightNeon(s){const game=$('#game'),wrap=$('#board-wrap');const color=s.phase==='finished'?'#d8fff7':s.players[s.active].color;game.style.setProperty('--active-color',color);const key=s.phase==='finished'?'end':s.active;if(key===litTurn||!wrap)return;litTurn=key;wrap.classList.remove('ignite');void wrap.offsetWidth;wrap.classList.add('ignite');}
$('#board').onkeydown=e=>{if(!state||e.target?.classList?.contains('wall-choice'))return;const n=state.size,steps={ArrowLeft:-1,ArrowRight:1,ArrowUp:-n,ArrowDown:n};if(!(e.key in steps))return;const next=focusIndex+steps[e.key];if(next<0||next>=n*n||(Math.abs(steps[e.key])===1&&Math.floor(next/n)!==Math.floor(focusIndex/n)))return;e.preventDefault();const cells=$('#board').children;cells[focusIndex].tabIndex=-1;focusIndex=next;cells[next].tabIndex=0;cells[next].focus();};
function chooseDestinationMove(available,to){const choices=available.filter(m=>m.to===to);return choices.find(m=>!m.broken)||choices[0];}
function clickCell(i){if(checkExpiry())return;const s=state;if(s.phase==='placement'){if(s.pieces.some(p=>p.pos===i)||!s.players[s.active].remaining[placementType])return;s.pieces.push({id:s.pieces.length,owner:s.active,type:placementType,pos:i});s.players[s.active].remaining[placementType]--;s.sequence.shift();if(s.sequence.length)s.active=s.sequence[0];else{s.active=0;s.phase='move';if(!hasMove(s,0))finishOrAdvance(s);startClock();}if(!s.players[s.active].remaining[placementType])placementType=placementType==='square'?'round':'square';render();return;}if(s.phase!=='move')return;const piece=s.pieces.find(p=>p.pos===i&&p.owner===s.active);if(piece){selected=piece;moves=legalMoves(s,piece);render();return;}const move=chooseDestinationMove(moves,i);if(move)applyMove(move);}
function deselectOutsideBoard(target){if(!state||state.phase!=='move'||!selected||isAiTurn()||$('#game').hidden)return false;if(target?.closest?.('#board, button, a, input, select, label, textarea'))return false;selected=null;moves=[];render();return true;}
if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('click',e=>deselectOutsideBoard(e.target));
function applyMove(move){const s=state;if(move.broken){s.walls.delete(move.broken);s.wallOwners.delete(move.broken);s.wallSides?.delete(move.broken);s.players[s.active].jokers--;}s.pieces.find(p=>p.id===move.piece).pos=move.to;pending=move;selected=null;moves=[];s.phase='wall';render();}
function showResults(s,stats){
  const ranking=[...stats].sort((a,b)=>b.score-a.score||b.largest-a.largest);
  const winners=ranking.filter(x=>x.score===ranking[0].score&&x.largest===ranking[0].largest);
  $('#results-winner').textContent=s.interrupted?'Partie interrompue · scores au moment de l’arrêt':(winners.length>1?'Égalité : ':'Victoire de ')+winners.map(x=>s.players[x.owner].name).join(', ');
  const list=$('#results-scores');list.innerHTML='';
  ranking.forEach((entry,index)=>{
    const row=document.createElement('li');row.className='result-row';
    const rank=document.createElement('span');rank.className='result-rank';rank.textContent=index&&entry.score===ranking[index-1].score&&entry.largest===ranking[index-1].largest?list.children[index-1].firstChild.textContent:`${index+1}.`;
    const dot=document.createElement('span');dot.className='dot';dot.style.setProperty('--color',s.players[entry.owner].color);
    const details=document.createElement('span');details.className='result-details';
    const name=document.createElement('strong');name.textContent=s.players[entry.owner].name;
    const sub=document.createElement('small');sub.textContent=`Plus grande zone : ${entry.largest} · ${entry.count} territoire${entry.count===1?'':'s'} · ${wins.get(s.players[entry.owner].color)||0} victoire${(wins.get(s.players[entry.owner].color)||0)===1?'':'s'}`;
    details.append(name,sub);
    const score=document.createElement('strong');score.className='result-score';score.textContent=`${entry.score} cases`;
    row.append(rank,dot,details,score);list.append(row);
  });
  $('#results-turns').textContent=`${s.turns} tour${s.turns===1?'':'s'} joué${s.turns===1?'':'s'}`;
}
$('#home').onclick=()=>{if(state.phase!=='finished'&&!confirm("Revenir à l’accueil et quitter la partie en cours ?"))return;stopClock();cancelAI();wins.clear();state=null;$('#game').hidden=true;$('#setup').hidden=false;selected=null;moves=[];};
$('#primary-action').onclick=()=>{
  if(state.phase==='finished'){form.requestSubmit();return;}
  if(!confirm('Clore cette partie ? Les scores seront affichés sans ajouter de victoire.'))return;
  state.interrupted=true;state.phase='finished';stopClock();cancelAI();selected=null;moves=[];pending=null;render();
};

function stopClock(){if(clockId!==null){clearInterval(clockId);clockId=null;}deadline=null;}
function startClock(){stopClock();if(!state||state.phase!=='move'||!state.duration)return;deadline=Date.now()+state.duration*1000;clockId=setInterval(()=>{if(!checkExpiry())updateClockDisplay();},250);}
function updateClockDisplay(){const visible=!!state&&state.phase!=='placement'&&state.phase!=='finished';$('#timer').hidden=!visible||!state.duration;if(!visible)return;const remaining=deadline===null?null:Math.max(0,Math.ceil((deadline-Date.now())/1000));$('#timer-value').textContent=remaining===null?'Illimité':`${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,'0')}`;$('#timer').className='timer'+(remaining!==null&&remaining<=10?' urgent':'');}
function placeWall(pos,n){const s=state,player=s.players[s.active];s.walls.add(edge(pos,n));s.wallOwners.set(edge(pos,n),player.color);(s.wallSides||(s.wallSides=new Map())).set(edge(pos,n),pos);s.turns++;pending=null;finishOrAdvance(s);startClock();render();}
function checkExpiry(){if(deadline===null||Date.now()<deadline||!state||!['move','wall'].includes(state.phase))return false;stopClock();const s=state;if(s.phase==='wall'){const pos=pending.to;const choices=neighbours(s,pos).filter(n=>!s.walls.has(edge(pos,n)));if(choices.length){placeWall(pos,choices[Math.floor(Math.random()*choices.length)]);return true;}}selected=null;moves=[];finishOrAdvance(s);startClock();render();return true;}

function isAiTurn(){return !!state&&state.phase!=='finished'&&!!state.players[state.active].isAI;}
function cancelAI(){if(aiTimer!==null){clearTimeout(aiTimer);aiTimer=null;}}
function scheduleAI(){
  cancelAI();if(!isAiTurn())return;
  const game=state,owner=state.active,phase=state.phase;
  aiTimer=setTimeout(()=>{aiTimer=null;if(state!==game||!isAiTurn()||state.active!==owner||state.phase!==phase||checkExpiry())return;playAI();},350);
}
function playAI(){
  const s=state,p=s.players[s.active];
  if(s.phase==='placement'){
    const types=['square','round'].filter(type=>p.remaining[type]>0);
    const occupied=new Set(s.pieces.map(piece=>piece.pos));
    const empty=Array.from({length:s.size*s.size},(_,i)=>i).filter(i=>!occupied.has(i));
    if(!types.length||!empty.length)return;
    placementType=types[0];clickCell(GoBlockerAI.choosePlacement(s,s.active,placementType));return;
  }
  if(s.phase==='move'){
    aiPlan=GoBlockerAI.chooseTurn(s,s.active,{level:p.aiLevel});
    if(checkExpiry())return;
    if(!aiPlan){finishOrAdvance(s);startClock();render();return;}
    applyMove(aiPlan.move);return;
  }
  if(s.phase==='wall'){
    const pos=pending.to,valid=neighbours(s,pos).filter(n=>!s.walls.has(edge(pos,n)));
    const wall=aiPlan&&valid.includes(aiPlan.wall)?aiPlan.wall:valid[0];aiPlan=null;
    if(wall!==undefined)placeWall(pos,wall);
  }
}
