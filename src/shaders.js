// All the light in the world. Every solid thing uses `surface`; the branch for each look is in SHADE.
// Looks: 0 storybook, 1 realistic, 2 cartoon, 3 clay, 4 papercraft, 5 pixel, 6 engraving.
import { Data3DTexture, DataUtils, HalfFloatType, LinearFilter, RedFormat, RepeatWrapping } from 'three';
import { random } from './world.js';

const NOISE = /* glsl */`
float hash(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
uniform highp sampler3D uNoise; // random values on a repeating 64-cell lattice, blended by the hardware
float vnoise(vec3 p){ vec3 i=floor(p),f=p-i; return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)/64.,0.).r; }
float fbm(vec3 p){ return vnoise(p)*.5+vnoise(p*2.03+7.1)*.27+vnoise(p*4.1+3.7)*.15+vnoise(p*8.3+1.3)*.08; }
`;

const LIGHT = /* glsl */`
uniform vec3 uSun,uSunColor,uDayAmb,uNightAmb,uDusk,uLampColor; uniform vec4 uLamps[4];
uniform float uPower,uStrength,uTime;
layout(location=1) out highp vec4 gInfo;
float dayAt(vec3 up){ return smoothstep(-.12,.16,dot(up,uSun)); }
vec3 sunAt(vec3 up){ return mix(uDusk,uSunColor,smoothstep(.02,.42,dot(up,uSun)))*uPower*dayAt(up); }
vec3 skyAt(vec3 up){ float e=dot(up,uSun); vec3 a=mix(uNightAmb,uDayAmb,smoothstep(-.32,.3,e)); return a+uDusk*.16*smoothstep(.38,.0,abs(e)); }
vec3 lampsAt(vec3 p,vec3 N){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec3 L=uLamps[i].xyz-p; float d=length(L); s+=uLampColor*uLamps[i].w*(.35+.65*max(0.,dot(N,L/max(d,.001))))/(1.+d*d*1.4)*smoothstep(7.,2.,d); } return s; }
`;

// Engraved lines that keep the same width on screen however close you get.
const HATCH = /* glsl */`
float lines(float c,float tone){ float fw=max(fwidth(c),1e-5),l=log2(fw*6.5*INKPX),b=fract(l); float s0=exp2(floor(l)),s1=s0*2.;
  float w=clamp(1.-tone,0.,1.); float a=abs(fract(c/s0)-.5)*2.,d=abs(fract(c/s1)-.5)*2.;
  float A=smoothstep(w-.0,w+max(.18,fw/s0*2.),a),B=smoothstep(w-.0,w+max(.18,fw/s1*2.),d); return mix(mix(A,B,b),1.,smoothstep(.80,1.,tone)); }
vec3 engrave(vec3 local,float tone){ tone=pow(clamp(tone,0.,1.),.85); float k=1.;
  k*=lines(local.y*1.+local.x*.15,smoothstep(.05,.92,tone)); k*=lines(local.x*.8-local.z*.7+local.y*.3,smoothstep(-.25,.36,tone)); k*=lines(local.x*.7+local.z*.8,smoothstep(-.4,.15,tone));
  return mix(vec3(.022,.017,.014),vec3(.86,.77,.60),k); }
`;

