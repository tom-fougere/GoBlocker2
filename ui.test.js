const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');

function makeElement(){
  const element={children:[],style:{setProperty(key,value){this[key]=value;}},className:'',title:'',attributes:{},hidden:false};
  Object.defineProperty(element,'innerHTML',{set(){element.children=[];},get(){return '';}});
  Object.defineProperty(element,'firstChild',{get(){return element.children[0];}});
  element.classList={add(name){element.className+=' '+name;},remove(name){element.className=element.className.split(' ').filter(x=>x!==name).join(' ');},contains(name){return element.className.split(' ').includes(name);}};
  element.append=(...children)=>element.children.push(...children);
  element.setAttribute=(key,value)=>element.attributes[key]=value;
  element.focus=()=>{element.focused=true;};
  element.getBoundingClientRect=()=>({left:0,top:0,width:130,height:130});
  return element;
}
// Scripts chargés par index.html, dans le même ordre que le navigateur.
const scripts=[...fs.readFileSync('index.html','utf8').matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
function app(window){
  const elements=Object.fromEntries(['settings','names','setup','game','board','board-preview','board-size-description','add-player2','add-player3','remove-player2','remove-player3','optional-player2','optional-player3','turn','status','controls','hint','players','results','results-winner','results-scores','results-turns','panel-eyebrow','home','undo','primary-action','timer','timer-value','board-wrap'].map(x=>['#'+x,makeElement()]));
  elements['#settings'].elements=Object.fromEntries(['size','square','round','jokers','placement','order','duration','unlimited','name0','name1','name2','name3','type1','type2','type3'].map(x=>[x,makeElement()]));
  for(const name of ['type1','type2','type3'])elements['#settings'].elements[name].value='human';
  elements['#settings'].elements.duration.value='90';
  elements['#settings'].elements.unlimited.checked=true;
  Object.assign(elements['#settings'].elements.size,{value:'7'});
  for(const name of ['name0','name1','name2','name3'])elements['#settings'].elements[name].value='';
  const document={querySelector:s=>elements[s],querySelectorAll:()=>[],createElement:()=>makeElement()};
  const context=vm.createContext({document,confirm:()=>true,setInterval:()=>1,clearInterval:()=>{},setTimeout:()=>1,clearTimeout:()=>{},...(window?{window}:{})});
  vm.runInContext(scripts.map(file=>fs.readFileSync(file,'utf8')).join('\n'),context);
  return {context,elements};
}
test('le choix IA propose deux niveaux pour les joueurs 2 à 4',()=>{
  const html=fs.readFileSync('index.html','utf8');
  for(const i of [1,2,3]){
    assert.match(html,new RegExp(`name="type${i}" value="ai-normal"`));
    assert.match(html,new RegExp(`name="type${i}" value="ai-hard"`));
  }
  assert.doesNotMatch(html,/disabled aria-label="IA/);
  assert.doesNotMatch(html,/name="type0"/);
});
test('plateau interactif : aperçu au survol et sélection au clic ou au clavier',()=>{
  const {context,elements}=app();
  const form=elements['#settings'];
  const preview=elements['#board-preview'];
  assert.equal(preview.children.length,169);
  assert.equal(preview.children.filter(x=>x.className.includes('preview-active')).length,49);
  preview.onmousemove({clientX:85,clientY:85});
  assert.equal(form.elements.size.value,'7');
  assert.match(elements['#board-size-description'].textContent,/Survol : 9 × 9/);
  assert.equal(preview.children.filter(x=>x.className.includes('preview-active')).length,49);
  assert.equal(preview.children.filter(x=>x.className.includes('preview-hover')).length,81);
  preview.onmouseleave();
  assert.equal(preview.children.filter(x=>x.className.includes('preview-hover')).length,0);
  assert.equal(preview.children.filter(x=>x.className.includes('preview-active')).length,49);
  preview.onclick({clientX:125,clientY:125});
  assert.equal(form.elements.size.value,'13');
  preview.onmousemove({clientX:65,clientY:65});
  assert.equal(preview.children.filter(x=>x.className.includes('preview-active')).length,169);
  assert.equal(preview.children.filter(x=>x.className.includes('preview-hover')).length,49);
  const nine=preview.children[8*13+8];nine.onfocus();nine.onclick({stopPropagation(){}});
  assert.equal(form.elements.size.value,'9');
  elements['#add-player3'].onclick();
  assert.equal(elements['#add-player3'].hidden,true);
  assert.equal(elements['#optional-player3'].hidden,false);
  assert.equal(form.elements.name3.focused,true);
  assert.equal(form.elements.name3.value,'Joueur 4');
  Object.assign(form.elements,{square:{value:'1'},round:{value:'1'},jokers:{value:'1'},placement:{value:'random'},order:{value:'manual'},name0:{value:''},name1:{value:''},name2:{value:'  '},name3:{value:'Camille'}});
  form.onsubmit({preventDefault(){}});
  assert.equal(vm.runInContext('state.players.length',context),3);
  assert.equal(vm.runInContext('state.players[0].name',context),'Joueur 1');
  assert.equal(vm.runInContext('state.players[2].name',context),'Camille');
  assert.equal(vm.runInContext('state.players[2].color',context),'#f8c962');
  assert.equal(vm.runInContext('state.pieces.length',context),6);
});
test('cliquer sur une case étoilée détruit le mur annoncé et consomme un joker',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,players:[{name:'A',color:'red',jokers:1},{name:'B',color:'blue',jokers:1}],pieces:[{id:0,owner:0,type:'round',pos:24},{id:1,owner:1,type:'square',pos:48}],walls:new Set([edge(24,25)]),wallOwners:new Map([[edge(24,25),'blue']]),active:0,phase:'move',turns:0}; selected=state.pieces[0];moves=legalMoves(state,selected);render();`,context);
  const destination=elements['#board'].children[25];
  assert.match(destination.className,/can-break/);
  assert.match(destination.title,/4, 4 et 5, 4/);
  destination.onclick();
  assert.equal(vm.runInContext('state.players[0].jokers',context),0);
  assert.equal(vm.runInContext('state.walls.has(edge(24,25))',context),false);
  assert.equal(vm.runInContext('state.pieces[0].pos',context),25);
  assert.equal(vm.runInContext('state.phase',context),'wall');
});

test('un trajet en L sans mur est préféré à un trajet qui consomme un joker',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,players:[{name:'A',color:'red',jokers:1},{name:'B',color:'blue',jokers:0}],pieces:[{id:0,owner:0,type:'round',pos:24},{id:1,owner:1,type:'square',pos:48}],walls:new Set([edge(24,25)]),wallOwners:new Map([[edge(24,25),'blue']]),active:0,phase:'move',turns:0};selected=state.pieces[0];moves=legalMoves(state,selected);render();`,context);
  const destination=elements['#board'].children[32];
  assert.doesNotMatch(destination.className,/can-break/);
  destination.onclick();
  assert.equal(vm.runInContext('state.players[0].jokers',context),1);
  assert.equal(vm.runInContext('state.walls.has(edge(24,25))',context),true);
  assert.equal(vm.runInContext('state.pieces[0].pos',context),32);
});

