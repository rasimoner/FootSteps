const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame, sourceDefining } = require('./support/game.cjs');

const page = 'derbi.html';
const first = ['bindDerbyControls','renderActionButtons'].map(name=>sourceDefining(name,{page}).file);
const { api, ctx } = loadGame({page,first,quiet:true});

function keyboard(compactDefense = false) {
  const game = api.controlDerby(api.createSantraPilot().simulation);
  const nodes = {}, listeners = {}, pointers = {};
  const element = id => nodes[id] ??= { style:{}, dataset:{}, firstChild:{style:{}}, lastChild:{},
    classList:{add(){},remove(){}}, addEventListener(type,listener){pointers[id+':'+type]=listener;}, setPointerCapture(){} };
  let now = 0;
  ctx.performance = {now:()=>now};
  ctx.addEventListener = (type,listener)=>{listeners[type]=listener;};
  const controls = api.bindDerbyControls({element,compactDefense,state:()=>game,enabled:()=>game.manual,signal(){}});
  const draw = ()=>{api.renderActionButtons(game,element,compactDefense);controls.draw();};
  function key(code,type='keydown',repeat=false) {
    let blocked=false;
    listeners[type]?.({type,code,repeat,preventDefault(){blocked=true;}});
    return blocked;
  }
  const up = code=>key(code,'keyup');
  const tap = code=>{key(code);up(code);};
  const pointer = (id,type) => pointers[id+':'+type]?.({type,pointerId:1,clientX:0,clientY:0,preventDefault(){}});
  draw();
  return {...controls,game,draw,key,up,tap,pointer,element,advance:ms=>{now+=ms;},blur:()=>listeners.blur()};
}

test('only arrows steer, diagonals normalize and scrolling belongs to active control',()=>{
  const {game,key,up,tap,read,advance,blur}=keyboard();
  for(const code of ['KeyX','Space','KeyC','ShiftLeft','ShiftRight'])tap(code);
  assert.deepEqual({...read()},{action:null,x:0,y:0,run:false});
  assert.ok(key('ArrowRight'));
  assert.ok(key('ArrowUp'));
  key('KeyE');
  advance(250);
  const run=read();
  assert.ok(run.run && run.x>0 && run.y<0);
  assert.ok(Math.abs(Math.hypot(run.x,run.y)-1)<1e-9);
  up('ArrowUp');
  assert.equal(read().x,1);
  blur();
  assert.deepEqual({...read()},{action:null,x:0,y:0,run:false});
  assert.ok(key('Space','keydown',true));
  game.manual=false;
  for(const code of ['ArrowLeft','Space'])assert.equal(key(code),false);
});

const directions=['KeyX','Space','KeyC','ShiftLeft'];
for(const [code,kinds] of Object.entries({
  KeyS:['loft','through','inside','oneTwo'], KeyD:['chip','hard','placed','cruyff'],
  KeyE:['rainbow','dash','stepover','roulette'],
})) test(code+' selects each swipe once and keeps the aiming stick independent',()=>{
  for(const [index,direction] of directions.entries()) {
    const {key,up,tap,read,advance}=keyboard();
    key('ArrowLeft');
    key(code);
    assert.equal(read().run,false);
    tap(direction);
    key(direction,'keydown',true);
    advance(300);
    const held=read();
    up(code);
    const command=code==='KeyE'?held:read();
    assert.equal(command.kind,kinds[index]);
    assert.equal(command.x,-1);
    assert.equal(command.run,command.kind==='dash');
    assert.equal(read().action,null);
  }
});

test('W, A, S and D commit one distinct command on release without steering',()=>{
  for(const [code,action,kind] of [['KeyW','pass','through'],['KeyA','pass','cross'],['KeyS','pass'],['KeyD','shot']]){
    const {key,up,read}=keyboard();
    key(code);
    assert.equal(read().action,null);
    up(code);
    const command=read();
    assert.deepEqual([command.action,command.kind,command.x,command.y],[action,kind,0,0]);
    assert.equal(read().action,null);
  }
});