export const surface = {
  vertex: /* glsl */`
#include <common>
#include <shadowmap_pars_vertex>
attribute float aPal; attribute vec3 aFx;
#ifdef USE_INSTANCING
attribute float aTint;
#endif
#ifdef TERRAIN
attribute vec4 aGround; attribute float aDamp; varying vec4 vGround; varying float vDamp;
#endif
uniform float uTime,uWind; uniform vec3 uPlayer; uniform vec4 uShake;
varying vec3 vWorld,vN,vLocal,vFx; varying vec2 vUv2; varying float vTint; flat varying float vPal;
void main(){
  mat4 m=modelMatrix; vTint=.5;
  #ifdef USE_INSTANCING
  m=modelMatrix*instanceMatrix; vTint=aTint;
  #endif
  vec4 worldPosition=m*vec4(position,1.); vec3 N=normalize(mat3(m)*normal),up=normalize(worldPosition.xyz);
  if(aFx.x>0.){
    vec3 t=normalize(cross(up,vec3(.31,.9,.2))); float ph=dot(up,vec3(9.,7.,8.));
    worldPosition.xyz+=t*aFx.x*uWind*(.55+.45*sin(uTime*.6+ph*.4))*(sin(uTime*1.7+ph)+.35*sin(uTime*4.1+dot(position,vec3(3.))+ph))*.32;
    float near=smoothstep(1.2,.3,distance(up*length(uShake.xyz),uShake.xyz));
    worldPosition.xyz+=t*near*uShake.w*sin(uTime*36.)*aFx.x*.9;
    #ifdef BEND
    vec3 away=worldPosition.xyz-uPlayer; away-=up*dot(away,up); float b=smoothstep(.62,.08,length(away))*step(distance(worldPosition.xyz,uPlayer),1.1);
    worldPosition.xyz+=(away/max(length(away),.01)*.3-up*.42)*b*aFx.x*1.1;
    #endif
  }
  vWorld=worldPosition.xyz; vN=N; vFx=aFx; vPal=aPal; vUv2=uv; vLocal=position;
  #ifdef TERRAIN
  vGround=aGround; vDamp=aDamp; vLocal=worldPosition.xyz;
  #endif
  vec3 transformedNormal=normalize((viewMatrix*vec4(N,0.)).xyz); vec4 mvPosition=viewMatrix*worldPosition;
  #include <shadowmap_vertex>
  gl_Position=projectionMatrix*mvPosition;
  #ifdef HEAVEN // beyond every hill, but still sorted among themselves
  gl_Position.z=gl_Position.w*(1.-1.9e-4*(1.-clamp(-mvPosition.z/110.,0.,1.)));
  #endif
}`,
  fragment: /* glsl */`
#include <common>
#include <packing>
uniform bool receiveShadow;
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
uniform vec3 uPal[32],uPlayer; uniform sampler2D uLeaf,uSand,uGravel; uniform float uEdge;
#ifdef HEAVEN
uniform vec3 uTop,uLow,uCam; uniform float uRadius,uOvercast;
#endif
varying vec3 vWorld,vN,vLocal,vFx; varying vec2 vUv2; varying float vTint; flat varying float vPal;
#ifdef TERRAIN
varying vec4 vGround; varying float vDamp;
#endif
${NOISE}${LIGHT}${HATCH}
float fbmAt(vec3 p){ float w=length(fwidth(p)),v=0.; v+=vnoise(p)*.5; v+=mix(vnoise(p*2.03+7.1),.5,smoothstep(.12,.35,w))*.27; v+=mix(vnoise(p*4.1+3.7),.5,smoothstep(.06,.18,w))*.15; v+=mix(vnoise(p*8.3+1.3),.5,smoothstep(.03,.09,w))*.08; return v; }
vec3 bump(vec3 N,float h,float k){ vec3 a=dFdx(vWorld),b=dFdy(vWorld); float x=dFdx(h),y=dFdy(h); vec3 r1=cross(b,N),r2=cross(N,a); float d=dot(a,r1); vec3 g=sign(d)*(x*r1+y*r2); return normalize(abs(d)*N-g*k); }
vec3 tri(sampler2D t,vec3 p,vec3 n){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; return texture2D(t,p.yz).rgb*w.x+texture2D(t,p.zx).rgb*w.y+texture2D(t,p.xy).rgb*w.z; }
float ggx(vec3 N,vec3 V,vec3 L,float r){ vec3 H=normalize(V+L); float a=r*r,a2=a*a,nh=max(dot(N,H),0.),nv=max(dot(N,V),.05),nl=max(dot(N,L),0.),d=nh*nh*(a2-1.)+1.,k=a*.5; return a2/(3.14159*d*d)*nl/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k)); }
void main(){
  vec3 up=normalize(vWorld),V=normalize(cameraPosition-vWorld),N=normalize(vN); bool leafy=vFx.z>1.5; float alpha=1.;
  #ifdef HEAVEN
  up=uSun; // always in sunlight, whatever the hour below
  #endif
  #ifdef LEAF
  if(leafy){ alpha=texture2D(uLeaf,vUv2).a; float fw=max(fwidth(alpha),.0001); alpha=clamp((alpha-.45)/fw+.5,0.,1.); if(alpha<.1) discard; }
  #endif
  #ifdef FADE // let the traveler be seen through whatever is in the way
  { vec3 a=uPlayer+normalize(uPlayer)*.5,ab=cameraPosition-a; float len=length(ab),k=dot(vWorld-a,ab)/(len*len); float d=distance(vWorld,a+ab*k); float hide=smoothstep(.95,.35,d)*smoothstep(.06,.16,k)*step(k,1.)*(1.-smoothstep(16.,24.,len))*.92; hide=max(hide,smoothstep(1.9,.8,distance(vWorld,cameraPosition))*1.01); // outlined looks get a clean hole: ink would go round every dot of a soft one
    if(LOOK==2||LOOK>3){ if(hide>.45) discard; } else if(hide>.02&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<hide) discard; }
  #endif
  #ifdef FLAT
  N=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
  #else
  #ifndef BEND
  if(!gl_FrontFacing&&!leafy) N=-N;
  #endif
  #endif
  vec3 base=uPal[int(vPal+.5)]; float gloss=leafy?0.:vFx.z,sheen=0.;
  float slot=vPal; vec3 P=vLocal;
  #ifdef TERRAIN
  float w0=vnoise(vWorld*2.7)-.5,w1=vnoise(vWorld*7.)-.5,e=uEdge;
  #define SEL(v) smoothstep(.5-e,.5+e,(v)+(w0*.5+w1*.25)*.5)
  float dry=smoothstep(.1-e,.1+e,-vDamp+w0*.35),deep=smoothstep(.12-e,.12+e,vDamp+w0*.35);
  float sSand=SEL(vGround.x),sPath=SEL(vGround.w),sRock=SEL(vGround.y),sSnow=SEL(vGround.z);
  base=mix(mix(uPal[0],uPal[1],dry),uPal[2],deep*.85);
  #if LOOK==1
  vec3 gN=vec3(0.); vec3 gravel=tri(uGravel,vWorld*.34,N),sandT=tri(uSand,vWorld*.3,N); float f=fbmAt(vWorld*5.),f2=fbmAt(vWorld*16.);
  base=mix(base*(.6+.95*f),uPal[4]*.55*(.5+gravel*1.1),smoothstep(.52,.68,fbmAt(vWorld*1.9+4.))*.55);
  base=mix(base,uPal[3]*(.36+dot(sandT,vec3(.3))),sSand); base=mix(base,uPal[4]*(.16+dot(gravel,vec3(.62))),sPath);
  float crack=abs(vnoise(vWorld*vec3(2.2,3.1,2.2))-.5)*2.; vec3 rk=uPal[5]*(.5+.8*f+dot(gravel,vec3(.25)))*(.55+.45*smoothstep(.0,.16,crack));
  base=mix(base,rk,sRock); base=mix(base,uPal[6]*(.93+.07*f2),sSnow);
  float hh=mix(f*.05+f2*.02,dot(gravel,vec3(.007)),max(sPath,sSand*.6)); hh=mix(hh,f*.16+f2*.05+smoothstep(.0,.16,crack)*.05,sRock); hh=mix(hh,f*.02,sSnow);
  N=bump(N,hh,1.); sheen=sSnow*.35;
  #else
  base=mix(base,uPal[3],sSand); base=mix(base,uPal[4],sPath); base=mix(base,uPal[5],sRock); base=mix(base,uPal[6],sSnow);
  #endif
  slot=sSnow>.5?6.:sRock>.5?5.:sPath>.5?4.:sSand>.5?3.:deep>.5?2.:dry>.5?1.:0.;
  #else
  float vary=(vTint-.5);
  if(leafy||slot<2.5||(slot>6.5&&slot<9.5)) base=mix(base,uPal[slot<2.5?1:8],clamp(vary+.12,0.,.6))*(1.+vary*.22);
  #ifdef BEND
  if(slot>16.5&&slot<19.5) base=uPal[17+int(mod(floor(vTint*2.99),3.))];
  #endif
  #if LOOK==1
  if(slot>9.5&&slot<16.5||slot==5.){ float f=fbmAt(P*7.),f2=fbmAt(P*vec3(26.,7.,26.)); base*=.5+.55*f+.45*f2; N=bump(N,f*.05+f2*.03,.8); }
  #endif
  #endif
  float sh=getShadowMask(),nl=dot(N,uSun),e2=dot(up,uSun),day=dayAt(up),glow=vFx.y*mix(1.,.16,day);
  vec3 sun=sunAt(up),amb=skyAt(up)*(slot==27.?1.55:slot>19.5&&slot<22.5?1.3:1.),lamp=lampsAt(vWorld,N),col; float hemi=.62+.38*dot(N,up),facing=max(dot(N,V),0.);

  #if LOOK==0 // gouache: soft wrapped light, cool violet shade, uneven pigment
    float d=smoothstep(-.25,.85,nl)*mix(.25,1.,sh); float pig=fbmAt(vWorld*1.6+vTint*9.)-.5,dab=vnoise(vWorld*6.+vTint*20.)-.5;
    base*=1.+(pig*.38+dab*.2)*uStrength; vec3 shade=mix(vec3(1.),vec3(.80,.80,1.06),(1.-d)*day);
    col=base*shade*(amb*1.02*hemi+sun*d+lamp); col+=base*sun*pow(1.-facing,3.)*.18*day;
  #elif LOOK==1
    float r=leafy?.62:mix(.88,.22,gloss); if(sheen>0.) r=.5; float d=max(nl,0.)*sh; vec3 back=vec3(0.);
    float thin=leafy||slot<1.5&&vFx.x>0.?1.:0.; back=base*vec3(1.15,1.25,.5)*(max(-nl,0.)*.45+pow(max(dot(V,-uSun),0.),5.)*1.3)*mix(.25,1.,sh)*thin;
    vec3 F=mix(vec3(.04),base,slot>23.5&&slot<24.5?.8:0.); F+=(1.-F)*pow(1.-facing,5.)*(1.-r);
    float occl=thin>0.?mix(.45,1.,smoothstep(.0,.9,vFx.x*1.5)):1.;
    col=base*(amb*1.9*hemi*occl+sun*d*occl*1.15+lamp*1.4)+back*sun*.8+sun*sh*ggx(N,V,uSun,r)*F*2.+amb*F*(1.-r)*1.4;
  #elif LOOK==2 // two flat tones and a hot spot
    float d=smoothstep(.0,.035,nl*sh-.04)*day,h=smoothstep(.6,.63,nl*sh)*.12;
    vec3 shade=mix(uDayAmb,uNightAmb,1.-smoothstep(-.32,.3,e2)); col=base*(shade*1.02+sun*(d+h)+floor(lamp*4.+.4)/4.);
    col+=smoothstep(.93,.95,dot(N,normalize(V+uSun)))*gloss*sh*day*.8; col+=base*smoothstep(.68,.72,1.-facing)*smoothstep(.1,.4,dot(N,up)+nl)*.22*uStrength*max(day,.35);
  #elif LOOK==3 // thumbprints, soft bulky light, warm bleed at the edge of shadow
    vec3 q=P*(9.)+vTint*7.; float dent=fbmAt(P*3.3+vTint*5.),swirl=sin((length(fract(q*.23+dent*.2)-.5)*2.+dent*1.2)*34.)*.5+.5; float press=smoothstep(.6,.78,vnoise(P*2.1+vTint*7.))*smoothstep(26.,7.,length(cameraPosition-vWorld));
    N=bump(N,(dent*.10+swirl*press*.0032)*uStrength,1.); nl=dot(N,uSun); facing=max(dot(N,V),0.);
    float wrap=clamp((nl+.35)/1.35,0.,1.),d=wrap*wrap*mix(.12,1.,sh); vec3 bleed=pow(base,vec3(.75))*vec3(1.,.55,.4)*smoothstep(.0,.25,wrap)*smoothstep(.6,.25,wrap)*.16;
    base*=.92+.16*dent; col=base*(amb*.72*(.62+.38*dot(N,up))+sun*d*.62+lamp)+bleed*sun*sh+sun*sh*ggx(N,V,uSun,.52)*.1+amb*pow(1.-facing,4.)*.12;
  #elif LOOK==4 // one tone per fold, with the tooth of the paper
    float d=max(nl,0.)*sh; float fiber=vnoise(P*vec3(60.,14.,60.))*.5+vnoise(P*vec3(18.,70.,30.))*.5-.5; base*=1.+fiber*.17*uStrength;
    col=base*(amb*.72*hemi+sun*(.12*day+d*.82)+lamp); if(!gl_FrontFacing) col*=.86;
  #elif LOOK==5
    float d=nl*sh; d=(step(.02,d)+step(.42,d)+step(.8,d)*.5)/2.5; col=base*(amb*.72+sun*d*.95+floor(lamp*3.+.5)/3.);
  #else
    float L=pow(dot(base,vec3(.333)),.45),tone=L*(.40+.16*hemi*day+.78*smoothstep(-.1,.75,nl)*mix(.05,1.,sh)*day)*1.03+dot(lamp,vec3(.3))*.4; tone=mix(tone*.62,tone,day); bool red=slot==15.||slot==21.||slot>28.5;
    if(slot==6.||slot==27.||slot==16.) tone+=.12;
    vec3 hp=P;
    #ifdef TERRAIN
    hp=P*.9;
    #endif
    col=engrave(hp,tone+glow); if(red) col=mix(vec3(.30,.028,.016),vec3(.72,.12,.06),smoothstep(.0,.4,tone*2.))*mix(.35,1.,lines(P.y,tone*2.2));
  #endif
  #if LOOK!=6
  col+=(slot==31.||slot==30.?base:uPal[25])*glow*(LOOK==1?2.6:1.15);
  #endif
  #ifdef HEAVEN // pale by day, inked at the rim where the look has outlines
  { float hazy=smoothstep(-.12,.52,dot(normalize(uCam),uSun))*(1.-smoothstep(uRadius*1.9,uRadius*3.,length(uCam))); col=mix(col,mix(uLow,uTop,.45),max(hazy*.6,uOvercast*.9)); }
  #if LOOK==2
  col*=mix(vec3(.22,.12,.34),vec3(1.),smoothstep(.2,.3,facing));
  #elif LOOK==6
  col=mix(vec3(.022,.017,.014),col,smoothstep(.14,.24,facing));
  #endif
  #endif
  gl_FragColor=vec4(col,alpha); gInfo=vec4(normalize((viewMatrix*vec4(N,0.)).xyz)*.5+.5,1.); 
  float id=slot; if(LOOK!=4&&slot<2.5) id=0.; gInfo.z=(id+(leafy||id<2.5?0.:floor(vTint*7.)*.1)+1.)/40.;
}`,
};