test('le temps illimité est choisi par défaut et la durée peut être réactivée',()=>{
  const {elements}=app();const form=elements['#settings'];
  assert.equal(form.elements.unlimited.checked,true);
  assert.equal(form.elements.duration.disabled,true);
  form.elements.unlimited.checked=false;form.elements.unlimited.onchange();
  assert.equal(form.elements.duration.disabled,false);
  assert.equal(form.elements.duration.value,'90');
  assert.match(fs.readFileSync('index.html','utf8'),/name="unlimited" checked/);
});

test('les pions des autres joueurs gardent leur couleur pleine',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,players:[{name:'A',color:'red',jokers:0},{name:'B',color:'blue',jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:0},{id:1,owner:1,type:'round',pos:48}],walls:new Set(),wallOwners:new Map(),active:0,phase:'move',turns:0};render();`,context);
  assert.doesNotMatch(elements['#board'].children[0].children[0].className,/inactive/);
  assert.doesNotMatch(elements['#board'].children[48].children[0].className,/inactive/);
  vm.runInContext("state.active=1;render()",context);
  assert.doesNotMatch(elements['#board'].children[0].children[0].className,/inactive/);
  assert.doesNotMatch(elements['#board'].children[48].children[0].className,/inactive/);
  vm.runInContext("state.phase='finished';render()",context);
  assert.doesNotMatch(elements['#board'].children[0].children[0].className,/inactive/);
});

test('fin de partie : classement dans le panneau, territoires colorés et victoire comptée une seule fois',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,players:[{name:'A',color:'red',jokers:0},{name:'B',color:'blue',jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:0},{id:1,owner:1,type:'round',pos:48}],walls:new Set(),wallOwners:new Map(),active:0,phase:'finished',turns:12};for(let y=0;y<7;y++)state.walls.add(edge(y*7+3,y*7+4));render();render();`,context);
  assert.equal(elements['#results'].hidden,false);
  assert.equal(elements['#results-winner'].textContent,'Victoire de A');
  assert.equal(elements['#results-scores'].children[0].children[3].textContent,'28 cases');
  assert.match(elements['#results-scores'].children[0].children[2].children[1].textContent,/1 victoire/);
  assert.equal(elements['#board'].children[0].style['--territory-color'],'red');
  assert.equal(elements['#board'].children[48].style['--territory-color'],'blue');
  assert.equal(vm.runInContext("wins.get('red')",context),1);
  assert.equal(elements['#primary-action'].textContent,'Rejouer');
  elements['#home'].onclick();
  assert.equal(elements['#game'].hidden,true);
  assert.equal(elements['#setup'].hidden,false);
  assert.equal(vm.runInContext('wins.size',context),0);
});