test('a cross goes to a man in front of the goal, unlike a lob to the selected teammate',()=>{
  for(const cross of [false,true]) {
    const {game,key,tap,up,read}=keyboard(), {direction,players}=game.team, striker=players.at(-1), winger=players.find(player=>player.id===game.selectedId);
    Object.assign(winger,{position:{x:direction*(cross?44:0),y:-26}});
    api.placeSimulationBall(game.simulation,{ownerId:winger.id,teamId:game.team.id,position:{...winger.position}});
    Object.assign(striker,{position:{x:direction*40,y:2}});
    if(cross)tap('KeyA');
    else {key('KeyS');tap('KeyX');up('KeyS');}
    api.stepDerby(game,read());
    const {ball,events}=game.simulation;
    assert.ok(events[ball.flight.eventIndex].lofted);
    assert.equal(!!ball.flight.cross,cross);
    if(!cross)continue;
    assert.equal(ball.flight.toId,striker.id);
    assert.ok(ball.flight.target.x*direction>=api.RESTART_DATA.delivery.minimumTargetX && Math.abs(ball.flight.target.y)<=api.RESTART_DATA.delivery.maximumTargetY);
  }
});

test('a dash pushes the ball once and cannot renew its active window',()=>{
  const {game,key,tap,up,read,advance}=keyboard();
  function dash(){key('KeyE');tap('Space');up('KeyE');}
  dash();
  api.stepDerby(game,read());
  const {ball}=game.simulation;
  assert.ok(ball.carry && Math.hypot(ball.velocity.x,ball.velocity.y)>1);
  const player = game.team.players.find(p=>p.id===game.selectedId);
  assert.ok(Math.hypot(player.target.x-player.position.x,player.target.y-player.position.y)>1);
  advance(api.SANTRA_DATA.derby.chargeMs-1);
  dash();
  assert.equal(read().action,null);
  advance(2);
  assert.equal(read().run,false);
});

test('a stolen ball cancels a held shot without converting it into a slide',()=>{
  const {game,key,tap,up,read,draw}=keyboard();
  key('KeyD');tap('KeyC');
  game.defending=true;
  draw();
  up('KeyD');
  assert.equal(read().action,null);
});

test('defense uses S for held pressure and ignores W and swipe keys',()=>{
  const {game,key,tap,up,read,draw}=keyboard();
  game.defending=true;
  draw();
  for(const ignored of ['KeyW','KeyX','Space','KeyC','ShiftLeft']){
    tap(ignored);
    assert.equal(read().action,null,ignored);
  }
  key('KeyS');
  assert.equal(read().action,'press');
  assert.equal(read().action,'press');
  up('KeyS');
  assert.equal(read().action,null);
});

test('defense uses A once to slide, Q to switch and E for held sprint',()=>{
  const {game,key,tap,up,read}=keyboard();
  game.defending=true;
  key('KeyA');
  assert.equal(read().action,'slide');
  key('KeyA','keydown',true);
  assert.equal(read().action,null);
  up('KeyA');
  assert.equal(read().action,null);
  tap('KeyQ');
  assert.equal(read().action,'switch');
  assert.equal(read().action,null);
  key('ArrowRight');key('KeyE');
  assert.deepEqual([read().run,read().x],[true,1]);
  up('KeyE');
  assert.equal(read().run,false);
});

test('D requests one standing tackle while S continues to press',()=>{
  const {game,key,up,read}=keyboard();
  game.defending=true;
  key('KeyS');
  key('KeyD');
  assert.equal(read().action,'tackle');
  key('KeyD','keydown',true);
  assert.equal(read().action,'press');
  up('KeyD');up('KeyS');
  assert.equal(read().action,null);
});

for(const [code,defenseAction,attackAction,attackKind] of [
  ['KeyA','slide','pass','cross'], ['KeyS','press','pass'], ['KeyD','tackle','shot'],
]) test(code+' must be released before acting after either possession change',()=>{
  const {game,key,up,tap,read}=keyboard();
  key(code);
  game.defending=true;
  key(code,'keydown',true);
  assert.equal(read().action,null);
  up(code);
  assert.equal(read().action,null);
  key(code);
  assert.equal(read().action,defenseAction);
  game.defending=false;
  key(code,'keydown',true);
  assert.equal(read().action,null);
  up(code);
  assert.equal(read().action,null);
  tap(code);
  const attack=read();
  assert.deepEqual([attack.action,attack.kind],[attackAction,attackKind]);
});