export const water = {
  vertex: /* glsl */`
attribute float aDepth; uniform float uTime,uWind; varying vec3 vWorld; varying float vDepth;
void main(){ vec3 n=normalize(position); float t=uTime,a=smoothstep(.0,.7,aDepth)*(.35+.65*min(uWind,1.6));
  float w=sin(dot(n,vec3(13.,9.,5.))+t*1.1)+sin(dot(n,vec3(-7.,15.,8.))-t*.9)+.6*sin(dot(n,vec3(19.,-11.,23.))+t*1.7);
  vec3 p=position+n*w*.018*a; vWorld=(modelMatrix*vec4(p,1.)).xyz; vDepth=aDepth; gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.); }`,
  fragment: /* glsl */`
uniform vec3 uDeep,uShallow,uFoam,uSkyTop,uSkyLow; uniform float uWind; varying vec3 vWorld; varying float vDepth;
${NOISE}${LIGHT}${HATCH}
void main(){
  vec3 up=normalize(vWorld),V=normalize(cameraPosition-vWorld),N=up; float t=uTime,day=dayAt(up); if(vDepth<-.25) discard;
  vec3 sun=sunAt(up),amb=skyAt(up),col; float depth=max(vDepth,0.),alpha=1.;
  float n=vnoise(vWorld*2.2+t*.12),n2=vnoise(vWorld*5.-t*.2);
  #if LOOK==4
  N=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
  #endif
  float shore=depth+(n-.5)*.16,swell=fract(shore*2.6-t*.13+n*.35),foam;
  #if LOOK==1
    vec3 q=vWorld*3.2; vec2 e=vec2(.05,0.); vec3 d1=vec3(0.,t*.35,t*.2),d2=vec3(t*.3,0.,-t*.25);
    #define W(p) (vnoise((p)+d1)+.55*vnoise((p)*2.3+d2)+.28*vnoise((p)*5.1-d1*2.))
    float c=W(q); vec3 g=vec3(W(q+e.xyy)-c,W(q+e.yxy)-c,W(q+e.yyx)-c)/e.x; g-=up*dot(g,up); float dist=length(cameraPosition-vWorld);
    N=normalize(up-g*.085*(.4+.6*uWind)/(1.+dist*.035)); float f=.02+.98*pow(1.-max(dot(N,V),0.),5.);
    vec3 R=reflect(-V,N); float ry=max(dot(R,up),0.); vec3 sky=mix(uSkyLow,uSkyTop,pow(ry,.55)); vec3 body=mix(uShallow,uDeep,1.-exp(-depth*2.1));
    vec3 H=normalize(V+uSun); float spec=pow(max(dot(N,H),0.),420.)*9.+pow(max(dot(N,H),0.),60.)*.18;
    foam=smoothstep(.62,.95,(1.-smoothstep(.0,.2,depth))*(.55+.6*n2)+smoothstep(.86,1.,swell)*(1.-smoothstep(.1,.55,depth))*n2*.9);
    col=body*(amb*.9+sun*.22*max(dot(up,uSun),0.)); col=mix(col,sky,f*.85)+sun*spec*max(day,0.); col=mix(col,uFoam*(amb+sun*.4),foam*.8); alpha=mix(.42,.98,1.-exp(-depth*6.5)); alpha=max(alpha,max(foam*.8,f));
  #elif LOOK==2
    foam=max(step(depth,.07+.05*sin(t*1.3+n*9.)),step(.86,swell)*step(depth,.5)*step(.42,n2)); vec3 body=depth<.22?uShallow:depth<.55?mix(uShallow,uDeep,.5):uDeep;
    float wink=smoothstep(.76,.78,vnoise(vWorld*vec3(3.,3.,3.)+vec3(t*.25,-t*.2,t*.15)))*step(.5,depth); col=body*(amb*.95+sun*.62)+wink*.28*max(day,.3); col=mix(col,uFoam*(amb+sun*.62),foam); alpha=.96;
  #elif LOOK==3
    float dent=fbm(vWorld*1.7+floor(t*2.)*.13); N=normalize(up+(vec3(vnoise(vWorld*2.),vnoise(vWorld*2.+9.),vnoise(vWorld*2.+17.))-.5)*.22); foam=smoothstep(.13,.08,depth+(n2-.5)*.08);
    vec3 body=mix(uShallow,uDeep,smoothstep(.05,.7,depth))*(.94+.12*dent); body=mix(body,uFoam,foam); float d=clamp((dot(N,uSun)+.35)/1.35,0.,1.); col=body*(amb*.75+sun*d*d*.6)+sun*pow(max(dot(N,normalize(V+uSun)),0.),38.)*.3;
  #elif LOOK==4
    float s=depth+sin(t*.5+dot(vWorld,vec3(.7,.9,.6)))*.05,k=floor(clamp(s*3.4,0.,3.)),edge=fract(clamp(s*3.4,0.,3.)); vec3 body=mix(uShallow,uDeep,k/3.); foam=step(s,.075);
    body*=mix(.74,1.,smoothstep(.0,.28,edge+step(2.99,s*3.4))); body*=1.+(vnoise(vWorld*40.)-.5)*.1; body=mix(body,uFoam,foam); col=body*(amb*.75+sun*(.25+.6*max(dot(N,uSun),0.)));
  #elif LOOK==6
    float tone=mix(.95,.42,smoothstep(.0,.8,depth))*(.35+.65*day); float wob=n*.35+.06*sin(t+dot(up,vec3(30.))); col=engrave(vec3(dot(vWorld,vec3(.2,.3,.9))*0.,dot(vWorld,vec3(.35,.9,.25))+wob,0.),1.); 
    float l=lines(dot(vWorld,vec3(.35,.9,.25))+wob*.6,tone); col=mix(vec3(.022,.017,.014),vec3(.86,.77,.60),l*mix(.35,1.,day)); foam=0.;
  #else
    foam=smoothstep(.13,.05,depth+(n2-.5)*.1)+smoothstep(.8,.95,swell)*smoothstep(.55,.15,depth)*smoothstep(.35,.6,n2)*.7; vec3 body=mix(uShallow,uDeep,smoothstep(.0,.95,depth+(n-.5)*.35));
    #if LOOK==5
    body=depth<.25?uShallow:uDeep; foam=step(.5,foam);
    #endif
    float gl=pow(max(dot(normalize(up+(vec3(n,n2,1.-n)-.5)*.3),normalize(V+uSun)),0.),50.)*.55; col=mix(body,uFoam,clamp(foam,0.,1.))*(amb+sun*.62)+sun*gl; col=mix(col,uSkyLow*(amb+sun*.5),pow(1.-max(dot(up,V),0.),4.)*.45); alpha=mix(.72,1.,smoothstep(.0,.5,depth));
  #endif
  col+=lampsAt(vWorld,up)*uShallow*.5*float(LOOK!=6);
  gl_FragColor=vec4(col,alpha); gInfo=vec4(normalize((viewMatrix*vec4(up,0.)).xyz)*.5+.5,1.); gInfo.z=39./40.;
}`,
};

