import * as T from 'three';

// All three passes share the exact same match time, seat phases and direction of travel.
const chorus = `
  uniform float uTime, uExcite, uExciteAway, uGoalTime, uEnd, uHomePressure, uAwayPressure;
  uniform float uHomeSurge, uAwaySurge, uHomeShowTime;
  uniform vec3 primary[2], secondary[2];
  attribute vec3 anchor;
  attribute vec4 identity;
  varying vec3 tint;
  float clock, seed, style, energy, beat, cheer, surge, standing, singing, sway, flash, lift;
  int side;
  void react(){
    seed=identity.x;
    style=identity.y;
    side=int(identity.z);
    clock=side==0 && uHomeShowTime>=0. ? uHomeShowTime : uTime;
    float mood=side==0 ? uExcite : uExciteAway;
    float pressure=side==0 ? uHomePressure : uAwayPressure;
    surge=side==0 ? uHomeSurge : uAwaySurge;
    float age=clock-uGoalTime;
    float travel=0.014*abs(anchor.x-52.5*uEnd);
    // The compact visiting end reacts locally even when its goal was across the pitch.
    float delay=(side==1 ? min(travel,.34) : travel)+0.046*anchor.y+0.17*seed;
    float wave=age-delay;
    float celebrating=step(.85,mood);
    float timed=step(0.,uGoalTime);
    cheer=celebrating*mix(1.,smoothstep(0.,.32,wave)*(1.-smoothstep(3.1,4.,age)),timed);
    // Brief stand-by-stand lifts use the same raised arms and scarves as the star showcase.
    // Only the scoring stand reaches the full goal wave.
    float action=smoothstep(.36,.98,surge)*(1.-celebrating);
    float swell=.78+.22*sin(clock*7.4-.23*anchor.x-.47*anchor.y+style);
    cheer=max(cheer,.69*action*swell);
    float stress=max(max(pressure,mood),.82*surge)*(1.-celebrating);
    energy=max(stress,cheer);
    beat=clock*(2.3+seed*2.)+style*38.;
    float ripple=sin(beat);
    float chant=sin(10.*wave+style*2.);
    standing=smoothstep(.73,.88,style+.42*energy+.8*cheer+.035*ripple);
    singing=step(.86,fract(seed*7.)+.08*energy+.52*cheer+.08*ripple)*standing;
    sway=(.015+.026*energy)*ripple+.04*cheer*chant;
    flash=cheer*(1.-smoothstep(.04,.43,abs(wave-.40)));
    lift=cheer*(.5+.5*chant)*(.07+.12*seed)+.012*sin(beat*1.7)+.06*surge*standing*(.55+.45*ripple);
  }
  vec3 illuminate(vec3 cloth){
    float pool=.79+.18*cos(anchor.x*.21+anchor.z*.36)+.07*sin(anchor.y*.46);
    float shade=pool*(.68+.45*seed)*mix(1.,.58,smoothstep(2.,21.,anchor.y));
    return cloth*shade*(1.+.5*flash)+vec3(.012,.017,.025)*smoothstep(22.,85.,distance(anchor,cameraPosition));
  }
  vec4 project(vec3 p){
    return projectionMatrix * modelViewMatrix * vec4(p,1.);
  }
`;

const distant = `
  varying vec2 cell;
  attribute vec3 lighting;
  void main(){
    react();
    float scarf=step(.54,fract(style*13.)+flash*.60+cheer*.12)*singing;
    float pose=step(.5,standing)+step(.5,singing)+scarf;
    float width=mix(.55,.76,step(1.5,pose));
    float top=pose<.5 ? .52 : pose<1.5 ? .715 : .83;
    vec2 crop=vec2(.5+(uv.x-.5)*width,mix(.03,top,uv.y));
    cell=vec2((floor(seed*16.)+crop.x)/16.,1.-(identity.z*4.+pose+1.-crop.y)/8.);
    vec3 p=vec3(position.x*width,2.56*crop.y-.06,0.);
    p.x*=.93+.17*style;
    p.x+=sway*uv.y;
    p.y*=.91+.15*fract(style*11.);
    p.y+=lift;
    vec2 facing=normalize(mix(lighting.xy,normalize(cameraPosition.xz-anchor.xz),.68));
    vec3 point=anchor+vec3(p.x*facing.y,p.y,-p.x*facing.x);
    tint=vec3(lighting.z*(1.+.22*flash));
    // A travelling crest of light follows the raised scarves, leaving the other end subdued.
    tint*=1.+.34*scarf*flash;
    gl_Position=project(point);
  }
`;

