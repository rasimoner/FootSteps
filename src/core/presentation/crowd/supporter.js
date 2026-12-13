// Ring profiles share vertices along the body. Joint weights keep seated feet on the tread.
function profile(model, part, rings) {
  const sides = 8, base = model.position.length / 3;
  for (const [row, [y, width, depth, x, z, fabric]] of rings.entries()) {
    for (let i = 0; i < sides; i++) {
      const angle = Math.PI * 2 * i / sides;
      const front = Math.cos(angle), lateral = Math.sin(angle);
      model.position.push(x+width*lateral,y,z+depth*front);
      model.cut.push(part, fabric, .45+.52*Math.max(0,front*.87-lateral*.48));
      if (!row) continue;
      const a = base + (row-1)*sides+i, b = base+(row-1)*sides+(i+1)%sides;
      model.index.push(a,b,a+sides,b,b+sides,a+sides);
    }
  }
}

function head(model) {
  profile(model, 1, [
    [1.41,.08,.08,0,.02,1],[1.51,.057,.058,0,.03,1],[1.535,.077,.086,0,.043,7],[1.59,.094,.101,0,.04,7],
    [1.65,.108,.108,0,.035,1],[1.714,.105,.11,0,.033,1],[1.721,.115,.12,0,.03,2],
    [1.78,.095,.095,0,.02,2],[1.8,0,0,0,.02,2]
  ]);
  profile(model,1,[[1.59,.014,.012,0,.144,1],[1.61,.022,.024,0,.143,1],[1.66,0,0,0,.14,1]]);
  profile(model,1,[[1.564,.026,.005,0,.14,8],[1.576,.03,.005,0,.14,8]]);
  profile(model,1,[[1.692,.12,.146,0,.07,9],[1.716,.12,.125,0,.066,9],[1.73,0,0,0,.06,9]]);
  for (const x of [-.043,.043]) {
    profile(model,1,[[1.652,.012,.01,x,.14,8],[1.666,.017,.01,x,.14,8],[1.669,0,0,x,.14,8]]);
  }
}

function limbs(model, side) {
  const hip = .103*side, shoulder = .212*side;
  profile(model,0,[
    [.008,.079,.147,hip,.074,3],[.09,.072,.138,hip,.067,3],[.105,.058,.069,hip,.02,4],
    [.46,.078,.094,hip,.032,4],[.55,.083,.09,hip,.024,4],[.89,.106,.114,hip,-.023,4]
  ]);
  profile(model,side*2,[
    [.739,0,0,shoulder,.16,1],[.78,.047,.044,shoulder,.16,1],[.866,.045,.048,shoulder,.133,1],
    [1.104,.06,.058,shoulder,.006,1],[1.128,.074,.075,shoulder,0,5],
    [1.157,.08,.08,shoulder,0,0],[1.35,.089,.096,shoulder,0,0],[1.416,0,0,shoulder,0,0]
  ]);
}

function collar(model) {
  profile(model,1,[
    [1.36,.153,.136,0,.023,10],[1.41,.171,.15,0,.024,10],
    [1.434,.16,.147,0,.02,11],[1.478,.139,.116,0,.018,10],[1.49,.068,.08,0,.02,10]
  ]);
  for (const x of [-.095,.095]) {
    profile(model,1,[
      [1.02+x,.049,.017,x,.159,11],[1.055+x,.05,.018,x,.16,11],
      [1.07+x,.05,.018,x,.16,10],[1.16+x,.05,.018,x,.166,10],
      [1.17+x,.05,.018,x,.166,11],[1.20+x,.05,.018,x,.166,11],
      [1.22+x,.05,.018,x,.166,10],[1.43,.056,.023,x,.157,10]
    ]);
  }
}

function muffler(model) {
  for (let i = 0; i < 11; i++) {
    const x = (i-5)*.086;
    const base = model.position.length/3;
    for (const dx of [-.043,.043]) {
      for (const y of [-.062,.062]) {
        model.position.push(x+dx,y,0);
        model.cut.push(3,i%2 && Math.abs(i-5)>1 ? 5 : 6,1);
      }
    }
    model.index.push(base,base+2,base+1,base+2,base+3,base+1);
  }
}