export const sky = {
  vertex: `varying vec3 vDir; void main(){ vDir=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`,
  fragment: /* glsl */`
uniform vec3 uTop,uLow,uNight,uNightLow,uSpace,uCam; uniform float uRadius,uOvercast; varying vec3 vDir;
${NOISE}${LIGHT}
void main(){
  vec3 d=normalize(vDir),up=normalize(uCam); float D=length(uCam),R=uRadius,far=smoothstep(R*1.9,R*3.,D),sinR=clamp(R/D,0.,1.),dip=sqrt(1.-sinR*sinR);
  float el=dot(d,up),t=clamp((el+dip)/(1.+dip),0.,1.),s=dot(up,uSun),day=smoothstep(-.12,.52,s),sd=dot(d,uSun);
  float g=smoothstep(0.,.62,t); g=mix(g,pow(t,.5),.5);
  #if LOOK==4
  g=(floor(g*7.+.5*sin(atan(d.x,d.z)*5.+floor(g*7.)*2.)*.35)+.5)/7.;
  #endif
  vec3 c=mix(mix(uNightLow,uLow,day),mix(uNight,uTop,day),g); float dusk=smoothstep(.42,.0,abs(s+.02)*(s<0.?1.9:1.));
  c=mix(c,uDusk,dusk*(.5+.5*pow(max(sd*.5+.5,0.),2.5))*pow(1.-t,2.2)*.95); c=mix(c,c*.62+vec3(.2)*day*.5,uOvercast*.8);
  #if LOOK==1
  { vec3 q=d/max(.18,el+dip+.12); float ci=fbm(q*vec3(1.1,2.6,1.4)+uTime*.006); ci=smoothstep(.46,.8,ci+.18*vnoise(q*7.))*smoothstep(.0,.25,t); c=mix(c,mix(uNightLow*1.5,mix(uDusk*1.1,vec3(1.),smoothstep(.0,.4,s)),day)*1.05,ci*.62); }
  #endif
  float night=(1.-day)*(1.-uOvercast*.85);
  vec3 sp=uSpace; float ang=acos(clamp(-el,-1.,1.)),edge=asin(sinR),h=max(ang-edge,0.); vec3 rim=normalize(d-up*el+1e-5); float lit=smoothstep(-.35,.55,dot(normalize(rim+up*sinR),uSun));
  #if LOOK==3||LOOK==6
  sp*=1.-.18*dot(d,up); 
  #endif
  c=mix(c,sp,far); vec3 halo=mix(uNightLow*.35,uLow,lit); 
  #if LOOK!=6&&LOOK!=3
  c+=halo*exp(-h*(LOOK==1?13.:8.))*far*(LOOK==1?.9:.42); night=max(night,far*.85);
  #else
  night*=1.-far;
  #endif
  #if LOOK==0
  c*=1.+(fbm(d*3.+1.)-.5)*.22; c=mix(c,c*vec3(1.05,1.,.96),vnoise(d*9.));
  #endif
  #if LOOK==6
  float ray=smoothstep(.35,.6,abs(fract(atan(dot(d,normalize(cross(uSun,vec3(.1,1.,.2)))),dot(d,normalize(cross(uSun,cross(uSun,vec3(.1,1.,.2))))))*19.)-.5)*2.); c*=1.-.16*(1.-ray)*smoothstep(.55,.9,sd)*(1.-smoothstep(.985,.99,sd));
  #endif
  // stars, laid out on a fixed lattice around the planet
  vec3 q=d*(LOOK==5?34.:LOOK==2||LOOK==4?26.:58.),id=floor(q); float r=hash(id+.5); vec3 o=vec3(hash(id+1.3),hash(id+2.7),hash(id+5.1))*.5+.25; float ds=length(fract(q)-o);
  float size=(LOOK==2||LOOK==4?.17:LOOK==5?.2:.10)*(.5+hash(id+9.)),star=smoothstep(size,size*(LOOK==1||LOOK==0?.0:.75),ds)*step(LOOK==2||LOOK==4?.86:.8,r); star*=.7+.3*sin(uTime*(1.+r*3.)+r*90.);
  vec3 sc=LOOK==6?vec3(.86,.77,.60):mix(vec3(1.,.93,.8),vec3(.8,.9,1.),hash(id+3.)); 
  #if LOOK==1
  float mw=exp(-pow(dot(d,normalize(vec3(.4,.6,-.7)))*3.2,2.))*fbm(d*5.+2.); c+=vec3(.10,.11,.17)*mw*night*1.2; star*=1.6;
  #endif
  c=mix(c,sc,clamp(star*night*(LOOK==1?.0:.9),0.,1.)); if(LOOK==1) c+=sc*star*night;
  // sun and moon
  float size2=LOOK==1?.9993:LOOK==3?.996:.9975,disc=smoothstep(size2,mix(size2,1.,LOOK==1?.3:.12),sd),vis=1.-uOvercast*.9;
  vec3 sunc=mix(uDusk,uSunColor,smoothstep(-.05,.35,s)); c+=sunc*(pow(max(sd,0.),LOOK==1?900.:180.)*.6+pow(max(sd,0.),14.)*.16)*vis*float(LOOK!=6)*(LOOK==1?2.:1.);
  c=mix(c,LOOK==6?vec3(.72,.12,.06):sunc*(LOOK==1?14.:1.25),disc*vis);
  vec3 md=normalize(-uSun+vec3(.12,.1,.05)); float m=dot(d,md); c+=vec3(.5,.55,.7)*pow(max(m,0.),110.)*.4*night*float(LOOK!=6);
  gl_FragColor=vec4(c,1.); gInfo=vec4(.5,.5,0.,1.);
}`,
};

