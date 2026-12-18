const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame, sourceDefining } = require('./support/game.cjs');

const page = 'derbi.html';
const first = ['bindDerbyControls','renderActionButtons'].map(name=>sourceDefining(name,{page}).file);
const { api, ctx } = loadGame({page,first,quiet:true});

function keyboard() {
  const game = api.controlDerby(api.createSantraPilot().simulation);
  const nodes = {}, listeners = {}, pointers = {};
  const element = id => nodes[id] ??= { style:{}, firstChild:{style:{}}, lastChild:{},
    classList:{add(){},remove(){}}, addEventListener(type,listener){pointers[id+':'+type]=listener;}, setPointerCapture(){} };
  let now = 0;
  ctx.performance = {now:()=>now};
  ctx.addEventListener = (type,listener)=>{listeners[type]=listener;};
  const controls = api.bindDerbyControls({element,state:()=>game,enabled:()=>game.manual,signal(){}});
  const draw = ()=>{api.renderActionButtons(game,element);controls.draw();};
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
  KeyE:['sombrero','dash','stepover','roulette'],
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

test('a cross targets the opposing box, unlike a lob to the selected teammate',()=>{
  for(const cross of [false,true]) {
    const {game,key,tap,up,read}=keyboard();
    if(cross)tap('KeyA');
    else {key('KeyS');tap('KeyX');up('KeyS');}
    api.stepDerby(game,read());
    const {ball,events}=game.simulation;
    assert.ok(events[ball.flight.eventIndex].lofted);
    assert.equal(!!ball.flight.cross,cross);
    if(cross)assert.equal(ball.flight.target.x,game.team.direction*api.RESTART_DATA.delivery.runnerPositions[0].x);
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
