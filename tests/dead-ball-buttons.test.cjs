const { test } = require('node:test');
const assert = require('node:assert/strict');
const { api, keyboard } = require('./support/keyboard.cjs');

const deadBall = (scene,restart,session={})=>{ Object.assign(scene.game,{separateTackles:true,waiting:null,...session}); scene.game.simulation.ball.restart={teamId:scene.game.team.id,stage:'positioning',...restart}; scene.draw(); };

test('the ball is thrown in as the button goes down, not when it comes up again',()=>{
  const scene=keyboard(true), {pointer,read,advance,element}=scene;
  deadBall(scene,{kind:'throwIn',stage:'held'},{waiting:'throwIn'});
  assert.equal(element('pass').textContent,'At');
  pointer('pass','pointerdown');
  assert.equal(read().action,'pass');
  advance(300);
  pointer('pass','pointerup');
  assert.equal(read().action,null);
});

test('the buttons of his own dead ball are there before his man is, and a press counts',()=>{
  const scene=keyboard(true), {pointer,read,element}=scene;
  deadBall(scene,{kind:'freeKick'});
  assert.deepEqual(['through','shoot','pass','run','slide'].filter(id=>!element(id).hidden),['shoot','pass']);
  pointer('pass','pointerdown');pointer('pass','pointerup');
  assert.equal(read().action,'pass');
  deadBall(scene,{kind:'freeKick',teamId:'somebody else'});
  assert.equal(element('run').hidden,false,'theirs is none of his');
});

test('the hint tells him what he can do at a dead ball, and that he has been heard',()=>{
  const scene=keyboard(true), told=()=>[scene.element('hint').firstChild.textContent,scene.element('hint').lastChild.textContent];
  deadBall(scene,{kind:'throwIn',stage:'held'},{waiting:'throwIn'});
  assert.deepEqual(told(),['Taç','Yönle adamını seç · AT']);
  deadBall(scene,{kind:'goalKick'},{waiting:'goalKick',othersMove:true});
  assert.deepEqual(told(),['Aut','Hemen oyna ya da takımını bekle']);
  deadBall(scene,{kind:'goalKick'},{waiting:'goalKick',othersMove:false});
  assert.deepEqual(told(),['Aut','Yön ver · PAS basılı tut ve bırak']);
  deadBall(scene,{kind:'corner',input:{action:'pass'}});
  assert.deepEqual(told(),['Korner','Hazır olur olmaz oynanacak']);
  assert.equal(api.hasHint(scene.game),true);
  deadBall(scene,{kind:'corner',stage:'runup',input:{action:'pass'}});
  assert.equal(api.hasHint(scene.game),false);
});