test('rejouer conserve les victoires et la configuration existante',()=>{
  const {context,elements}=app();
  const form=elements['#settings'];
  Object.assign(form.elements,{size:{value:'9'},square:{value:'1'},round:{value:'2'},jokers:{value:'2'},placement:{value:'random'},order:{value:'manual'},name0:{value:'Alice'},name1:{value:'Bob'}});
  form.requestSubmit=()=>form.onsubmit({preventDefault(){}});
  vm.runInContext("wins.set('#27e1c4',2);state={phase:'finished'}",context);
  elements['#primary-action'].onclick();
  assert.equal(vm.runInContext('state.size',context),9);
  assert.equal(vm.runInContext('state.pieces.length',context),6);
  assert.equal(vm.runInContext('state.players[0].name',context),'Alice');
  assert.equal(vm.runInContext('state.players[0].jokers',context),2);
  assert.match(elements['#players'].children[0].children[1].children[1].textContent,/2 victoires/);
  assert.equal(elements['#primary-action'].textContent,'Clore la partie');
});

test('clore une partie affiche les scores sans enregistrer de victoire',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,players:[{name:'A',color:'red',jokers:0},{name:'B',color:'blue',jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:0},{id:1,owner:1,type:'round',pos:48}],walls:new Set(),wallOwners:new Map(),active:0,phase:'move',turns:2};for(let y=0;y<7;y++)state.walls.add(edge(y*7+3,y*7+4));render();`,context);
  elements['#primary-action'].onclick();
  assert.match(elements['#results-winner'].textContent,/Partie interrompue/);
  assert.equal(vm.runInContext('wins.size',context),0);
  assert.equal(elements['#primary-action'].textContent,'Rejouer');
});

test('une zone contestée reste sans couleur et une égalité ne donne pas de victoire',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,players:[{name:'A',color:'red',jokers:0},{name:'B',color:'blue',jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:0},{id:1,owner:1,type:'round',pos:48}],walls:new Set(),wallOwners:new Map(),active:0,phase:'finished',turns:0};render();`,context);
  assert.doesNotMatch(elements['#board'].children[0].className,/territory/);
  assert.match(elements['#results-winner'].textContent,/Égalité/);
  assert.equal(vm.runInContext('wins.size',context),0);
});

test('le temps écoulé avant un déplacement passe le tour',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,duration:30,players:[{name:'A',color:'red',jokers:0},{name:'B',color:'blue',jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:0},{id:1,owner:1,type:'round',pos:48}],walls:new Set(),wallOwners:new Map(),active:0,phase:'move',turns:0};startClock();render();deadline=Date.now()-1;checkExpiry();`,context);
  assert.equal(vm.runInContext('state.active',context),1);
  assert.equal(vm.runInContext('state.turns',context),0);
  assert.equal(elements['#timer-value'].textContent,'0:30');
});

test('après un déplacement, le temps écoulé construit un mur et avance',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,duration:30,players:[{name:'A',color:'red',jokers:0},{name:'B',color:'blue',jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:0},{id:1,owner:1,type:'round',pos:48}],walls:new Set(),wallOwners:new Map(),active:0,phase:'move',turns:0};startClock();applyMove(legalMoves(state,state.pieces[0])[0]);deadline=Date.now()-1;checkExpiry();`,context);
  assert.equal(vm.runInContext('state.walls.size',context),1);
  assert.equal(vm.runInContext('state.active',context),1);
  assert.equal(vm.runInContext('state.turns',context),1);
});