// Small soft things: dust, leaves, sparks, spray, smoke. Also rain, snow and fireflies, which move entirely on the GPU.
export const mote = {
  vertex: /* glsl */`
attribute vec4 aAt; attribute vec4 aColor; attribute vec2 aSpin; varying vec2 vUv2; varying vec4 vC; varying float vShape; varying vec3 vWorld;
void main(){ vUv2=position.xy*2.; vC=aColor; vShape=aSpin.y; float c=cos(aSpin.x),s=sin(aSpin.x); vec2 p=mat2(c,s,-s,c)*position.xy*aAt.w; if(aSpin.y>.5&&aSpin.y<1.5) p.y*=.45+.55*abs(sin(aSpin.x*1.7));
  vec4 v=viewMatrix*vec4(aAt.xyz,1.); vWorld=aAt.xyz; v.xy+=p; gl_Position=projectionMatrix*v; }`,
  fragment: /* glsl */`
varying vec2 vUv2; varying vec4 vC; varying float vShape; varying vec3 vWorld;
${LIGHT}
void main(){ float r=length(vUv2),a; bool lit=vShape<2.5; if(vShape<.5) a=LOOK==1||LOOK==0?exp(-r*r*3.)*(1.-smoothstep(.8,1.,r)):step(r,.8); else if(vShape<1.5) a=step(abs(vUv2.y),(1.-vUv2.x*vUv2.x)*.55); else if(vShape<2.5) a=step(r,.7); else a=exp(-r*r*(LOOK==5?2.:4.))*(1.-smoothstep(.8,1.,r));
  a*=vC.a; if(a<.01) discard; vec3 up=normalize(vWorld),c=vC.rgb; if(lit) c*=skyAt(up)+sunAt(up)*.6; if(LOOK==6) c=lit?vec3(.86,.77,.6):vec3(.72,.12,.06); gl_FragColor=vec4(c*(vShape>2.5&&LOOK==1?3.:1.),a); gInfo=vec4(0.); }`,
};
export const weather = {
  vertex: /* glsl */`
attribute vec3 aSeed; uniform vec3 uAt,uUp,uEast,uNorth; uniform float uTime,uSnow,uWind; varying vec2 vUv2; varying float vA; varying vec3 vWorld;
void main(){ vUv2=position.xy*2.; float box=13.,fall=mix(11.,1.25,uSnow); vec3 s=aSeed; vec2 flow=vec2(uWind*.35,uWind*.2)*uTime*mix(1.4,.8,uSnow);
  vec3 anchor=vec3(dot(uAt,uEast),0.,dot(uAt,uNorth)); float x=(fract(s.x+flow.x/box)-.5)*box,z=(fract(s.z+flow.y/box)-.5)*box,y=fract(s.y-uTime*fall*(.8+.4*s.x)/9.)*9.-1.5;
  x+=uSnow*sin(uTime*1.3+s.z*40.)*.3; vec3 w=uAt+uEast*x+uNorth*z+uUp*(y-(x*x+z*z)*.035); vWorld=w; vec4 v=viewMatrix*vec4(w,1.); vec3 upV=mat3(viewMatrix)*normalize(uUp-uEast*uWind*.05); vec2 dir=normalize(upV.xy+1e-4);
  vec2 q=mix(dir*position.y*.55+vec2(dir.y,-dir.x)*position.x*.014,position.xy*(.05+.05*s.x),uSnow); v.xy+=q; vA=smoothstep(-1.5,-.5,y)*smoothstep(7.5,5.,y)*smoothstep(1.5,3.,-v.z); gl_Position=projectionMatrix*v; }`,
  fragment: /* glsl */`
uniform float uSnow,uAmount; varying vec2 vUv2; varying float vA; varying vec3 vWorld;
${LIGHT}
void main(){ float a=uSnow>.5?(LOOK==1||LOOK==0?smoothstep(1.,.1,length(vUv2)):step(length(vUv2),.85)):(1.-abs(vUv2.y))*.5; vec3 up=normalize(vWorld); vec3 c=(skyAt(up)*1.1+sunAt(up)*.25+.08)*(LOOK==1?.6:1.); if(LOOK==6){ c=vec3(.03); if(uSnow>.5) c=vec3(.86,.77,.6); } a*=vA*uAmount; if(a<.01) discard; gl_FragColor=vec4(c,a); gInfo=vec4(0.); }`,
};
export const fireflies = {
  vertex: /* glsl */`
attribute vec4 aAt; uniform float uTime; uniform vec3 uSun; varying vec2 vUv2; varying float vA;
void main(){ vUv2=position.xy*2.; vec3 up=normalize(aAt.xyz),e=normalize(cross(up,vec3(.2,1.,.3))),n=cross(up,e); float t=uTime*.5+aAt.w*50.; vec3 w=aAt.xyz+e*sin(t*1.1)*.6+n*cos(t*.8)*.6+up*(sin(t*1.7)*.25+.2);
  vA=smoothstep(.05,-.25,dot(up,uSun))*smoothstep(.1,.9,sin(t*2.3+aAt.w*20.)*.5+.5); vec4 v=viewMatrix*vec4(w,1.); v.xy+=position.xy*.17; gl_Position=projectionMatrix*v; }`,
  fragment: /* glsl */`
uniform vec3 uGlowColor; varying vec2 vUv2; varying float vA; layout(location=1) out highp vec4 gInfo;
void main(){ float r=length(vUv2),a=(exp(-r*r*5.)*.55+smoothstep(.22,.1,r))*vA*(1.-smoothstep(.85,1.,r)); if(a<.01) discard; gl_FragColor=vec4(LOOK==6?vec3(.86,.77,.6):uGlowColor*(LOOK==1?3.:1.),a); gInfo=vec4(0.); }`,
};
export const beam = {
  vertex: `varying vec3 vP; varying vec3 vN,vV; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragment: `uniform vec3 uGlowColor; varying vec3 vP,vN,vV; layout(location=1) out highp vec4 gInfo; void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),1.6); float a=f*pow(1.-clamp(vP.z/9.,0.,1.),1.4)*.5; gl_FragColor=vec4(LOOK==6?vec3(.86,.77,.6):uGlowColor,a); gInfo=vec4(0.); }`,
};

// Lines and points of light in the sky: shooting stars, constellations. Directions from the camera, so they never come closer.
export const streak = {
  vertex: /* glsl */`
