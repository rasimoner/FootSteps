const test=require('node:test');
const assert=require('node:assert/strict');
const { loadScene: get }=require('./support/simulation-scene.cjs');

const shot={type:'shot',time:1,teamId:'user',fromId:7};
const out={type:'ballOut',time:1.4,fromId:7,toPos:{x:52.5,y:4.4}};
const goal={type:'goal',time:1.6,fromId:7,teamId:'user'};
const post={type:'post',time:1.34,fromId:7,kind:'post'};
const save={type:'save',time:1.31,fromId:'o0',onTarget:true,lastMoment:true};
const players=[{id:7,teamId:'user'},{id:'o0',teamId:'opponent'}];
const frame=(contacts,physicsTime=1.7)=>({contacts,players,physicsTime});

test('goal follows the scoring stands under both venue assignments, without predicting future events',async()=>{
 const {stadiumSoundCues}=await get();
 assert.deepEqual(stadiumSoundCues(frame([goal],1.5),{from:1,userHome:true}),[]);
 for(const [userHome,side] of [[true,'home'],[false,'away']]){
  assert.deepEqual(stadiumSoundCues(frame([goal]),{from:1,userHome}),[{sound:'goal',side,time:1.6}]);
  assert.deepEqual(stadiumSoundCues(frame([goal]),{from:1.6,userHome}),[]);
 }
});

test('only a near shot at the goal line draws an aut gasp, and a post already heard is not repeated as an aut',async()=>{
 const {stadiumSoundCues}=await get();
 const config={from:1,userHome:true};
 assert.deepEqual(stadiumSoundCues(frame([shot,out]),config),[{sound:'miss',side:'home',time:1.4}]);
 assert.deepEqual(stadiumSoundCues(frame([out]),config),[]);
 assert.deepEqual(stadiumSoundCues(frame([shot,{...out,toPos:{x:15,y:34}}]),config),[]);
 assert.deepEqual(stadiumSoundCues(frame([shot,{...out,toPos:{x:52.5,y:15}}]),config),[]);
 assert.deepEqual(stadiumSoundCues(frame([shot,post,out]),config),[{sound:'post',side:'home',time:1.34}]);
});

test('keeper and shot hits use separate spots, with routine catches and next-frame repeats silent',async()=>{
 const {stadiumSoundCues}=await get();
 assert.deepEqual(stadiumSoundCues(frame([shot,save]),{from:.9,userHome:true}),[{sound:'shot',side:'home',time:1},{sound:'save',side:'away',time:1.31}]);
 assert.deepEqual(stadiumSoundCues(frame([shot,{...save,onTarget:false}]),{from:1,userHome:true}),[]);
});

test('score adjusts the two crowd levels independently but never authors an extra goal',async()=>{
 const {stadiumCrowdMix}=await get();
 const ongoing={home:.26,away:.26,time:-1,homeSurge:0,awaySurge:0};
 const level=stadiumCrowdMix(ongoing,[0,3]);
 assert.ok(level.home<.26&&level.away>.26);
 assert.deepEqual(stadiumCrowdMix({...ongoing,home:1,time:8},[1,3]),{...ongoing,home:1,time:8});
});

test('when the home team concedes, only the visiting stands lift even if home had just attacked', async () => {
 const { animateCareerCrowd, stadiumSoundCues } = await get();
 const uniforms = Object.fromEntries(['uTime','uExcite','uExciteAway','uGoalTime','uEnd','uHomeSurge','uAwaySurge'].map(key=>[key,{value:0}]));
 const stadium = { crowdMat:{uniforms}, flagMat:{uniforms} };
 const goalAgainst = {...goal,teamId:'opponent',fromId:'o0',toPos:{x:-52.6}};
 const moment = {...frame([shot,post,goalAgainst]),ball:{ownerId:7,position:{x:49,z:0}},phase:'goal'};
 animateCareerCrowd(stadium,moment,{userHome:true,score:[0,1]});
 assert.ok(uniforms.uExcite.value < .08);
 assert.equal(uniforms.uHomeSurge.value,0);
 assert.ok(uniforms.uExciteAway.value > .85);
 assert.deepEqual(stadiumSoundCues(moment,{from:1.5,userHome:true}),[{sound:'goal',side:'away',time:1.6}]);
});