test('scores en direct et temps illimité',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,duration:0,players:[{name:'A',color:'red',jokers:0},{name:'B',color:'blue',jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:0},{id:1,owner:1,type:'round',pos:48}],walls:new Set(),wallOwners:new Map(),active:0,phase:'move',turns:0};for(let y=0;y<7;y++)state.walls.add(edge(y*7+3,y*7+4));startClock();render();`,context);
  assert.match(elements['#players'].children[0].children[1].children[1].textContent,/28 cases/);
  assert.match(elements['#players'].children[1].children[1].children[1].textContent,/21 cases/);
  assert.equal(elements['#timer-value'].textContent,'Illimité');
  assert.equal(vm.runInContext('deadline',context),null);
});

test('réglage du chronomètre conservé et option illimitée',()=>{
  const {context,elements}=app();
  const form=elements['#settings'];
  Object.assign(form.elements,{square:{value:'1'},round:{value:'1'},jokers:{value:'1'},placement:{value:'random'},name0:{value:'A'},name1:{value:'B'}});
  form.elements.duration.value='45';form.elements.unlimited.checked=false;
  form.onsubmit({preventDefault(){}});
  assert.equal(vm.runInContext('state.duration',context),45);
  assert.equal(elements['#timer-value'].textContent,'0:45');
  vm.runInContext("state.phase='finished'",context);
  form.elements.unlimited.checked=true;
  form.elements.unlimited.onchange();
  assert.equal(form.elements.duration.disabled,true);
  form.onsubmit({preventDefault(){}});
  assert.equal(vm.runInContext('state.duration',context),0);
  assert.equal(elements['#timer-value'].textContent,'Illimité');
});

test('un ordinateur place ses pions puis joue un tour complet',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,duration:0,players:[{name:'Humain',color:'red',jokers:0,remaining:{square:1,round:0}},{name:'Ordi',color:'blue',isAI:true,jokers:1,remaining:{square:1,round:0}}],pieces:[{id:0,owner:0,type:'square',pos:0}],walls:new Set(),wallOwners:new Map(),active:1,phase:'placement',sequence:[1],turns:0};render();playAI();`,context);
  assert.equal(vm.runInContext('state.pieces.length',context),2);
  assert.equal(vm.runInContext('state.phase',context),'move');
  vm.runInContext('state.active=1;render()',context);
  assert.match(elements['#players'].children[1].children[1].children[0].textContent,/IA/);
  const before=vm.runInContext('state.pieces[1].pos',context);
  elements['#board'].children[before].onclick();
  assert.equal(vm.runInContext('selected',context),null);
  vm.runInContext('playAI()',context);
  assert.equal(vm.runInContext('state.phase',context),'wall');
  assert.notEqual(vm.runInContext('state.pieces[1].pos',context),before);
  vm.runInContext('playAI()',context);
  assert.equal(vm.runInContext('state.turns',context),1);
  assert.equal(vm.runInContext('state.walls.size',context),1);
  assert.equal(vm.runInContext('state.active',context),0);
});

test('choix de l’ordinateur conservé et action en attente annulée au retour à l’accueil',()=>{
  const {context,elements}=app();let queued;
  context.setTimeout=callback=>{queued=callback;return 7;};
  const form=elements['#settings'];
  Object.assign(form.elements,{square:{value:'1'},round:{value:'1'},jokers:{value:'1'},placement:{value:'random'},name0:{value:'A'},name1:{value:'B'}});
  form.elements.type1.value='ai-normal';
  form.onsubmit({preventDefault(){}});
  assert.equal(vm.runInContext('state.players[1].isAI',context),true);
  vm.runInContext('state.active=1;render()',context);
  assert.equal(typeof queued,'function');
  elements['#home'].onclick();
  queued();
  assert.equal(vm.runInContext('state',context),null);
  assert.equal(elements['#setup'].hidden,false);
});

test('supprimer un joueur facultatif le retire de la partie et réinitialise son type',()=>{
  const {context,elements}=app();const form=elements['#settings'];
  elements['#add-player2'].onclick();form.elements.name2.value='Camille';form.elements.type2.value='ai-normal';
  elements['#remove-player2'].onclick();
  assert.equal(elements['#optional-player2'].hidden,true);
  assert.equal(elements['#add-player2'].hidden,false);
  assert.equal(elements['#add-player2'].focused,true);
  assert.equal(form.elements.name2.value,'');assert.equal(form.elements.type2.value,'human');
  Object.assign(form.elements,{square:{value:'1'},round:{value:'1'},jokers:{value:'1'},placement:{value:'random'}});
  form.onsubmit({preventDefault(){}});
  assert.equal(vm.runInContext('state.players.length',context),2);
  elements['#add-player2'].onclick();assert.equal(form.elements.name2.value,'Joueur 3');
});

test('le choix humain ou IA reste associé à chaque joueur après une revanche',()=>{
  const {context,elements}=app();
  const form=elements['#settings'];
  Object.assign(form.elements,{square:{value:'1'},round:{value:'1'},jokers:{value:'1'},placement:{value:'random'},name0:{value:'A'},name1:{value:'B'},name2:{value:'C'}});
  form.elements.type1.value='ai-hard';form.elements.type2.value='human';
  form.requestSubmit=()=>form.onsubmit({preventDefault(){}});
  form.requestSubmit();
  assert.equal(vm.runInContext('state.players[1].isAI',context),true);
  assert.equal(vm.runInContext('state.players[2].isAI',context),false);
  assert.equal(vm.runInContext('state.players[1].aiLevel',context),'hard');
  vm.runInContext("state.phase='finished'",context);
  elements['#primary-action'].onclick();
  assert.equal(vm.runInContext('state.players[1].isAI',context),true);
  assert.equal(vm.runInContext('state.players[1].aiLevel',context),'hard');
  assert.equal(vm.runInContext('state.players[2].isAI',context),false);
});

