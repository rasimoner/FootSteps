const { loadGame, sourceDefining } = require('./game.cjs');

const page = 'derbi.html';
const first = ['bindDerbyControls','renderActionButtons'].map(name=>sourceDefining(name,{page}).file);
const { api, ctx } = loadGame({page,first,quiet:true});

const withAttributes = (node, attributes = {}) => Object.assign(node,{ setAttribute(name,value){attributes[name]=value;}, getAttribute:name=>attributes[name] });

// The buttons and the keys of a pad without a page, and a clock that only goes on when it is told to.
function keyboard(compactDefense = false) {
  const game = api.controlDerby(api.createSantraPilot().simulation);
  const nodes = {}, listeners = {}, pointers = {};
  const element = id => nodes[id] ??= withAttributes({ style:{}, dataset:{}, firstChild:{style:{}}, lastChild:{},
    classList:{add(){},remove(){}}, addEventListener(type,listener){pointers[id+':'+type]=listener;}, setPointerCapture(){}, contains(node){return node===this;}, hasPointerCapture:()=>false });
  let now = 0;
  ctx.performance = {now:()=>now};
  ctx.addEventListener = ctx.document.addEventListener = (type,listener)=>{listeners[type]=listener;};
  const controls = api.bindDerbyControls({element,compactDefense,state:()=>game,enabled:()=>game.manual,signal(){}});
  const draw = ()=>{api.renderActionButtons(game,element,compactDefense);controls.draw();};
  function key(code,type='keydown',repeat=false) {
    let blocked=false;
    listeners[type]?.({type,code,repeat,preventDefault(){blocked=true;}});
    return blocked;
  }
  const up = code=>key(code,'keyup');
  const tap = code=>{key(code);up(code);};
  function pointer(id,type) {
    const event = {type,target:element(id),pointerId:1,clientX:0,clientY:0,preventDefault(){}};
    for (const listener of [listeners[type],pointers[id+':'+type]]) listener?.(event);
  }
  draw();
  return {...controls,game,draw,key,up,tap,pointer,element,advance:ms=>{now+=ms;},blur:()=>listeners.blur()};
}

module.exports = { api, keyboard };