export function supporter() {
  const model = { position:[], cut:[], index:[] };
  profile(model,1,[
    [.808,.195,.128,0,-.02,4],[.848,.204,.136,0,-.02,0],[.988,.177,.135,0,0,0],
    [1.275,.212,.145,0,.015,0],[1.39,.227,.112,0,.01,0],[1.445,.11,.108,0,.013,5],
    [1.46,.086,.095,0,.014,5]
  ]);
  head(model);
  collar(model);
  limbs(model,-1);
  limbs(model,1);
  muffler(model);
  return model;
}

export const articulated = `
  attribute vec3 cut, shirt, hair, skin, trousers;
  vec3 pigment(float fabric, vec3 p){
    if(fabric==1.)return skin;
    if(fabric==2.)return style>.86 ? primary[side] : hair;
    if(fabric==7.)return fract(seed*13.)>.67 ? hair : skin*.76;
    if(fabric==8.)return vec3(.033,.016,.022);
    if(fabric==9.)return primary[side];
    if(fabric==10.)return primary[side];
    if(fabric==11.)return secondary[side];
    if(fabric==3.)return vec3(.43,.45,.5);
    if(fabric==4.)return trousers;
    if(fabric==5.)return secondary[side];
    if(fabric==6.)return primary[side];
    if(seed<.23 && abs(p.x+.06)<.05)return secondary[side];
    if(seed>.62 && abs(p.y-1.25)<.061)return shirt*.84;
    if(style<.3 && abs(p.x)<.012)return trousers;
    return shirt;
  }
  vec3 arm(vec3 p,float signX,float raised,float seated){
    float reach=clamp((1.36-p.y)/.59,0.,1.);
    float angle=raised*(2.61+.29*style)+seated*.18;
    float bend=max(0.,reach-.43)*(1.-raised);
    float folded=smoothstep(.27,.52,fract(seed*17.));
    p.y=1.36-.59*reach*cos(angle)+(1.-reach)*.07*step(1.39,p.y);
    p.x+=signX*(sin(angle)*.46*reach+.02);
    p.x-=signX*bend*(.14+.25*folded);
    p.y+=bend*(.52*folded+.13*seated+.075*sin(beat));
    p.z+=.13*seated*reach+.09*sin(angle)*reach+bend*(.17+.09*folded);
    return p;
  }
  void main(){
    react();
    float scarf=step(.54,fract(style*13.)+flash*.60+cheer*.12)*singing;
    float seated=1.-standing;
    vec3 p=position;
    vec3 color=pigment(cut.y,p);
    float raised=singing*smoothstep(.56,.96,standing);
    float sideArm=step(0.,cut.x);
    if(cut.y==9. && style<=.86)p=vec3(0.,1.64,0.);
    if(cut.y>9. && fract(seed*19.)<.55)p=vec3(0.,1.33,0.);
    if(cut.y==2.){
      p.y+=(p.y-1.7)*.46*fract(seed*27.);
      if(style<.18 && p.z<.04)p.y-=.28;
    }
    if(abs(cut.x)==2.)p=arm(p,sign(cut.x),raised*max(scarf,max(sideArm,step(.35,style))),seated);
    if(cut.x==0.){
      p.z+=seated*mix(.239,-.1,smoothstep(.55,.89,p.y));
      p.y-=seated*max(0.,(p.y-.46)*.91);
    }else{
      p.y-=seated*.395;
      p.z+=seated*(.23*(p.y-.48)-.1);
    }
    if(cut.x==3.){
      p=vec3(p.x*scarf,1.88+p.y+.15*abs(p.x)+sway*p.x,.23);
      if(scarf<.5)p=vec3(0.,1.,0.);
    }
    float weight=smoothstep(.1,1.6,p.y);
    p.x=p.x*(.91+fract(seed*23.)*.18)+sway*weight;
    p.y=p.y*(.91+.13*fract(style*11.))+lift*weight;
    float yaw=identity.w+fract(style*17.)*.58-.29+.09*sin(beat)*weight;
    vec2 right=vec2(cos(yaw),-sin(yaw));
    vec2 offset=p.x*right+p.z*vec2(-right.y,right.x);
    tint=illuminate(color)*cut.z*(.43+.66*smoothstep(.1,1.45,p.y));
    gl_Position=project(anchor+vec3(offset.x,p.y,offset.y));
  }
`;