test('néon de la couleur du joueur actif et panneau épuré',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,duration:0,startJokers:0,players:[{name:'A',color:'red',jokers:0},{name:'B',color:'blue',jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:0},{id:1,owner:1,type:'round',pos:48}],walls:new Set(),wallOwners:new Map(),active:0,phase:'move',turns:0};render();`,context);
  assert.equal(elements['#game'].style['--active-color'],'red');
  assert.match(elements['#board-wrap'].className,/ignite/);
  assert.equal(elements['#timer'].hidden,true);
  assert.equal(elements['#panel-eyebrow'].hidden,true);
  assert.equal(elements['#primary-action'].className,'secondary');
  assert.doesNotMatch(elements['#players'].children[0].children[1].children[1].textContent,/joker|victoire/);
  vm.runInContext('state.active=1;render()',context);
  assert.equal(elements['#game'].style['--active-color'],'blue');
});

test('murs : libellés en français et placement : forme choisie visible',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,players:[{name:'A',color:'red',jokers:0,remaining:{square:1,round:1}},{name:'B',color:'blue',jokers:0,remaining:{square:1,round:1}}],pieces:[],walls:new Set(),wallOwners:new Map(),active:0,phase:'placement',sequence:[0,1,1,0],turns:0};render();`,context);
  assert.equal(elements['#board'].className,'placing-square');
  assert.equal(elements['#controls'].children[0].attributes['aria-pressed'],'true');
  vm.runInContext(`state.phase='move';state.pieces=[{id:0,owner:0,type:'square',pos:24},{id:1,owner:1,type:'round',pos:48}];applyMove(legalMoves(state,state.pieces[0])[0]);`,context);
  const labels=elements['#board'].children[vm.runInContext('pending.to',context)].children.filter(x=>x.className.startsWith('wall-choice')).map(x=>x.attributes['aria-label']);
  assert.ok(labels.length>0);
  for(const label of labels)assert.match(label,/Construire un mur (en haut|en bas|à gauche|à droite)/);
});

test('plateau navigable au clavier avec les flèches',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,duration:0,players:[{name:'A',color:'red',jokers:0},{name:'B',color:'blue',jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:0},{id:1,owner:1,type:'round',pos:48}],walls:new Set(),wallOwners:new Map(),active:0,phase:'move',turns:0};render();`,context);
  const cells=elements['#board'].children;
  assert.equal(cells[0].tabIndex,0);assert.equal(cells[1].tabIndex,-1);
  const key=k=>elements['#board'].onkeydown({key:k,target:cells[0],preventDefault(){}});
  key('ArrowLeft');assert.equal(vm.runInContext('focusIndex',context),0);
  key('ArrowRight');key('ArrowDown');
  assert.equal(vm.runInContext('focusIndex',context),8);
  assert.equal(cells[8].focused,true);assert.equal(cells[8].tabIndex,0);
});

test('survoler une case étoilée allume seulement le mur qui sera détruit',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,players:[{name:'A',color:'red',jokers:1},{name:'B',color:'blue',jokers:1}],pieces:[{id:0,owner:0,type:'square',pos:24},{id:1,owner:1,type:'round',pos:46}],walls:new Set([edge(24,25),edge(26,27)]),wallOwners:new Map(),active:0,phase:'move',turns:0};selected=state.pieces[0];moves=legalMoves(state,selected);render();`,context);
  const cells=elements['#board'].children;
  const wall=cells[24].children.find(x=>x.className.startsWith('wall right'));
  const other=cells[26].children.find(x=>x.className.startsWith('wall right'));
  assert.match(cells[26].className,/can-break/);
  cells[26].onmouseenter();
  assert.match(wall.className,/target/);
  assert.doesNotMatch(other.className,/target/);
  cells[26].onmouseleave();
  assert.doesNotMatch(wall.className,/target/);
});

test('le faisceau d’un mur part du côté du pion qui l’a posé',()=>{
  const {context}=app();
  vm.runInContext(`state={size:7,players:[{name:'A',color:'red',jokers:1},{name:'B',color:'blue',jokers:1}],pieces:[{id:0,owner:0,type:'square',pos:24},{id:1,owner:1,type:'round',pos:46}],walls:new Set(),wallOwners:new Map(),active:0,phase:'move',turns:0};applyMove(legalMoves(state,state.pieces[0]).find(m=>m.to===26));placeWall(26,27);`,context);
  assert.equal(vm.runInContext("state.wallSides.get(edge(26,27))",context),26);
});