const flag = `
  uniform vec2 patterns;
  varying vec2 cloth;
  varying vec3 alternate;
  varying float pattern;
  void main(){
    react();
    float motion=clock*(2.+3.*style)+seed*35.;
    float curl=sin(uv.x*6.+motion*2.+uv.y)*uv.x;
    float swing=sin(motion)*(.10+.28*energy+.13*cheer);
    float height=1.93+style*.65+lift+.44*energy;
    vec3 p=position;
    p.x*=.7+.55*seed;
    p.y=p.y*height+uv.x*(.085*curl+.17*sin(motion))+.04*curl;
    p.x+=swing*(p.y-.8);
    p.z=.13+curl*.23;
    float a=identity.w+.48*sin(motion*.8);
    vec2 right=vec2(cos(a),-sin(a));
    vec2 offset=p.x*right+p.z*vec2(-right.y,right.x);
    cloth=uv;
    pattern=fract(seed*13.)<.5 ? patterns[side] : 3.+floor(style*2.);
    tint=illuminate(primary[side])*(1.+.34*curl);
    alternate=illuminate(secondary[side])*(1.+.34*curl);
    gl_Position=project(anchor+vec3(offset.x,p.y,offset.y));
  }
`;

function fragment(inputs, paint, encoded = false) {
  return `varying vec3 tint;
    ${inputs}
    void main(){
      ${paint}
      ${encoded ? '' : '#include <colorspace_fragment>'}
    }`;
}

const flagPaint = `
  float u=cloth.x, v=cloth.y;
  float cut=pattern<.5 ? u : pattern<1.5 ? v : pattern<2.5 ? (u+v)*.5 :
    pattern<3.5 ? abs(v-.5)*3. : fract(3.*u);
  vec3 color=mix(tint,alternate,step(.5,cut));
  if(v<0.)color=vec3(.32,.33,.36);
  gl_FragColor=vec4(color,1.);
`;

function shader(uniforms, vertex, pixel) {
  const material = new T.ShaderMaterial({ uniforms, vertexShader: chorus+vertex, fragmentShader: pixel });
  material.userData.outlineParameters = { visible:false };
  return material;
}

export function choreography(detail) {
  const uniforms = { uTime:{value:0}, uExcite:{value:.2}, uExciteAway:{value:.2},
    uEnd:{value:0}, uGoalTime:{value:-1}, uHomePressure:{value:0}, uAwayPressure:{value:0},
    uHomeSurge:{value:0}, uAwaySurge:{value:0}, uHomeShowTime:{value:-1}, primary:{value:[]}, secondary:{value:[]}, patterns:{value:new T.Vector2()}, wardrobe:{value:null} };
  const crowdMat = shader(uniforms,distant,fragment('uniform sampler2D wardrobe; varying vec2 cell;',`
    vec4 color=texture2D(wardrobe,cell);
    if(color.a<.31)discard;
    gl_FragColor=vec4(color.rgb*tint/max(.68,color.a),1.);`,true));
  const flagMat = shader(uniforms,flag,fragment('varying vec2 cloth; varying vec3 alternate; varying float pattern;',flagPaint));
  flagMat.side = T.DoubleSide;
  const near = shader(uniforms,detail,fragment('','gl_FragColor=vec4(tint,1.);'));
  return { crowdMat, flagMat, near, uniforms };
}