test('restart keys respect the existing button restrictions',()=>{
  const {game,tap,read,draw}=keyboard();
  for(const [kind,allowed] of [['kickoff','S'],['corner','S'],['throwIn','S'],['goalKick','S'],['penalty','D'],['freeKick','SD']]){
    game.waiting=kind;
    game.simulation.ball.restart={kind,teamId:game.team.id};
    draw();
    for(const letter of 'WASDE') {
      tap('Key'+letter);
      assert.equal(!!read().action,allowed.includes(letter),kind+' '+letter);
    }
  }
  game.simulation.ball.restart.indirect=true;
  draw();tap('KeyD');
  assert.equal(read().action,null);
});

test('touch uses the shoot position for standing tackles and keeps slide separate',()=>{
  const {game,draw,pointer,element,read}=keyboard();
  assert.equal(element('slide').hidden,true);
  game.defending=true;
  draw();
  assert.equal(element('shoot').textContent,'Müdahale');
  assert.equal(element('slide').textContent,'Topa Kay');
  assert.equal(element('slide').hidden,false);
  for(const [id,action] of [['shoot','tackle'],['slide','slide']]) {
    pointer(id,'pointerdown');
    assert.equal(read().action,action);
    assert.equal(read().action,null);
    pointer(id,'pointerup');
    assert.equal(read().action,null);
  }
});

test('a touch cannot change between a shot and a standing tackle without a fresh press',()=>{
  const {game,draw,pointer,element,read}=keyboard();
  for(const defending of [true,false]) {
    pointer('shoot','pointerdown');
    game.defending=defending;
    draw();
    pointer('shoot','pointerup');
    assert.equal(read().action,null);
  }
  game.waiting='penalty';
  draw();
  assert.equal(element('slide').hidden,true);
  assert.equal(element('shoot').textContent,'Şut');
});

test('touch steering reaches the career camera mapping and yields to keyboard or release',()=>{
  const {element,pad,pointer,key,up,blur}=keyboard();
  element('stick').getBoundingClientRect=()=>({left:-30,top:-12,width:100,height:100});
  pointer('stick','pointerdown');
  assert.equal(pad.touchSteering,true);
  key('ArrowRight');
  assert.equal(pad.touchSteering,false);
  up('ArrowRight');
  pointer('stick','pointermove');
  assert.equal(pad.touchSteering,true);
  pointer('stick','pointercancel');
  assert.equal(pad.touchSteering,false);
  pointer('stick','pointerdown');
  blur();
  assert.equal(pad.touchSteering,false);
});

test('compact mobile defense has three buttons and its sprint tap sends just one foot tackle',()=>{
  const {game,draw,pointer,element,advance,read}=keyboard(true);
  game.defending=true;draw();
  assert.deepEqual(['through','shoot','pass','run','slide'].filter(id=>!element(id).hidden),['pass','run','slide']);
  assert.equal(element('run').textContent,'Depar ve Baskı');
  pointer('run','pointerdown');
  assert.deepEqual([read().action,read().run],[null,false]);
  advance(80);
  pointer('run','pointerup');
  const input=read();
  assert.equal(input.action,'tackle');
  assert.equal(input.footOnly,true);
  assert.equal(read().action,null);
});

test('compact hold tracks without steering and sprints with steering, and never tackles on release',()=>{
  const {game,pad,draw,pointer,advance,read}=keyboard(true);
  game.defending=true;draw();
  pointer('run','pointerdown');advance(300);
  assert.equal(read().action,'press');
  Object.assign(pad,{x:.8,y:0});
  const directed=read();
  assert.deepEqual([directed.action,directed.run,directed.x],[null,true,.8]);
  pointer('run','pointerup');
  assert.deepEqual([read().action,read().run],[null,false]);
});

test('compact defensive release is inert after cancel, a possession round trip, or a dead ball',()=>{
  const {game,draw,pointer,read}=keyboard(true);
  for (const interrupted of ['cancel','possession','restart']) {
    game.defending=true;game.waiting=null;game.simulation.ball.restart=null;draw();
    pointer('run','pointerdown');
    if(interrupted==='possession'){game.defending=false;draw();game.defending=true;draw();}
    if(interrupted==='restart'){game.waiting='throwIn';game.simulation.ball.restart={kind:'throwIn',teamId:game.team.id};draw();}
    pointer('run',interrupted==='cancel'?'pointercancel':'pointerup');
    assert.deepEqual([read().action,read().run],[null,false],interrupted);
  }
});