test('une partie peut se jouer uniquement avec des pions ronds',()=>{
  const {context,elements}=app();
  const form=elements['#settings'];
  Object.assign(form.elements,{square:{value:'0'},round:{value:'2'},jokers:{value:'0'},placement:{value:'free'},name0:{value:'A'},name1:{value:'B'}});
  form.onsubmit({preventDefault(){}});
  assert.equal(vm.runInContext('placementType',context),'round');
  assert.deepEqual(elements['#controls'].children.filter(b=>b.className.includes('shape-choice')).map(b=>b.children[1].textContent),['Rond']);
  for(const cell of [0,1,2,3])vm.runInContext(`clickCell(${cell})`,context);
  assert.equal(vm.runInContext('state.phase',context),'move');
  assert.equal(vm.runInContext('state.pieces.map(p=>p.type).join()',context),'round,round,round,round');
});

test('une partie peut se jouer uniquement avec des pions carrés en placement aléatoire',()=>{
  const {context,elements}=app();
  const form=elements['#settings'];
  Object.assign(form.elements,{square:{value:'3'},round:{value:'0'},jokers:{value:'0'},placement:{value:'random'},name0:{value:'A'},name1:{value:'B'}});
  form.onsubmit({preventDefault(){}});
  assert.equal(vm.runInContext('state.pieces.length',context),6);
  assert(vm.runInContext("state.pieces.every(p=>p.type==='square')",context));
});

test('les deux formes ne peuvent pas être à zéro en même temps',()=>{
  const {elements}=app();
  const form=elements['#settings'];
  form.elements.square.value='0';form.elements.round.value='1';form.elements.square.onchange();
  assert.equal(form.elements.round.value,'1');
  form.elements.round.value='0';form.elements.round.onchange();
  assert.equal(form.elements.square.value,'1');
});
test('cliquer en dehors du plateau désélectionne le pion pris',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,players:[{name:'A',color:'red',jokers:1},{name:'B',color:'blue',jokers:1}],pieces:[{id:0,owner:0,type:'round',pos:24},{id:1,owner:1,type:'square',pos:48}],walls:new Set(),wallOwners:new Map(),active:0,phase:'move',turns:0};render();`,context);
  elements['#board'].children[24].onclick();
  assert.equal(vm.runInContext('selected?.pos',context),24);
  assert.ok(elements['#board'].children.some(x=>x.className.includes('possible')));
  const onBoard={closest:s=>s.includes('#board')?{}:null};
  assert.equal(vm.runInContext('deselectOutsideBoard',context)(onBoard),false);
  assert.equal(vm.runInContext('selected?.pos',context),24);
  const onButton={closest:s=>s.includes('button')?{}:null};
  assert.equal(vm.runInContext('deselectOutsideBoard',context)(onButton),false);
  const outside={closest:()=>null};
  assert.equal(vm.runInContext('deselectOutsideBoard',context)(outside),true);
  assert.equal(vm.runInContext('selected',context),null);
  assert.equal(vm.runInContext('moves.length',context),0);
  assert.ok(!elements['#board'].children.some(x=>x.className.includes('possible')||x.className.includes('selected')));
  assert.equal(elements['#status'].textContent,'Sélectionnez un de vos pions');
  elements['#board'].children[24].onclick();
  elements['#board'].children[25].onclick();
  assert.equal(vm.runInContext('state.phase',context),'wall');
  assert.equal(vm.runInContext('deselectOutsideBoard',context)(outside),false);
  assert.equal(vm.runInContext('state.phase',context),'wall');
  assert.equal(vm.runInContext('pending.to',context),25);
});

test('nouvelle partie : séquence de placement alternée et tirage aléatoire de tous les pions',()=>{
  const {context}=app();
  const players=[{name:'A',color:'red'},{name:'B',color:'blue'},{name:'C',color:'green'}];
  const settings={size:7,square:2,round:1,jokers:2,duration:0,players};
  const createGame=options=>vm.runInContext('createGame',context)(options);
  const plain=value=>JSON.parse(JSON.stringify(value));
  const free=createGame({...settings,placement:'free'});
  assert.equal(free.phase,'placement');
  assert.deepEqual(plain(free.sequence),[0,1,2,2,1,0,0,1,2]);
  assert.deepEqual(plain(free.players.map(p=>[p.jokers,p.remaining.square,p.remaining.round])),[[2,2,1],[2,2,1],[2,2,1]]);
  assert.notEqual(free.players[0].remaining,free.players[1].remaining);
  const random=createGame({...settings,placement:'random'});
  assert.equal(random.phase,'move');
  assert.equal(random.pieces.length,9);
  assert.equal(new Set(random.pieces.map(p=>p.pos)).size,9);
  assert.deepEqual(plain(random.pieces.filter(p=>p.owner===1).map(p=>p.type)),['square','square','round']);
});

test('tactile : un toucher entre deux cases vaut pour la case la plus proche, retoucher le pion le désélectionne',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,players:[{name:'A',color:'red',jokers:0},{name:'B',color:'blue',jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:24},{id:1,owner:1,type:'square',pos:48}],walls:new Set(),wallOwners:new Map(),active:0,phase:'move',turns:0};render();`,context);
  const board=elements['#board'];
  // Plateau factice de 130 px : la case 24 (colonne 4, ligne 4) couvre 55,7 à 74,3 px.
  board.onpointerdown({pointerType:'touch'});
  board.onclick({target:board,detail:1,clientX:74,clientY:65});
  assert.equal(vm.runInContext('selected?.pos',context),24);
  board.children[24].onclick({detail:1,clientX:65,clientY:65});
  assert.equal(vm.runInContext('selected',context),null);
});