test('ambient accents alternate in neutral play and switch character when a stand builds pressure', async () => {
 const { crowdAccent }=await get();
 const response={home:.26,away:.26,time:-1,homeSurge:0,awaySurge:0};
 const playing={phase:'playing',ball:{},physicsTime:8};
 assert.equal(crowdAccent({...playing,physicsTime:5},response,{since:0,sequence:0}),null);
 assert.deepEqual(crowdAccent(playing,response,{since:0,sequence:0}),{sound:'standMurmur',side:'home'});
 assert.deepEqual(crowdAccent({...playing,physicsTime:22},response,{since:8,sequence:1}),{sound:'standRhythm',side:'home'});
 assert.deepEqual(crowdAccent(playing,{...response,home:.07,away:.56},{since:0,sequence:0}),{sound:'standPressure',side:'away'});
 assert.equal(crowdAccent(playing,response,{since:6,sequence:1}),null);
});

test('ambient accents never add cheering to a goal, dead ball or quiet stand', async () => {
 const { crowdAccent }=await get();
 const ready={since:0,sequence:1}, playing={phase:'playing',ball:{},physicsTime:24};
 const response={home:.07,away:.07,time:-1,homeSurge:0,awaySurge:0};
 assert.equal(crowdAccent(playing,response,ready),null);
 assert.equal(crowdAccent(playing,{...response,away:.95,time:22},ready),null);
 assert.equal(crowdAccent({...playing,ball:{restart:{kind:'throwIn'}}},{...response,away:.5},ready),null);
 assert.deepEqual(crowdAccent(playing,{...response,away:.26},ready),{sound:'standRhythm',side:'away'});
});

test('the persistent background follows the stadium scoreboard in both directions', async () => {
 const { stadiumBedChoice }=await get();
 const scores=[[0,0],[1,0],[1,1],[1,2],[2,2],[3,2]];
 assert.deepEqual(scores.map(stadiumBedChoice),['bed','bedPressure','bed','bedDistant','bed','bedPressure']);
});

test('a home lead keeps local fans more animated between goals without making the visitors celebrate', async () => {
 const { stadiumCrowdMix }=await get();
 const neutral={home:.2,away:.2,time:-1,homeSurge:0,awaySurge:0};
 const leading=stadiumCrowdMix(neutral,[1,0]);
 assert.ok(leading.home > .5 && leading.home < .85);
 assert.ok(leading.homeSurge > .5);
 assert.equal(leading.awaySurge,0);
 assert.equal(stadiumCrowdMix(neutral,[1,1]).homeSurge,0);
 assert.ok(stadiumCrowdMix(neutral,[1,2]).home<neutral.home);
 const awayGoal={...neutral,time:23,home:.04,away:1};
 assert.deepEqual(stadiumCrowdMix(awayGoal,[2,1]),awayGoal);
});

test('leading home ultras use the star-show pose and clock with no layered action wave', async () => {
 const { animateCareerCrowd }=await get();
 const names=['uTime','uExcite','uExciteAway','uGoalTime','uEnd','uHomeSurge','uAwaySurge','uHomeShowTime'];
 const group=()=>({uniforms:Object.fromEntries(names.map(name=>[name,{value:0}]))});
 const stadium={crowdMat:group(),flagMat:group()};
 const moment={...frame([shot,post]),ball:{},phase:'playing'};
 const audio=animateCareerCrowd(stadium,moment,{userHome:true,score:[2,0],showClock:87.5});
 for(const {uniforms} of [stadium.crowdMat,stadium.flagMat]){
  assert.equal(uniforms.uExcite.value,1);
  assert.equal(uniforms.uHomeSurge.value,0);
  assert.equal(uniforms.uHomeShowTime.value,87.5);
  assert.equal(uniforms.uGoalTime.value,-1);
  assert.ok(uniforms.uExciteAway.value<.3);
 }
 assert.ok(audio.home<.85,'the approved audio level is not changed by the visual pose');
 const awayGoal={...goal,teamId:'opponent',fromId:'o0'};
 animateCareerCrowd(stadium,{...moment,contacts:[awayGoal],phase:'goal'},{userHome:true,score:[2,1],showClock:88});
 for(const {uniforms} of [stadium.crowdMat,stadium.flagMat]){
  assert.equal(uniforms.uHomeShowTime.value,-1);
  assert.ok(uniforms.uExcite.value<.08);
  assert.equal(uniforms.uHomeSurge.value,0);
  assert.equal(uniforms.uExciteAway.value,1);
 }
});