test('a tap on the change button changes the man, held it calls a team-mate until it is let go',()=>{
  const {game,draw,pointer,advance,read}=keyboard(true);
  game.defending=true;draw();
  pointer('pass','pointerdown');
  assert.equal(read().help,undefined);
  advance(120);pointer('pass','pointerup');
  assert.equal(read().action,'switch');
  pointer('pass','pointerdown');advance(260);
  assert.deepEqual([read().help,read().action],[true,null]);
  advance(900);
  assert.equal(read().help,true);
  pointer('pass','pointerup');
  assert.deepEqual([read().help,read().action],[undefined,null]);
});

test('the key calls the second man, too',()=>{
  const {game,draw,key,up,tap,advance,read}=keyboard(true);
  game.defending=true;draw();
  key('KeyQ');advance(260);
  assert.equal(read().help,true);
  up('KeyQ');
  assert.equal(read().action,null);
  tap('KeyQ');
  assert.equal(read().action,'switch');
});

test('with the ball won the thumb on the run button runs on, and a pass pressed a moment early is played',()=>{
  const {game,pad,draw,pointer,advance,read}=keyboard(true);
  game.defending=true;draw();
  Object.assign(pad,{x:1,y:0});
  pointer('run','pointerdown');advance(400);
  pointer('pass','pointerdown');advance(100);
  game.defending=false;draw();
  assert.deepEqual([read().run,read().action],[true,null]);
  advance(100);pointer('pass','pointerup');
  const pass=read();
  assert.deepEqual([pass.action,pass.run],['pass',true]);
  assert.ok(pass.power<.5,'the bar starts when the ball is his');
  pointer('run','pointerup');
  assert.deepEqual([read().run,read().action],[false,null]);
});

test('whoever has called a team-mate does not pass by letting go once the ball is won',()=>{
  const {game,draw,pointer,advance,read}=keyboard(true);
  game.defending=true;draw();
  pointer('pass','pointerdown');advance(600);
  game.defending=false;draw();
  advance(50);pointer('pass','pointerup');
  assert.equal(read().action,null);
});

test('compact display keeps desktop pressure, D intervention, slide, switch and sprint',()=>{
  const {game,draw,key,up,tap,read}=keyboard(true);
  game.defending=true;draw();
  for (const [code,action] of [['KeyS','press'],['KeyD','tackle'],['KeyA','slide']]) {
    key(code);const input=read();up(code);
    assert.equal(input.action,action);assert.equal(input.footOnly,undefined);
  }
  tap('KeyQ');assert.equal(read().action,'switch');
  key('KeyE');assert.equal(read().run,true);up('KeyE');
  assert.equal(read().run,false);
  game.defending=false;draw();
  tap('KeyD');assert.equal(read().action,'shot');
});

test('the separate close-marking button holds only in mobile live defense',()=>{
  const {game,draw,pointer,element,pad,read}=keyboard(true);
  assert.equal(element('mark').hidden,true);
  game.defending=true;draw();
  assert.equal(element('mark').hidden,false);
  assert.equal(element('mark').textContent,'Yakından Takip Et');
  Object.assign(pad,{x:.6,y:.8});
  pointer('mark','pointerdown');
  assert.deepEqual([read().action,read().run,read().y],['mark',false,.8]);
  pointer('mark','pointerup');
  assert.equal(read().action,null);
});

for(const end of ['pointercancel','lostpointercapture']) test('close marking clears after '+end,()=>{
  const {game,draw,pointer,read}=keyboard(true);
  game.defending=true;draw();
  pointer('mark','pointerdown');pointer('mark',end);
  assert.equal(read().action,null);
});

test('close marking does not survive a possession change or restart',()=>{
  const {game,draw,pointer,element,read}=keyboard(true);
  game.defending=true;draw();
  pointer('mark','pointerdown');
  game.defending=false;draw();
  game.defending=true;draw();
  assert.equal(read().action,null);
  pointer('mark','pointerdown');
  game.waiting='throwIn';
  game.simulation.ball.restart={kind:'throwIn',teamId:game.team.id};draw();
  assert.equal(element('mark').hidden,true);
  assert.notEqual(read().action,'mark');
});