test('tactile : une case étoilée demande un second toucher avant de casser le mur',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,players:[{name:'A',color:'red',jokers:1},{name:'B',color:'blue',jokers:1}],pieces:[{id:0,owner:0,type:'round',pos:24},{id:1,owner:1,type:'square',pos:48}],walls:new Set([edge(24,25)]),wallOwners:new Map([[edge(24,25),'blue']]),active:0,phase:'move',turns:0}; selected=state.pieces[0];moves=legalMoves(state,selected);render();`,context);
  const board=elements['#board'];
  board.onpointerdown({pointerType:'touch'});
  board.children[25].onclick({detail:1,clientX:84,clientY:65});
  assert.equal(vm.runInContext('state.pieces[0].pos',context),24);
  assert.match(board.children[25].className,/armed/);
  assert.match(board.children[24].children.find(x=>x.className.includes('wall')).className,/target/);
  assert.match(elements['#status'].textContent,/Touchez à nouveau/);
  board.children[25].onclick({detail:1,clientX:84,clientY:65});
  assert.equal(vm.runInContext('state.pieces[0].pos',context),25);
  assert.equal(vm.runInContext('state.players[0].jokers',context),0);
  // À la souris, le clic reste direct (l'aperçu se fait au survol).
  vm.runInContext(`state.phase='move';state.pieces[0].pos=24;state.players[0].jokers=1;state.walls=new Set([edge(24,25)]);pending=null;selected=state.pieces[0];moves=legalMoves(state,selected);render();`,context);
  board.onpointerdown({pointerType:'mouse'});
  board.children[25].onclick({detail:1,clientX:84,clientY:65});
  assert.equal(vm.runInContext('state.pieces[0].pos',context),25);
});

test('tactile : toucher une case voisine du pion construit le mur de ce côté',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,players:[{name:'A',color:'red',jokers:0},{name:'B',color:'blue',jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:24},{id:1,owner:1,type:'square',pos:48}],walls:new Set([edge(24,31)]),wallOwners:new Map(),active:0,phase:'wall',turns:0};pending={piece:0,to:24};render();`,context);
  const board=elements['#board'];
  board.onpointerdown({pointerType:'touch'});
  // Trop en diagonale, puis côté bas déjà muré : rien ne se passe.
  board.children[32].onclick({detail:1,clientX:84,clientY:84});
  board.children[31].onclick({detail:1,clientX:65,clientY:84});
  assert.equal(vm.runInContext('state.phase',context),'wall');
  // Case de gauche : mur à gauche du pion.
  board.children[23].onclick({detail:1,clientX:46,clientY:66});
  assert.equal(vm.runInContext('state.walls.has(edge(23,24))',context),true);
  assert.equal(vm.runInContext('state.active',context),1);
});

