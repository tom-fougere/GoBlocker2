const $=s=>document.querySelector(s), form=$('#settings'), colors=['#27e1c4','#ff817c','#b78aff','#f8c962'];
const options=(name,start,end,selected)=>{form.elements[name].innerHTML=Array.from({length:end-start+1},(_,i)=>`<option value="${i+start}" ${i+start===selected?'selected':''}>${i+start}</option>`).join('');};
options('square',1,4,1);options('round',1,4,1);options('jokers',0,5,1);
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
let state, selected=null, moves=[], pending=null, placementType='square', resultShown=false, wins=new Map(), clockId=null, deadline=null, aiTimer=null, aiPlan=null;
form.elements.unlimited.onchange=()=>{form.elements.duration.disabled=form.elements.unlimited.checked;};
form.elements.unlimited.onchange();
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
form.onsubmit=e=>{e.preventDefault();const size=+form.elements.size.value,square=+form.elements.square.value,round=+form.elements.round.value,jokers=+form.elements.jokers.value;let players=colors.map((color,i)=>({name:form.elements['name'+i].value.trim(),color,jokers,remaining:{square,round},slot:i,isAI:i>0&&form.elements['type'+i].value==='ai'})).filter(player=>player.slot<2||player.name).map(player=>({...player,name:player.name||`Joueur ${player.slot+1}`}));const count=players.length;state={size,players,duration:form.elements.unlimited.checked?0:+form.elements.duration.value,pieces:[],walls:new Set(),wallOwners:new Map(),active:0,phase:'placement',sequence:[],turns:0};for(let k=0;k<square+round;k++){let order=Array.from({length:count},(_,i)=>i);if(k%2)order.reverse();state.sequence.push(...order);}if(form.elements.placement.value==='random'){const cells=shuffle(Array.from({length:size*size},(_,i)=>i));for(let p=0;p<count;p++)for(const type of ['square','round'])for(let n=0;n<players[p].remaining[type];n++)state.pieces.push({id:state.pieces.length,owner:p,type,pos:cells.pop()});state.phase='move';}cancelAI();aiPlan=null;selected=null;pending=null;moves=[];placementType='square';resultShown=false;$('#setup').hidden=true;$('#game').hidden=false;startClock();render();};
function render(){const s=state,p=s.players[s.active], board=$('#board');board.style.gridTemplateColumns=`repeat(${s.size},1fr)`;board.innerHTML='';board.style.setProperty('--active-color', p.color);const byPos=new Map(s.pieces.map(x=>[x.pos,x]));const destinations=new Set(moves.map(m=>m.to));const territory=new Map();if(s.phase==='finished')for(const zone of zones(s))if(zone.owners.length===1)for(const pos of zone.cells)territory.set(pos,zone.owners[0]);for(let i=0;i<s.size*s.size;i++){const cell=document.createElement('button');cell.className='cell'+(destinations.has(i)?' possible':'')+(selected?.pos===i?' selected':'');if(territory.has(i)){const owner=territory.get(i);cell.classList.add('territory');cell.style.setProperty('--territory-color',s.players[owner].color);cell.title=`Territoire de ${s.players[owner].name}`;}if(destinations.has(i)) { const move=chooseDestinationMove(moves,i); if(move.broken) { const points=move.broken.split(':').map(n=>`${+n%s.size+1}, ${Math.floor(+n/s.size)+1}`); cell.classList.add('can-break'); cell.title=`Casse le mur entre ${points.join(' et ')} et utilise un joker`; } }cell.setAttribute('aria-label',`Case ${i%s.size+1}, ${Math.floor(i/s.size)+1}${cell.title ? ' : '+cell.title : ''}`);cell.onclick=()=>{if(!isAiTurn())clickCell(i);};const piece=byPos.get(i);if(piece){const el=document.createElement('span');el.className=`piece ${piece.type}${s.phase!=='finished'&&piece.owner!==s.active?' inactive':''}`;el.style.setProperty('--color',s.players[piece.owner].color);cell.append(el);cell.setAttribute('aria-label',`${s.players[piece.owner].name}, pion ${piece.type==='square'?'carré':'rond'}, case ${i%s.size+1}, ${Math.floor(i/s.size)+1}`);}for(const [d,n] of [['right',i+1],['bottom',i+s.size]])if((d==='right'?i%s.size<s.size-1:i+s.size<s.size*s.size)&&s.walls.has(edge(i,n))){const w=document.createElement('span');w.className=`wall ${d}`;w.style.setProperty('--wall-color',s.wallOwners.get(edge(i,n)) || '#d8fff7');if([...destinations].some(to=>chooseDestinationMove(moves,to).broken===edge(i,n)))w.classList.add('breakable');cell.append(w);}board.append(cell);}
  if(s.phase==='wall'){const pos=pending.to,cell=board.children[pos];for(const n of neighbours(s,pos)){if(s.walls.has(edge(pos,n)))continue;const d=n===pos+1?'right':n===pos-1?'left':n>pos?'bottom':'top';const b=document.createElement('button');b.className=`wall-choice ${d}`;b.setAttribute('aria-label',`Construire un mur ${d}`);b.onclick=e=>{e.stopPropagation();if(isAiTurn()||checkExpiry())return;placeWall(pos,n);};cell.append(b);}}
  $('#turn').textContent=s.phase==='finished'?(s.interrupted?'Partie interrompue':'Partie terminée !'):`Tour de ${p.name}`;$('#status').textContent=({placement:'Placez vos pions',move:'Déplacez un pion',wall:'Construisez un mur',finished:'Résultat final'})[s.phase];$('#controls').innerHTML='';$('#hint').textContent='';
  if(s.phase==='placement'){for(const type of ['square','round']){const b=document.createElement('button');b.className='secondary';b.textContent=`${type==='square'?'Carré':'Rond'} · ${p.remaining[type]}`;b.disabled=!p.remaining[type]||isAiTurn();b.style.opacity=placementType===type?'1':'.55';b.onclick=()=>{placementType=type;render();};$('#controls').append(b);}$('#hint').textContent='Choisissez un type, puis une case libre.';}
  if(s.phase==='move')$('#hint').textContent=selected?'Choisissez une destination. Une étoile indique que le déplacement casse un mur avec un joker.':'Choisissez un de vos pions.';
  if(s.phase==='wall')$('#hint').textContent="Choisissez un côté en pointillés pour construire votre mur.";
  const liveScores=scores(s);
  const stats=s.phase==='finished'?liveScores:null;
  updateClockDisplay();
  $('#results').hidden=!stats;
  $('#panel-eyebrow').textContent=stats?'FIN DE PARTIE':'PARTIE LOCALE';
  $('#players').innerHTML='';
  if(!stats)s.players.forEach((pl,i)=>{
    const row=document.createElement('div');row.className='player'+(i===s.active?' active':'');
    const dot=document.createElement('span');dot.className='dot';dot.style.setProperty('--color',pl.color);
    const details=document.createElement('span');details.className='player-details';
    const name=document.createElement('strong');name.textContent=pl.name+(pl.isAI?' · IA':'');
    const info=document.createElement('small');const won=wins.get(pl.color)||0;info.textContent=`${liveScores[i].score} cases · ${pl.jokers} joker${pl.jokers===1?'':'s'} · ${won} victoire${won===1?'':'s'}`;
    details.append(name,info);row.append(dot,details);$('#players').append(row);
  });
  if(stats){
    const ranking=[...stats].sort((a,b)=>b.score-a.score||b.largest-a.largest);
    const winners=ranking.filter(x=>x.score===ranking[0].score&&x.largest===ranking[0].largest);
    if(!resultShown){resultShown=true;if(!s.interrupted&&winners.length===1){const color=s.players[winners[0].owner].color;wins.set(color,(wins.get(color)||0)+1);}}
    showResults(s,stats);
    $('#hint').textContent='';
  }
  $('#primary-action').textContent=stats?'Rejouer':'Clore la partie';
  if(isAiTurn())$('#hint').textContent='L’ordinateur réfléchit…';
  scheduleAI();

}
function chooseDestinationMove(available,to){const choices=available.filter(m=>m.to===to);return choices.find(m=>!m.broken)||choices[0];}
function clickCell(i){if(checkExpiry())return;const s=state;if(s.phase==='placement'){if(s.pieces.some(p=>p.pos===i)||!s.players[s.active].remaining[placementType])return;s.pieces.push({id:s.pieces.length,owner:s.active,type:placementType,pos:i});s.players[s.active].remaining[placementType]--;s.sequence.shift();if(s.sequence.length)s.active=s.sequence[0];else{s.active=0;s.phase='move';if(!hasMove(s,0))finishOrAdvance(s);startClock();}if(!s.players[s.active].remaining[placementType])placementType=placementType==='square'?'round':'square';render();return;}if(s.phase!=='move')return;const piece=s.pieces.find(p=>p.pos===i&&p.owner===s.active);if(piece){selected=piece;moves=legalMoves(s,piece);render();return;}const move=chooseDestinationMove(moves,i);if(move)applyMove(move);}
function applyMove(move){const s=state;if(move.broken){s.walls.delete(move.broken);s.wallOwners.delete(move.broken);s.players[s.active].jokers--;}s.pieces.find(p=>p.id===move.piece).pos=move.to;pending=move;selected=null;moves=[];s.phase='wall';render();}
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
function updateClockDisplay(){const visible=!!state&&state.phase!=='placement'&&state.phase!=='finished';$('#timer').hidden=!visible;if(!visible)return;const remaining=deadline===null?null:Math.max(0,Math.ceil((deadline-Date.now())/1000));$('#timer-value').textContent=remaining===null?'Illimité':`${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,'0')}`;$('#timer').className='timer'+(remaining!==null&&remaining<=10?' urgent':'');}
function placeWall(pos,n){const s=state,player=s.players[s.active];s.walls.add(edge(pos,n));s.wallOwners.set(edge(pos,n),player.color);s.turns++;pending=null;finishOrAdvance(s);startClock();render();}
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
    placementType=types[Math.floor(Math.random()*types.length)];clickCell(empty[Math.floor(Math.random()*empty.length)]);return;
  }
  if(s.phase==='move'){
    aiPlan=GoBlockerAI.chooseTurn(s,s.active);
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