attribute vec3 aFrom,aTo,aTone; attribute vec4 aInk; varying vec2 vQ; varying vec3 vTone; varying vec2 vKind; // aInk: width at each end, strength, kind (0 falling, 1 line, 2 point)
void main(){ vec3 a=mat3(viewMatrix)*aFrom,b=mat3(viewMatrix)*aTo; vQ=vec2(position.x*2.,position.y+.5); vTone=aTone; vKind=aInk.zw; vec3 p;
  if(aInk.w>1.5){ p=a+vec3(position.xy*2.*aInk.x,0.); vQ=position.xy*2.; }
  else { vec2 d=b.xy/max(-b.z,.01)-a.xy/max(-a.z,.01); d=length(d)<1e-5?vec2(0.,1.):normalize(d); p=mix(a,b,vQ.y)+vec3(vec2(d.y,-d.x)*vQ.x*mix(aInk.x,aInk.y,vQ.y),0.); }
  gl_Position=projectionMatrix*vec4(p,1.); gl_Position.z=gl_Position.w*.99999; }`,
  fragment: /* glsl */`
varying vec2 vQ; varying vec3 vTone; varying vec2 vKind; layout(location=1) out highp vec4 gInfo;
void main(){ float a,r=length(vQ);
  #if LOOK==2||LOOK==4||LOOK==5||LOOK==6
  if(vKind.y>1.5){ float an=atan(vQ.x,vQ.y); a=LOOK==5?step(min(abs(vQ.x),abs(vQ.y)),.28)*step(max(abs(vQ.x),abs(vQ.y)),.85):smoothstep(.62,.55,r*(1.-.38*cos(an*5.))); }
  else a=step(abs(vQ.x),vKind.y>.5?.6:.8)*(vKind.y>.5?(LOOK==4?step(.4,fract(vQ.y*7.)):1.):step(vQ.y,.96)*(1.-vQ.y*.6));
  #else
  if(vKind.y>1.5) a=exp(-r*r*16.)+.55*exp(-abs(vQ.x)*22.)*exp(-abs(vQ.y)*3.5)+.55*exp(-abs(vQ.y)*22.)*exp(-abs(vQ.x)*3.5); else a=exp(-vQ.x*vQ.x*5.)*(vKind.y>.5?.8:pow(1.-vQ.y,1.7)); a*=vKind.y>1.5?1.-smoothstep(.75,1.,r):1.-smoothstep(.8,1.,abs(vQ.x));
  #endif
  a=min(a,1.)*vKind.x; if(a<.004) discard; gl_FragColor=vec4(LOOK==6?vec3(.86,.77,.6):vTone*(LOOK==1?2.6:1.),a); gInfo=vec4(0.); }`,
};
// Curtains of light. The mesh is a flat grid; the shader hangs it around the horizon.
export const aurora = {
  vertex: /* glsl */`