test('annuler : revient avant le déplacement en attente de mur, une seule fois',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,duration:0,players:[{name:'A',color:'red',jokers:1},{name:'B',color:'blue',jokers:1}],pieces:[{id:0,owner:0,type:'round',pos:24},{id:1,owner:1,type:'square',pos:48}],walls:new Set([edge(24,25)]),wallOwners:new Map([[edge(24,25),'blue']]),active:0,phase:'move',turns:0};undoSnapshot=null;render();`,context);
  assert.equal(elements['#undo'].disabled,true);
  elements['#board'].children[24].onclick();
  elements['#board'].children[25].onclick();
  assert.equal(vm.runInContext('state.phase',context),'wall');
  assert.equal(vm.runInContext('state.players[0].jokers',context),0);
  assert.equal(elements['#undo'].disabled,false);
  assert.match(elements['#undo'].title,/déplacement/);
  elements['#undo'].onclick();
  assert.equal(vm.runInContext('state.phase',context),'move');
  assert.equal(vm.runInContext('state.pieces[0].pos',context),24);
  assert.equal(vm.runInContext('state.players[0].jokers',context),1);
  assert.equal(vm.runInContext('state.walls.has(edge(24,25))',context),true);
  assert.equal(vm.runInContext("state.wallOwners.get(edge(24,25))",context),'blue');
  assert.equal(vm.runInContext('pending',context),null);
  assert.equal(elements['#undo'].disabled,true);
  assert.equal(vm.runInContext('undo()',context),false);
});

test('annuler après la pose du mur rend la main au joueur qui vient de jouer',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,duration:0,players:[{name:'A',color:'red',jokers:0},{name:'B',color:'blue',jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:24},{id:1,owner:1,type:'square',pos:0}],walls:new Set(),wallOwners:new Map(),active:0,phase:'move',turns:0};undoSnapshot=null;render();`,context);
  elements['#board'].children[24].onclick();
  elements['#board'].children[25].onclick();
  const choice=elements['#board'].children[25].children.find(x=>x.className.includes('wall-choice'));
  choice.onclick({stopPropagation(){}});
  assert.equal(vm.runInContext('state.active',context),1);
  assert.equal(vm.runInContext('state.walls.size',context),1);
  assert.equal(vm.runInContext('state.turns',context),1);
  elements['#undo'].onclick();
  assert.equal(vm.runInContext('state.active',context),0);
  assert.equal(vm.runInContext('state.phase',context),'move');
  assert.equal(vm.runInContext('state.walls.size',context),0);
  assert.equal(vm.runInContext('state.wallSides?.size||0',context),0);
  assert.equal(vm.runInContext('state.turns',context),0);
  assert.equal(vm.runInContext('state.pieces[0].pos',context),24);
});

test('contre l’ordinateur, annuler efface aussi son tour et rend la main à l’humain',()=>{
  const {context,elements}=app();
  vm.runInContext(`state={size:7,duration:0,players:[{name:'A',color:'red',jokers:0},{name:'Ordi',color:'blue',isAI:true,aiLevel:'normal',jokers:0}],pieces:[{id:0,owner:0,type:'square',pos:24},{id:1,owner:1,type:'square',pos:0}],walls:new Set(),wallOwners:new Map(),active:0,phase:'move',turns:0};undoSnapshot=null;render();`,context);
  elements['#board'].children[24].onclick();
  elements['#board'].children[25].onclick();
  elements['#board'].children[25].children.find(x=>x.className.includes('wall-choice')).onclick({stopPropagation(){}});
  vm.runInContext('playAI();playAI();',context);
  assert.equal(vm.runInContext('state.turns',context),2);
  assert.equal(vm.runInContext('state.active',context),0);
  assert.equal(elements['#undo'].disabled,false);
  elements['#undo'].onclick();
  assert.equal(vm.runInContext('state.turns',context),0);
  assert.equal(vm.runInContext('state.active',context),0);
  assert.equal(vm.runInContext('state.walls.size',context),0);
  assert.equal(vm.runInContext('state.pieces[1].pos',context),0);
});

test('annuler un placement libre et bouton masqué en fin de partie',()=>{
  const {context,elements}=app();
  const form=elements['#settings'];
  Object.assign(form.elements,{square:{value:'1'},round:{value:'1'},jokers:{value:'0'},placement:{value:'free'},name0:{value:'A'},name1:{value:'B'}});
  form.onsubmit({preventDefault(){}});
  assert.equal(elements['#undo'].disabled,true);
  elements['#board'].children[10].onclick();
  assert.equal(vm.runInContext('state.pieces.length',context),1);
  assert.equal(vm.runInContext('state.active',context),1);
  elements['#undo'].onclick();
  assert.equal(vm.runInContext('state.pieces.length',context),0);
  assert.equal(vm.runInContext('state.active',context),0);
  assert.equal(vm.runInContext('state.players[0].remaining.square',context),1);
  assert.equal(vm.runInContext('state.sequence.length',context),4);
  elements['#board'].children[10].onclick();
  elements['#primary-action'].onclick();
  assert.equal(elements['#undo'].hidden,true);
  assert.equal(vm.runInContext('undo()',context),false);
});

test('Rejouer et Accueil remontent en haut de la page',()=>{
  const scrolls=[];
  const {context,elements}=app({scrollTo:(x,y)=>scrolls.push([x,y])});
  elements['#settings'].onsubmit({preventDefault(){}});
  assert.deepEqual(scrolls,[[0,0]]);
  vm.runInContext("state.phase='finished'",context);
  elements['#settings'].requestSubmit=()=>elements['#settings'].onsubmit({preventDefault(){}});
  elements['#primary-action'].onclick();
  assert.deepEqual(scrolls,[[0,0],[0,0]]);
  elements['#home'].onclick();
  assert.equal(scrolls.length,3);
});