uniform float uTime; varying vec2 vQ;
void main(){ vQ=vec2(position.x*2.,position.y+.5); float az=vQ.x*1.9,el=.16+vQ.y*.62+.09*sin(vQ.x*5.+uTime*.12)+.05*sin(vQ.x*11.-uTime*.2); az+=.10*sin(vQ.x*9.+uTime*.15);
  vec3 d=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el))*80.; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(mat3(modelMatrix)*d),1.); gl_Position.z=gl_Position.w*.99998; }`,
  fragment: /* glsl */`
uniform float uTime,uAurora; varying vec2 vQ; layout(location=1) out highp vec4 gInfo;
${NOISE}
void main(){ float y=vQ.y,x=vQ.x,t=uTime;
  #if LOOK==4||LOOK==5
  x=floor(x*46.)/46.; y=floor(y*(LOOK==5?18.:9.))/(LOOK==5?18.:9.);
  #endif
  float ray=vnoise(vec3(x*34.+sin(x*7.+t*.1)*2.,t*.22,1.)),broad=vnoise(vec3(x*5.,t*.07,4.)); float a=smoothstep(.25,.95,ray*.65+broad*.6)*smoothstep(0.,.10,y)*pow(max(1.-y,0.),1.5+ray*1.6)*smoothstep(1.,.55,abs(vQ.x));
  vec3 c=mix(vec3(.16,.95,.55),mix(vec3(.25,.55,1.),vec3(.85,.35,.95),smoothstep(.3,.9,y)),smoothstep(.12,.55,y+.2*broad));
  #if LOOK==6
  c=vec3(.86,.77,.6); a=step(.5,fract(x*120.))*smoothstep(.1,.5,a)*.75;
  #elif LOOK==2||LOOK==4
  a=floor(a*4.+.5)/4.*.8;
  #endif
  a*=uAurora*.75; if(a<.004) discard; gl_FragColor=vec4(c*(LOOK==1?.55:.8),a); gInfo=vec4(0.); }`,
};

// ---------------------------------------------------------------- after the scene is drawn
const FULL = `varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
export const post = {
  vertex: FULL,
  ao: /* glsl */`
varying vec2 vUv; uniform sampler2D tDepth,tInfo; uniform vec2 uTexel; uniform mat4 uProjInv,uProj;
vec3 at(vec2 uv){ float z=texture2D(tDepth,uv).r; vec4 p=uProjInv*vec4(vec3(uv,z)*2.-1.,1.); return p.xyz/p.w; }
void main(){ float z=texture2D(tDepth,vUv).r; if(z>=.9999){ gl_FragColor=vec4(1.); return; } vec3 p=at(vUv); vec3 a=at(vUv+vec2(uTexel.x,0.))-p,a2=p-at(vUv-vec2(uTexel.x,0.)),b=at(vUv+vec2(0.,uTexel.y))-p,b2=p-at(vUv-vec2(0.,uTexel.y)); vec3 n=normalize(cross(abs(a.z)<abs(a2.z)?a:a2,abs(b.z)<abs(b2.z)?b:b2));
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),occ=0.,rad=.55*uProj[1][1]/-p.z*.5; rad=clamp(rad,.004,.12);
  for(int i=0;i<14;i++){ float f=(float(i)+j)/14.,an=float(i)*2.39996+j*6.2832; vec2 o=vec2(cos(an),sin(an))*sqrt(f)*rad; o.x*=uTexel.x/uTexel.y; vec2 q=vUv+o; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) continue; vec3 v=at(q)-p; float l=length(v)+1e-4; occ+=max(0.,dot(v/l,n)-.12)*smoothstep(1.1,.0,l); }
  gl_FragColor=vec4(vec3(clamp(1.-occ/14.*2.6,0.,1.)),1.); }`,
  down: /* glsl */`
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel; uniform float uFirst;
void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2){ vec3 s=min(texture2D(tMap,vUv+vec2(x,y)*uTexel).rgb,vec3(12.)); if(uFirst>0.){ float l=max(s.r,max(s.g,s.b)); s*=smoothstep(uFirst,uFirst*1.6,l); } c+=s; } gl_FragColor=vec4(c*.25,1.); }`,
  up: /* glsl */`
varying vec2 vUv; uniform sampler2D tMap,tAdd; uniform vec2 uTexel;
void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) c+=texture2D(tMap,vUv+vec2(x,y)*uTexel).rgb*(x==0?2.:1.)*(y==0?2.:1.); gl_FragColor=vec4(c/16.*.72+texture2D(tAdd,vUv).rgb,1.); }`,
  grade: /* glsl */`
varying vec2 vUv; uniform sampler2D tMap,tAO,tBloom,tDepth; uniform float uAO,uBloom,uBright,uVivid,uNear,uFar,uFocus,uBlur; uniform vec2 uTexel;
vec3 aces(vec3 c){ c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
float zAt(vec2 uv){ float z=texture2D(tDepth,uv).r*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
void main(){ vec3 c=texture2D(tMap,vUv).rgb; if(uAO>0.){ float a=0.,w=0.,z0=zAt(vUv); for(int x=-1;x<=2;x++) for(int y=-1;y<=2;y++){ vec2 u=vUv+(vec2(x,y)-.5)*uTexel*2.; float k=exp(-abs(zAt(u)-z0)*6.); a+=texture2D(tAO,u).r*k; w+=k; } c*=mix(vec3(1.),mix(vec3(.10,.07,.12),vec3(1.),a/max(w,.001)),min(uAO,1.)); }
  c+=texture2D(tBloom,vUv).rgb*uBloom*.16; c*=uBright;
  #if LOOK==1
  c=aces(c*1.18);
  #else
  vec3 o=max(c-.8,0.); c=min(c,.8)+.2*(1.-exp(-o*5.*.8));
  #endif
  float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,uVivid),0.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  float z=zAt(vUv),coc=clamp((1./uFocus-1./z)*uFocus*1.15,-1.,1.); coc=sign(coc)*smoothstep(.12,1.,abs(coc)); if(texture2D(tDepth,vUv).r>.9999) coc=0.; gl_FragColor=vec4(c,coc*uBlur*.25+.5); }`,
  final: /* glsl */`
varying vec2 vUv; uniform sampler2D tMap,tInfo,tDepth,tOld; uniform vec2 uSize; uniform float uTime,uStrength,uVignette,uNear,uFar,uWipe,uScale; uniform vec3 uTint;
${NOISE}
float zAt(vec2 uv){ float z=texture2D(tDepth,uv).r*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
vec3 normalOf(vec4 i){ vec2 n=i.xy*2.-1.; return vec3(n,sqrt(max(0.,1.-dot(n,n)))); }
// how strongly a pixel sits on a contour: outer silhouette (x) and inner crease (y)
vec2 contour(vec2 uv,vec2 px){ float z=zAt(uv); vec4 i=texture2D(tInfo,uv); vec3 n=normalOf(i); float a=0.,b=0.; vec2 o[4]; o[0]=vec2(px.x,0.);o[1]=vec2(-px.x,0.);o[2]=vec2(0.,px.y);o[3]=vec2(0.,-px.y); float zl=zAt(uv+o[0])+zAt(uv+o[1])-2.*z,zv=zAt(uv+o[2])+zAt(uv+o[3])-2.*z; a=max(max(zl,zv),0.)/z*22.;
  for(int k=0;k<4;k++){ vec4 j=texture2D(tInfo,uv+o[k]); b=max(b,1.-dot(n,normalOf(j))); if(abs(j.z-i.z)>.02) b=max(b,.55); } return vec2(smoothstep(.35,1.,a),smoothstep(.22,.5,b)*step(z,uFar*.4)); }
float bayer(vec2 p){ vec2 q=mod(p,4.); float a=mod(q.x+q.y*2.,2.); mat4 m=mat4(0.,12.,3.,15.,8.,4.,11.,7.,2.,14.,1.,13.,10.,6.,9.,5.); return (m[int(q.x)][int(q.y)]+.5)/16.-.5; }
void main(){ vec2 px=1./uSize; vec3 c; float grain=hash(vec3(gl_FragCoord.xy,floor(uTime*24.)))-.5; float unit=uSize.y/1080.;
  #if LOOK==0 // brush: each pixel takes the calmest of four neighbouring dabs
    vec3 best=vec3(0.); float low=1e9; float s=max(1.,unit*1.25*uStrength); for(int k=0;k<4;k++){ vec2 q=vec2(k==0||k==3?-1.:1.,k<2?-1.:1.); vec3 m=vec3(0.),v=vec3(0.); for(int x=0;x<=4;x++) for(int y=0;y<=4;y++){ vec3 t=texture2D(tMap,vUv+vec2(x,y)*q*px*s).rgb; m+=t; v+=t*t; } m/=25.; v=abs(v/25.-m*m); float d=v.r+v.g+v.b; if(d<low){ low=d; best=m; } }
    c=best; vec2 e=contour(vUv,px*1.3*unit); c*=1.-.20*e.x*uStrength; float tooth=vnoise(vec3(gl_FragCoord.xy/unit*.55,1.))*.6+vnoise(vec3(gl_FragCoord.xy/unit*.17,3.))*.4-.5; c+=tooth*.055*uStrength; c=mix(c,c*vec3(1.03,1.,.95),.6);
  #elif LOOK==1||LOOK==3||LOOK==4
    vec4 m=texture2D(tMap,vUv); float mine=(m.a-.5)*4.,R=11.*unit; vec3 sum=m.rgb; float w=1.; 
    float reach=0.; for(int i=0;i<8;i++){ float a=float(i)*.7854; reach=max(reach,-(texture2D(tMap,vUv+vec2(cos(a),sin(a))*px*R*.7).a-.5)*4.); } reach=max(reach,abs(mine));
    if(reach>.03){ float j=hash(vec3(gl_FragCoord.xy,1.))*6.2832; for(int i=1;i<40;i++){ float f=sqrt(float(i)/40.),a=float(i)*2.39996+j*.35; vec4 t=texture2D(tMap,vUv+vec2(cos(a),sin(a))*f*R*reach*px); float co=(t.a-.5)*4.,size=co<0.?abs(co):min(abs(co),abs(mine)); float k=smoothstep(f*reach-.12,f*reach+.02,size)*(1.+dot(t.rgb,vec3(.6))); sum+=t.rgb*k; w+=k; } } c=sum/w;
    #if LOOK==4
    vec2 e=contour(vUv,px*1.2*unit); c=mix(c,vec3(1.,.985,.95)*(.35+.65*dot(c,vec3(.4))+.12),clamp(max(e.x*.7,e.y*.42),0.,1.)*.75*uStrength); c+=(vnoise(vec3(gl_FragCoord.xy/unit*.8,2.))-.5)*.035*uStrength;
    #endif
    #if LOOK==1
    c+=grain*.03*uStrength; c=mix(c,c*c*(3.-2.*c),.18*uStrength);
    #endif
    #if LOOK==3
    c+=grain*.022; c=mix(c,smoothstep(0.,1.,c),.12); c*=vec3(1.02,1.,.965);
    #endif
  #elif LOOK==2
    c=texture2D(tMap,vUv).rgb; vec2 e=contour(vUv,px*1.55*unit*uStrength); float k=clamp(e.x+e.y*.75,0.,1.); c=mix(c,c*c*vec3(.22,.12,.34),k*.93);
  #elif LOOK==5
    float cell=max(1.,floor(uSize.y/250.*uStrength+.5)); vec2 g=floor(gl_FragCoord.xy/cell),u=(g*cell+cell*.5)*px; c=texture2D(tMap,u).rgb; vec2 e=contour(u,px*cell); c=mix(c,c*vec3(.36,.30,.48),clamp(max(e.x,e.y*.55),0.,1.)*.8);
    float open=step(texture2D(tInfo,u).z,.005); c+=bayer(g)*.07*open; vec3 lv=mix(vec3(14.),vec3(14.,14.,10.),open); c=floor(c*lv+.5)/lv; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.08); 
  #else
    float wob=(vnoise(vec3(gl_FragCoord.xy/unit*.05,5.))-.5)*1.2*unit; vec2 u=vUv+vec2(wob,-wob)*px; c=texture2D(tMap,u).rgb; vec2 e=contour(u,px*1.25*unit*uStrength); float ink=clamp(e.x+e.y*.8,0.,1.);
    c=mix(c,vec3(.12,.10,.085),ink*.92); float p=vnoise(vec3(gl_FragCoord.xy/unit*.5,1.))*.6+vnoise(vec3(gl_FragCoord.xy/unit*.02,2.))*.4; c*=.93+.1*p; c+=(p-.5)*.02;
  #endif
  vec2 v=(vUv-.5)*vec2(min(uSize.x/uSize.y,1.6),1.); c*=1.-uVignette*smoothstep(.35,1.15,length(v)); c+=(hash(vec3(gl_FragCoord.xy,7.))-.5)/255.;
  if(uWipe<1.){ float d=length((vUv-.5)*vec2(uSize.x/uSize.y,1.))+.03*(vnoise(vec3(vUv*9.,uTime))-.5),r=uWipe*1.25,k=smoothstep(r-.004,r+.004,d); vec3 old=texture2D(tOld,vUv).rgb; c=mix(c,old,k); c+=vec3(1.,.95,.85)*exp(-abs(d-r)*60.)*.55*(1.-uWipe); }
  gl_FragColor=vec4(c,1.); }`,
};

/** The random lattice behind every bit of texture. Shared by the scene and the final passes. */
export function noiseTexture() {
  const n = 64, d = new Uint16Array(n ** 3), rnd = random(77); for (let i = 0; i < d.length; i++) d[i] = DataUtils.toHalfFloat(rnd());
  const t = new Data3DTexture(d, n, n, n); t.format = RedFormat; t.type = HalfFloatType; t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = t.wrapR = RepeatWrapping; t.needsUpdate = true; return t;
}
