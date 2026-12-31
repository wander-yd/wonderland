// 肩膀的做法一：把袖子和身體接成一塊布，分好每一點跟着哪些骨頭動。
// Shoulders: arm, sleeve and body move as one skin, the way professional models are built.
//   once, when a model loads (oneSkin):
//     1 finer shares (65,535 steps) and finer cloth round the joint; nothing moves
//     2 a helper bone at each shoulder that lags behind the arm once it is above shoulder height
//     3 the sleeve's edge is welded: it shares the bones exactly like the body's cloth beside it, and passes over to the arm within a few centimetres
//     4 the inner side of the sleeve, unseen while the arm hangs, is cut away, and new cloth runs from there onto chest, side and back
//     5 the outline is made anew from the finished cloth
//   in every picture (after): the collar bone takes a share of what the arm is raised, the helper bone follows
import * as THREE from 'three';
import { pointing, weigher } from './poses.js'; import { hipsAsOne, elbows } from './hips.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),D=Math.PI/180,lerp=THREE.MathUtils.lerp,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),smooth=(x,a,b)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const LAG={from:60*D,by:.6,soft:9*D},lags=a=>a<1e-4?1:(a-LAG.by*LAG.soft*Math.log(1+Math.exp((a-LAG.from)/LAG.soft)))/a,angle=q=>2*Math.acos(Math.min(1,Math.abs(q.w)));
const SKIP=/^(ink|fringe|hair|inner|slit|plain|braid|scalp|face|ear|wing|halo|flat|flow)/, ON=/^(stroke|trim|tape|rib|strap|stitch|seam)/;
export function softJoints9(him,o={}){
  if(o.hood)HOODFAR=o.hood;if(o.lag)Object.assign(LAG,{from:o.lag[0]*D,by:o.lag[1]});const {share=.27,cap=.02,lights=false}=o,{rig}=him.motion,{group,bones}=rig,halves=halfway(him),raised={value:new THREE.Vector2()},lifted={value:new THREE.Vector4()},keyed=o.keyed??[25,100,140];
  const u=V(),k=V(),ax=V(),q=Q(),t=Q(),one=Q(),down=V(0,-1,0);
  const api={lifted,after(){for(const s of 'LR'){const sh=bones['shoulder'+s],up=bones['upperArm'+s],lo=bones['lowerArm'+s];u.copy(lo.position).normalize().applyQuaternion(up.quaternion).applyQuaternion(sh.quaternion);k.copy(up.position).normalize().applyQuaternion(sh.quaternion);
      const el=u.angleTo(down),want=Math.max(0,(el-30*D)*share)*smooth(el,25*D,55*D);ax.crossVectors(k,u);if(ax.lengthSq()>1e-6){ax.normalize();q.setFromAxisAngle(ax,Math.min(want,k.angleTo(u)*.8));t.copy(sh.quaternion);sh.quaternion.premultiply(q);up.quaternion.premultiply(t).premultiply(one.copy(sh.quaternion).invert())}
      const h=halves[s];ax.copy(lo.position).normalize();const turned=q.setFromUnitVectors(ax,k.copy(ax).applyQuaternion(up.quaternion));t.copy(turned).invert().multiply(up.quaternion);let tw=2*Math.atan2(t.x*ax.x+t.y*ax.y+t.z*ax.z,t.w);if(tw>Math.PI)tw-=2*Math.PI;if(tw<-Math.PI)tw+=2*Math.PI;h.rolls.forEach((b,i)=>{b.position.copy(up.position);b.quaternion.copy(turned).multiply(one.setFromAxisAngle(ax,tw*ROLL[i]))});h.quaternion.identity().slerp(turned,lags(angle(turned)));h.position.copy(up.position);if(cap){k.set(s==='L'?-1:1,0,0).applyQuaternion(h.quaternion);h.position.addScaledVector(k,cap*smooth(el,70*D,140*D))}raised.value[s==='L'?'x':'y']=smooth(el,35*D,75*D);}
    him.elbows?.();api.worn?.move()
    group.updateMatrixWorld(true);}};
  GROUPS=[];oneSkin(him,halves,{...o,finish:seen=>{if(o.onSeen)return o.onSeen(seen,GROUPS,()=>api.after());if(o.flesh!==0&&o.data)api.worn=worn(him,seen,o.data)}});if(api.worn)fleshed(him,api.worn);if(lights)lit(him,raised);return api;
}
// Each point of the cloth keeps the direction it had with the arm hanging, turned by its bones. Where sleeve and body meet, cloth is pulled into quite another direction, and the light would fall on it wrongly, as a pale smear.
// So near the shoulder, and only with the arm up, the direction is taken from the cloth as it really lies, wherever the two differ much.
function lit(him,raised){
  const {at,group}=him.motion.rig;group.traverse(m=>{if(!m.isSkinnedMesh||!m.visible||m.name==='ink'||SKIP.test(m.name))return;const g=m.geometry,P=P_(g),a=new Float32Array(P.count),x=V();let n=0;
    for(let v=0;v<P.count;v++){x.fromBufferAttribute(P,v);for(const s of 'LR'){const w=1-smooth(x.distanceTo(at['upperArm'+s]),.13,.17);if(w>Math.abs(a[v]))a[v]=s==='L'?w:-w}if(a[v])n++}if(!n)return;
    g.setAttribute('beside',new THREE.BufferAttribute(a,1));const t=m.material,before=t.onBeforeCompile,key=t.customProgramCacheKey();
    t.onBeforeCompile=(s,r)=>{before.call(t,s,r);s.uniforms.raised=raised;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float beside; varying float vBeside; varying vec3 vLies;').replace('#include <fog_vertex>','#include <fog_vertex>\nvBeside = beside; vLies = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      const old='vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;';if(!s.fragmentShader.includes(old))console.info('sewn NO LIGHT FOR '+m.name);
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec2 raised; varying float vBeside; varying vec3 vLies;').replace(old,old+`
        { float up = vBeside > 0.0 ? vBeside * raised.x : -vBeside * raised.y; if (up > 0.001) { vec3 F = normalize(cross(dFdx(vLies), dFdy(vLies))); if (dot(F, vE) < 0.0) F = -F; vec3 E = normalize(vE); N = normalize(mix(N, E, up * smoothstep(0.12, 0.40, 1.0 - dot(F, N)) * smoothstep(0.2, 0.7, dot(F, E)))); } }`)};
    t.customProgramCacheKey=()=>key+', lies';t.needsUpdate=true});
}
// How much of the arm's twist round its own length each helper takes: hardly any next to the shoulder, half of it half way down. The arm bone itself has all of it.
const ROLL=[.1,.55];
// The arm's shares are spread along its length accordingly. Hard things take one share for the whole thing.
function rolling(all,sk,halves,at){
  for(const s of 'LR'){const J=at['upperArm'+s],ax=at['lowerArm'+s].clone().sub(J),len=ax.length();ax.divideScalar(len);const JA=sk.bones.findIndex(b=>b.name==='upperArm'+s),[S,M]=halves[s].rolls.map(b=>sk.bones.indexOf(b)),x=V(),one=new Map();for(const G of GROUPS)for(const [m,v] of G.pts){let l=one.get(m);if(!l)one.set(m,l=new Map());l.set(v,G.mid)}
    for(const m of all){const g=m.geometry,P=P_(g),h=one.get(m);for(let v=0;v<P.count;v++){const e=read(g,v),w=e.get(JA);if(!w)continue;x.copy(h?.get(v)??x.fromBufferAttribute(P,v)).sub(J);const f=ROLL[0]+(1-ROLL[0])*clamp((x.dot(ax)/len-.1)/.72);e.delete(JA);if(f<ROLL[1]){const u=(f-ROLL[0])/(ROLL[1]-ROLL[0]);e.set(S,w*(1-u));if(u>0)e.set(M,w*u)}else{const u=(f-ROLL[1])/(1-ROLL[1]);if(u<1)e.set(M,w*(1-u));e.set(JA,w*u)}give(g,v,e)}}}
}
function halfway(him){
  const {group,bones}=him.motion.rig,all=[];group.traverse(m=>{if(m.isSkinnedMesh)all.push(m)});const list=new Set(all.map(m=>m.skeleton)),out={};
  for(const s of 'LR'){const up=bones['upperArm'+s],h=new THREE.Bone();h.name='upperArm'+s+'_half';h.position.copy(up.position);up.parent.add(h);out[s]=h;h.rolls=['_swing','_mid'].map(n=>{const b=new THREE.Bone();b.name='upperArm'+s+n;b.position.copy(up.position);up.parent.add(b);return b})}
  for(const sk of list){for(const s of 'LR'){const i=sk.bones.indexOf(bones['upperArm'+s]);if(i<0)continue;for(const b of [out[s],...out[s].rolls]){sk.bones.push(b);sk.boneInverses.push(sk.boneInverses[i].clone())}}sk.boneMatrices=new Float32Array(sk.bones.length*16);sk.boneTexture?.dispose();sk.boneTexture=null}
  return out;
}
export function oneSkin(him,halves,{rings=10,grain=.01,cut=.045,drop=.03,inside=-.03,from=-.022,full=.055,s0=.005,s1=.055,s1top=.075,s1low=.07,weld=.03,weldTop=.055,weldLow=.035,fine=.004,pull=.45,reach=.045,hide=.95,sinks=.9,opening=.7,bow=.6,lift=.004,line=true,wall=true,medial=9,behind=.002,insides=true,hip=null,elbow=null,debug=false,finish=null}={}){
  const {rig}=him.motion,{bones,at,group}=rig,all=[];group.traverse(m=>{if(m.isSkinnedMesh)all.push(m)});for(const m of all)precise(m.geometry);
  const sk=all[0].skeleton,id=n=>sk.bones.indexOf(bones[n]),ink=all.find(m=>m.name==='ink'),looks=inks(all,ink),thin=new Map(),told=[],holes=[],own=new Map(),seen=all.filter(m=>m.visible&&!SKIP.test(m.name));
  for(const s of 'LR'){
    const J=at['upperArm'+s],len=J.distanceTo(at['lowerArm'+s]),side=Math.sign(J.x),turn=Q().setFromUnitVectors(at['lowerArm'+s].clone().sub(J).normalize(),V(side,0,0)),JA=id('upperArm'+s),HA=sk.bones.indexOf(halves[s]),JC=id('shoulder'+s);
    const arm=new Set([HA]);sk.bones.forEach((b,i)=>{for(let x=b;x;x=x.parent)if(x===bones['upperArm'+s])arm.add(i)});
    const mat=q=>new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)).elements,M=mat(turn),H=mat(Q().slerp(turn,lags(angle(turn)))),topness=T=>T.y/Math.max(.01,Math.hypot(T.y,T.z)),by=(T,mid,top,low)=>{const c=topness(T);return lerp(mid,c>0?top:low,Math.abs(c))},halfPart=T=>1-smooth(T.x*side,s0,by(T,s1,s1top,s1low));
    const place=(P,v)=>V().fromBufferAttribute(P,v).sub(J),out=p=>p.clone().applyQuaternion(turn);           // out: the same point with the arm straight out to the side
    const back=(w,q,h)=>{const a=w*(1-h),b=w*h,m=i=>a*M[i]+b*H[i];return q.clone().applyMatrix3(new THREE.Matrix3().set(m(0)+1-w,m(3),m(6),m(1),m(4)+1-w,m(7),m(2),m(5),m(8)+1-w).invert())}; // the hanging place of a point that shall stand at q with the arm out
    // the sleeves, found by their form: a connected piece that goes right round the arm and has hardly anything that doesn't go with it
    const sleeves=[];
    for(const m of seen){const g=m.geometry,P=g.attributes.position,S=shares(g,arm),root=pieces(g),by=new Map();for(let v=0;v<P.count;v++){const p=place(P,v),r=root[v],x=by.get(r)??by.set(r,{n:0,body:0,ring:[],low:9}).get(r);x.n++;if(S(v)<.05)x.body++;if(p.length()>.2)continue;const T=out(p),t=T.x*side;x.low=Math.min(x.low,t);if(S(v)>.9&&t>.05&&t<.13)x.ring.push(T)}
      for(const [r,x] of by){if(x.ring.length<8||x.body>x.n*.5)continue;const ys=x.ring.map(T=>T.y),zs=x.ring.map(T=>T.z),y0=Math.min(...ys),y1=Math.max(...ys),z0=Math.min(...zs),z1=Math.max(...zs),mid=(y0+y1)/2,zm=(z0+z1)/2,span=new Set(x.ring.map(T=>Math.floor(Math.atan2(T.z-zm,T.y-mid)/(30*D)))).size;if(span<8)continue;
        const mine=new Uint8Array(P.count);for(let v=0;v<P.count;v++)if(root[v]===r)mine[v]=1;const z={m,g,mid,zm,rad:(y1-y0)/2,deep:(z1-z0)/2,low:x.low,mine,inner:/(in|ing)$/.test(m.name),on:ON.test(m.name)};sleeves.push(z);(own.get(m)??own.set(m,[]).get(m)).push(mine)}}
    const main=sleeves.filter(S=>!S.on&&!S.inner&&S.low<.02).sort((a,b)=>b.rad-a.rad)[0];
    if(main)main.end=Math.max(cut,main.low+.014)+main.rad*.9;
    // how strongly the body's cloth round the armpit goes with the arm: up to `pull` where it meets the sleeve, nothing `reach` further on, and less and less down the side
    const armhole=p=>{const T=out(p),t=T.x*side,r=Math.hypot(Math.min(0,(T.y-main.mid)/main.rad),(T.z-main.zm)/main.deep),d=(r-1)*main.deep;return (1-smooth(d,0,reach))*smooth(r,.45,.8)*smooth(t,-.015,.02)*(1-smooth(t,.02,main.end+.02))};
    // 1, 2: finer cloth; the arm's share near the joint goes to the helper bone
    for(const m of all){if(m===ink)continue;if(m.visible)finer(m.geometry,J,.17,grain,G=>{const S=shares(G,arm),P=P_(G),hole=main&&!SKIP.test(m.name)&&!/^(hood|toy|bow)/.test(m.name)?v=>{const p=place(P,v);return p.length()<.2&&armhole(p)>.01}:()=>false;return(a,b)=>S(a)>.004||S(b)>.004||hole(a)||hole(b)});for(const S of sleeves)if(S.m===m)S.mine=stay(m.geometry,S.mine);if(own.has(m))own.set(m,own.get(m).map(x=>stay(m.geometry,x)));const g=m.geometry,P=g.attributes.position;for(let v=0;v<P.count;v++){const p=place(P,v);if(p.length()>.2)continue;const e=read(g,v),a=e.get(JA)||0,h=a<.004?0:halfPart(out(p));if(h<.004)continue;e.set(JA,a*(1-h));e.set(HA,(e.get(HA)||0)+a*h);give(g,v,e)}}
    const isSleeve=(m,v)=>own.get(m)?.some(a=>a[v]);
    // the body's cloth round the armpit follows the arm: so chest and back run on into the sleeve
    if(main){for(const m of all){if(m===ink||!m.visible||SKIP.test(m.name)||/^(hood|toy|bow)/.test(m.name))continue;const g=m.geometry,P=P_(g),S=shares(g,arm);for(let v=0;v<P.count;v++){if(isSleeve(m,v))continue;const p=place(P,v);if(p.length()>.2)continue;const a=S(v);if(a>.85)continue;const to=pull*armhole(p);if(to<=a+.004)continue;const e=read(g,v),f=(1-to)/(1-a),r=new Map();for(const [j,z] of e)r.set(j,arm.has(j)?z:z*f);r.set(HA,(r.get(HA)||0)+to-a);give(g,v,r)}}}
    // the body's own cloth and skin near the joint, with its shares and normals
    const body=[];for(const m of seen){if(ON.test(m.name)||/^(lining|coatin|sleevein|gold|button|badge|bow|hood|bag|strap|toy|metal)/.test(m.name))continue;const g=m.geometry,P=g.attributes.position,N=g.attributes.normal;for(let v=0;v<P.count;v++){if(isSleeve(m,v))continue;const x=place(P,v);if(x.length()>.21)continue;const T=out(x);if(shares(g,arm)(v)>.9)continue;body.push({x,n:V().fromBufferAttribute(N,v),e:read(g,v)})}}
    if(!body.length)continue;{const all_=near(body.map(b=>b.x),.02),d=V(),hid=body.map(b=>all_(b.x,.05,true).some(([i])=>{const c=body[i];if(c===b||c.n.dot(b.n)<.4)return false;d.subVectors(c.x,b.x);const h=d.dot(b.n);return h>.004&&d.lengthSq()-h*h<1.2e-4}));for(let i=body.length;i--;)if(hid[i])body.splice(i,1)}
    const grid=near(body.map(b=>b.x),.02);
    // how the body's cloth right beside a point shares the bones: the mean of what lies within a few millimetres of the nearest
    const beside=x=>{const l=grid(x,.06);if(!l.length)return null;const d0=l[0][1],e=new Map(),n=V();let s_=0;for(const [i,d] of l){const w=Math.exp(-(d-d0)/.004);if(w<.01)break;s_+=w;n.addScaledVector(body[i].n,w);for(const [j,z] of body[i].e)e.set(j,(e.get(j)||0)+z*w)}for(const j of e.keys())e.set(j,e.get(j)/s_);return {e,n:n.normalize(),d:d0,x:body[l[0][0]].x}};
    // where a point lies against the body's cloth: how far outside it (minus: inside, unseen), the place on the cloth, its direction and its shares
    const touch=x=>{const l=grid(x,.06);if(!l.length)return null;const d0=l[0][1],e=new Map(),n=V(),c=V();let z_=0;for(const [i,d] of l){const w=Math.exp(-(d-d0)/.004);if(w<.01)break;z_+=w;c.addScaledVector(body[i].x,w);n.addScaledVector(body[i].n,w);for(const [j,z] of body[i].e)e.set(j,(e.get(j)||0)+z*w)}c.divideScalar(z_);n.normalize();for(const j of e.keys())e.set(j,e.get(j)/z_);const o=n.dot(c.negate().add(x));return {o,x:x.clone().addScaledVector(n,-o),n,e}};
    // the same without the arm, for cloth that lies on the body
    const still=x=>{const b=beside(x),e=new Map();let n=0;if(b)for(const [j,z] of b.e)if(!arm.has(j)){e.set(j,z);n+=z}if(n<1e-3)return new Map([[id('chest'),1]]);for(const j of e.keys())e.set(j,e.get(j)/n);return e};
    // how deep the body is, front to back, at a height beside the arm
    const depth=(x,y)=>{let a=1,b=-1;for(const {x:p} of body){if(Math.abs(p.x-side*x)>.018||Math.abs(p.y-y)>.018)continue;a=Math.min(a,p.z);b=Math.max(b,p.z)}return b>a?[a,b]:null};
    for(const S of sleeves){
      if(S.on)continue;const {m,g,mid,zm,rad,deep}=S;let {mine}=S;
      if(S.low>.02){told.push(`${m.name}${s} sits on the bare arm, left alone`);continue}
      const lowest=Math.min(...collect(g,v=>mine[v]&&place(P_(g),v).length()<.2,v=>{const T=out(place(P_(g),v));return T.y<mid-rad*.6?T.x*side:9})),edge=Math.max(cut,lowest+.014);
      // cut away: what lies inside the body, and under the arm everything above the line `edge` below the joint
      const f=p=>{const t=out(p).x*side;if(S.inner)return t-.16;if(t>edge+.03)return t-edge;return Math.max(t-edge,Math.min((touch(p)?.o??1)+.002,out(p).y-mid+rad*medial))};
      const parts=[[g,mine],...(S.inner?[]:seen.filter(x=>x!==m&&ON.test(x.name)).map(x=>[x.geometry,touching(x.geometry,g,mine,J,side)]))];
      for(const [G,ok] of parts)trimOff(G,J,f,ok,len);
      if(S.inner)continue;mine=stay(g,mine);
      // much finer cloth where the sleeve passes over from body to arm: between two points cloth is straight, and a change as quick as this one would show as a jagged line
      if(fine){finer(g,J,.17,fine,G=>{const M=stay(G,mine),P=P_(G),z=v=>{if(!M[v])return false;const t=out(place(P,v)).x*side;return t>edge+.001&&t<edge+Math.max(weld,weldTop,weldLow)+.012};return(a,b)=>z(a)&&z(b)});mine=stay(g,mine)}
      // the open edge that is left, near the shoulder
      const P=g.attributes.position,ix=g.index.array,first=new Map(),of=new Int32Array(P.count);for(let v=0;v<P.count;v++){const k=keyOf(P,v);of[v]=first.get(k)??(first.set(k,v),v)}
      const ok=v=>mine[v]&&place(P,v).length()<len*.62,edges=new Map();for(let i=0;i<ix.length;i+=3)for(let k=0;k<3;k++){const a=ix[i+k],b=ix[i+(k+1)%3],A=of[a],B=of[b];if(A===B||!ok(a)||!ok(b))continue;if(edges.has(`${B},${A}`))edges.set(`${B},${A}`,null);else if(edges.get(`${A},${B}`)!==null)edges.set(`${A},${B}`,[a,b])}
      const open=[...edges.values()].filter(Boolean);if(!open.length){told.push(`${m.name}${s} has no open edge`);continue}
      // 3: weld. Where the sleeve lies on the body its edge gets the shares of the body's cloth there, fading into the sleeve
      const rim=new Map([...new Set(open.flat().map(v=>of[v]))].map(v=>{const p=place(P,v),T=out(p),b=touch(p);const t=Math.abs(T.x*side-edge),o=b?b.o:1;return [v,{p,T,b,under:o<-.0005&&t<.012&&t<=Math.abs(o+.002)+.0003,far:o}]})),top=[...rim.values()].filter(r=>!r.under&&r.b&&r.far<.04).map(r=>({p:r.p,e:r.b.e})),ends=top.length;for(const [a,b] of open){const x=rim.get(of[a]),y=rim.get(of[b]);if(x.under||y.under||!x.b||!y.b||x.far>.04||y.far>.04)continue;const n=Math.ceil(x.p.distanceTo(y.p)/.002);for(let i=1;i<n;i++){const u=i/n,e=new Map();for(const [j,z] of x.b.e)e.set(j,z*(1-u));for(const [j,z] of y.b.e)e.set(j,(e.get(j)||0)+z*u);top.push({p:x.p.clone().lerp(y.p,u),e})}}const tg=near(top.map(r=>r.p),.02);
      const zs=[...rim.values()].filter(r=>r.under).map(r=>r.T.z),zc=(Math.min(...zs)+Math.max(...zs))/2,zh=(Math.max(...zs)-Math.min(...zs))/2;
      const welded=(G,sel)=>{const P=P_(G),todo=[];for(let v=0;v<P.count;v++){if(!sel(v))continue;const p=place(P,v);if(p.length()>.16)continue;const l=tg(p,Math.max(weld,weldTop,weldLow)*2,true),far_=by(out(p),weld,weldTop,weldLow);if(!l.length||l[0][1]>far_)continue;const d0=l[0][1];let s_=0,e=new Map();for(const [i,d] of l){const w=Math.exp(-(d-d0)/(.004+d0*.6));if(w<.01)break;s_+=w;for(const [j,z] of top[i].e)e.set(j,(e.get(j)||0)+z*w)}const u=1-smooth(d0,0,far_);if(u<.004)continue;const o=read(G,v),r=new Map();for(const [j,z] of o)r.set(j,z*(1-u));for(const [j,z] of e)r.set(j,(r.get(j)||0)+z/s_*u);todo.push([v,r])}for(const [v,r] of todo)give(G,v,r)};
      welded(g,v=>mine[v]);for(const [G,ok_] of parts.slice(1)){const now=stay(G,ok_);welded(G,v=>now[v])}
      // 4: new cloth from the edge onto the body. Both ends are fixed: one is the edge, the other lies on the body's surface and shares the bones as the body does there.
      //    Its way is drawn with the arm straight out, as a tailor would cut it: leaving the sleeve along the arm, arriving flat on chest, side or back. Then it is folded back to the hanging arm.
      const parts_=e=>{let a=0,b=0;for(const [j,z] of e)if(j===HA)b+=z;else if(arm.has(j))a+=z;return[a,b]},blend=e=>{const [a,b]=parts_(e),m=i=>a*M[i]+b*H[i],c=1-a-b;return new THREE.Matrix3().set(m(0)+c,m(3),m(6),m(1),m(4)+c,m(7),m(2),m(5),m(8)+c)},mixed=(e,f,u)=>{const r=new Map();for(const [j,z] of e)r.set(j,z*(1-u));for(const [j,z] of f)r.set(j,(r.get(j)||0)+z*u);return r};
      const posed=body.map(b=>b.x.clone().applyMatrix3(blend(b.e))),posedN=body.map(b=>b.n.clone().applyMatrix3(blend(b.e)).normalize()),pg=near(posed,.02),keepOut=(q,by)=>{const l=pg(q,.05);if(!l.length)return q;const d0=l[0][1],c=V(),n=V();let z=0;for(const [i,d] of l){const w=Math.exp(-(d-d0)/.005);if(w<.01)break;z+=w;c.addScaledVector(posed[i],w);n.addScaledVector(posedN[i],w)}c.divideScalar(z);n.normalize();const o=n.dot(ab_.subVectors(q,c));return o<by&&o>-.05?q.addScaledVector(n,by-o):q},ab_=V();
      const add={p:[],n:[],src:[],si:[],sw:[],q:[],m:[],e:[],low:[],L:[]},tri=[],made=new Map();
      const column=v=>{const c=of[v];if(made.has(c))return made.get(c);const {p,T,b,under}=rim.get(c),S0=read(g,v),c1=under?Math.sqrt(Math.max(0,1-((T.z-zc)/zh)**2)):0,list=[];
        const G=under?V(T.x+side*rad*sinks*c1,T.y,zc+(T.z-zc)*lerp(1,hide,c1)).applyQuaternion(turn.clone().invert()):p,l_=(under?touch(G):b)??{x:p.clone(),n:V(side,0,0),e:S0},L={...l_,x:l_.x.clone().addScaledVector(l_.n,-.002)},A=p.clone().applyMatrix3(blend(S0)),B=L.x.clone().applyMatrix3(blend(L.e)),way=B.clone().sub(A),far=way.length(),m1=way.clone().addScaledVector(L.n,-way.dot(L.n)).normalize().multiplyScalar(far).lerp(way,1-c1*bow);
        for(let r=0;r<=rings;r++){const e=r/rings,e2=e*e,e3=e2*e,q=V().addScaledVector(A,2*e3-3*e2+1).addScaledVector(way,e3-2*e2+e).addScaledVector(B,3*e2-2*e3).addScaledVector(m1,e3-e2);if(under&&r&&r<rings)keepOut(q,lift*c1*4*e*(1-e)-.002*e);const sh=mixed(S0,L.e,smooth(e,0,1)),X=blend(sh),x=q.clone().applyMatrix3(X.clone().invert());
          list.push(add.p.length);add.L.push(L.x);add.p.push(x.add(J));add.src.push(v);add.q.push(q);add.m.push(X);add.e.push(e);add.low.push(c1);const l=four(sh),n=l.reduce((a,b)=>a+b[1],0);add.si.push([0,1,2,3].map(i=>l[i]?.[0]??0));add.sw.push([0,1,2,3].map(i=>(l[i]?.[1]??0)/n));(add.b??=[]).push(L.n)}
        made.set(c,list);return list};
      let sewn=0;for(const [a,b] of open){const x=rim.get(of[a]),y=rim.get(of[b]);if(!x.under&&!y.under&&x.far<.003&&y.far<.003)continue;sewn++;const A=column(a),B=column(b);for(let r=0;r<rings;r++)tri.push([B[r],A[r],A[r+1]],[B[r],A[r+1],B[r+1]])}
      const N=add.p.map(()=>V()),ab=V(),ac=V(),own_=V();for(const [a,b,c] of tri){ab.subVectors(add.q[b],add.q[a]);ac.subVectors(add.q[c],add.q[a]);ab.cross(ac);for(const k of [a,b,c])N[k].add(ab)}
      N.forEach((n,i)=>{const X=add.m[i].clone();own_.fromBufferAttribute(g.attributes.normal,add.src[i]).applyMatrix3(X);if(n.lengthSq()<1e-14)n.copy(own_);n.normalize().lerp(own_.normalize(),1-smooth(add.e[i],0,.4)).applyMatrix3(X.invert()).normalize().lerp(add.b[i],smooth(add.e[i],.7,1)).normalize()});add.n=N;
      // where the new cloth lands on the body, as a line: how far down the side it reaches at each depth
      const land=[...made].filter(([c])=>rim.get(c).under).map(([,l])=>out(add.L[l[0]])).map(T=>[T.z,T.x*side]).sort((a,b)=>a[0]-b[0]),down_=z=>{if(land.length<2||z<=land[0][0]||z>=land.at(-1)[0])return edge;let i=1;while(land[i][0]<z)i++;const [a,b]=[land[i-1],land[i]];return lerp(a[1],b[1],(z-a[0])/Math.max(1e-6,b[0]-a[0]))},lz=land.length?[land[0][0],land.at(-1)[0]]:[0,0],lm=(lz[0]+lz[1])/2,lh=(lz[1]-lz[0])/2;
      if(S===main&&wall&&land.length>2)holes.push([J,grid,p=>{const T=out(p),t=T.x*side;return T.y>mid?1:Math.max(Math.abs(T.z-lm)-opening*lh,.015-t,t-down_(T.z)+.015)}]);
      // the body's wall that the hanging sleeve hides has no outline: raised, it would show as a dark spot in front of the new cloth
      if(S===main)for(const m of seen){const G=m.geometry,P=P_(G),F=G.userData.fresh,bare=G.userData.bare??=new Map();for(let v=0;v<P.count;v++){if(F?.has(v)||isSleeve(m,v))continue;const p=place(P,v);if(p.length()>.2)continue;const T=out(p),t=T.x*side,c=(1-smooth(Math.abs(T.z-zm)/deep,.9,1.05))*smooth(t,-.02,0)*(1-smooth(t,down_(T.z)-.012,down_(T.z)))*(1-smooth(T.y,mid+rad*.4,mid+rad*.7));if(c>.02){bare.set(v,1-c);(G.userData.fold??=new Set()).add(v)}}}
      const shy=g.userData.shy??=new Map();for(let v=0;v<P_(g).count;v++)if(mine[v]){const p=place(P_(g),v);if(p.length()>=.2)continue;const t=out(p).x*side;if(t<edge+rad*1.2)(g.userData.fold??=new Set()).add(v);const y=1-smooth(t,edge+Math.max(weld,weldTop,weldLow),edge+Math.max(weld,weldTop,weldLow)+.03);if(y>.01)shy.set(v,y)}const wide=add.p.map((_,i)=>line?smooth(add.low[i],.3,.7)*(1-smooth(add.e[i],.5,.85)):0);grow(g,add,tri,wide,debug);
      if(debug)console.info(`sewn ${m.name}${s} under the arm: ${[...rim.values()].filter(r=>r.under).length} points, depth ${(zc*100).toFixed(1)} +- ${(zh*100).toFixed(1)}, sleeve ${(zm*100).toFixed(1)} +- ${(deep*100).toFixed(1)}, height ${(mid*100).toFixed(1)} +- ${(rad*100).toFixed(1)}`);told.push(`${m.name}${s}: starts ${(lowest*100).toFixed(1)} cm below the joint, cut at ${(edge*100).toFixed(1)}, ${ends} edge points welded, ${sewn} of ${open.length} edges carried on`);
    }
  }
  // the wall of the body behind the new cloth is taken out, with its lining: unseen while the arm hangs, covered by the new cloth when it is up
  for(const [J,grid,f] of holes)for(const m of seen){const P=P_(m.geometry),n=P.count,F=m.geometry.userData.fresh,ok=new Uint8Array(n),x=V(),mine=own.get(m)?.map(a=>stay(m.geometry,a));for(let v=0;v<n;v++){if(F?.has(v)||mine?.some(a=>a[v]))continue;x.fromBufferAttribute(P,v).sub(J);if(x.length()<.2&&grid(x,.012).length)ok[v]=1}trimOff(m.geometry,J,f,ok,1)}
  if(debug)for(const l of looks)l.paint=v=>l.m.geometry.userData.fresh?.has(v)?[1,1,0]:own.get(l.m)?.some(a=>a[v])?[0,1,0]:/lining|coatin|sleevein/.test(l.m.name)?[0,1,1]:/shirt|body|skin/.test(l.m.name)?[1,.5,0]:ON.test(l.m.name)?[1,1,1]:[1,0,1];follow(all.filter(x=>x!==ink),sk,id,at);const HARD=/^(button|badge|gold|metal|gloss|strap|trim)/;for(const s of 'LR'){const lies=onto(seen.filter(m=>ON.test(m.name)||HARD.test(m.name)),seen.filter(m=>!ON.test(m.name)&&!/^(hood|toy|bow|button|badge|gold|metal|bag)/.test(m.name)),at['upperArm'+s],debug);stiff(seen.filter(m=>HARD.test(m.name)),at['upperArm'+s],lies)}rolling(all.filter(m=>m!==ink),sk,halves,at);
  if(elbow!==null&&elbow!==false)him.elbows=elbows(him,all,sk,read,give,elbow===true?3:elbow,{finer});
  if(hip){const l=hipsAsOne(him,all,sk,read,give,{finer,...(hip===true?{}:hip),tell:told}),legs=l.map(x=>x.m).filter(m=>!seen.includes(m));seen.push(...legs);const cloths=l.map(x=>x.m);for(const s of 'LR'){const J=at['upperLeg'+s],lies=onto(seen.filter(m=>ON.test(m.name)||HARD.test(m.name)),cloths,J,debug);stiff(seen.filter(m=>HARD.test(m.name)),J,lies)}}
  finish?.(seen);outline(ink,looks);if(ink&&behind)facing(ink,behind,debug==='k');if(insides)for(const m of seen)if(!ON.test(m.name))innerSide(m.geometry,m.geometry.userData.fold);console.info('sewn '+told.join(' | '));
}
const P_=g=>g.attributes.position,collect=(g,ok,f)=>{const l=[9];for(let v=0;v<P_(g).count;v++)if(ok(v))l.push(f(v));return l};
const read=(g,v)=>{const {skinIndex:I,skinWeight:W}=g.attributes,e=new Map();for(let k=0;k<4;k++){const w=W.getComponent(v,k);if(w>0){const j=I.getComponent(v,k);e.set(j,(e.get(j)||0)+w)}}return e};
// A point can go with four bones only. Dropping the fifth makes a jump wherever fourth and fifth change places; so what the fifth had is taken from all of them: that has no jumps.
const four=e=>{const l=[...e].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);if(l.length<5)return l;const z=l[4][1];return l.slice(0,4).map(([j,w])=>[j,w-z]).filter(x=>x[1]>0)};
function give(g,v,e){const {skinIndex:I,skinWeight:W}=g.attributes,l=four(e),s=l.reduce((a,b)=>a+b[1],0);for(let k=0;k<4;k++){I.setComponent(v,k,l[k]?.[0]??0);W.setComponent(v,k,(l[k]?.[1]??0)/s)}}
const shares=(g,arm)=>{const {skinIndex:I,skinWeight:W}=g.attributes;return v=>{let a=0;for(let k=0;k<4;k++)if(arm.has(I.getComponent(v,k)))a+=W.getComponent(v,k);return a}};
function keyOf(P,v){return Math.round(P.getX(v)*2e4)+','+Math.round(P.getY(v)*2e4)+','+Math.round(P.getZ(v)*2e4)}
// Shares with 65,535 steps instead of 255: with small triangles a step of 1/255 already shows as a bump.
function precise(g){const a=g.attributes.skinWeight;if(!(a.array instanceof Uint8Array))return;const b=new Uint16Array(a.array.length);for(let i=0;i<b.length;i++)b[i]=a.array[i]*257;g.setAttribute('skinWeight',new THREE.BufferAttribute(b,4,true))}
// Connected pieces of a mesh: every point gets the number of its piece.
function pieces(g){const P=P_(g),ix=g.index.array,first=new Map(),par=new Int32Array(P.count);for(let v=0;v<P.count;v++){const k=keyOf(P,v);par[v]=first.get(k)??(first.set(k,v),v)}const fd=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x]}return x};for(let i=0;i<ix.length;i+=3){const a=fd(ix[i]),b=fd(ix[i+1]);if(a!==b)par[b]=a;const c=fd(ix[i+2]),d=fd(ix[i]);if(c!==d)par[c]=d}return Int32Array.from(par,(_,v)=>fd(v))}
// The nearest points of a list, nearest first, looked up in cells.
function near(list,cell){const at=new Map(),c=x=>Math.floor(x/cell);list.forEach((p,i)=>{const k=`${c(p.x)},${c(p.y)},${c(p.z)}`;(at.get(k)??at.set(k,[]).get(k)).push(i)});return(x,reach,every)=>{const l=[],a=c(x.x),b=c(x.y),d=c(x.z),n=Math.ceil(reach/cell);for(let r=0;r<=n;r++){for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){if(Math.max(Math.abs(i),Math.abs(j),Math.abs(k))!==r)continue;for(const q of at.get(`${a+i},${b+j},${d+k}`)??[]){const e=list[q].distanceTo(x);if(e<reach)l.push([q,e])}}if(!every&&l.length&&r>=1&&Math.min(...l.map(z=>z[1]))<(r-1)*cell)break}return l.sort((p,q)=>p[1]-q[1])}}
// Points of a trimming (tape, seam) that lie on the sleeve.
function touching(G,g,mine,J,side){const P=P_(g),l=[];for(let v=0;v<P.count;v++)if(mine[v]&&P.getX(v)*side>0){const x=V().fromBufferAttribute(P,v);if(x.distanceTo(J)<.2)l.push(x)}const find=near(l,.01),A=P_(G),out=new Uint8Array(A.count);for(let v=0;v<A.count;v++){const x=V().fromBufferAttribute(A,v);if(x.distanceTo(J)<.2&&find(x,.008).length)out[v]=1}return out}
// New points made by cutting belong to the piece too.
function stay(g,mine){const n=P_(g).count,out=new Uint8Array(n);out.set(mine);for(const [v,a] of g.userData.from??[])if(v<n&&out[a])out[v]=1;return out}
// Cut away what lies on the far side of f, right through the triangles, so that the new edge is a smooth line.
function trimOff(g,J,f,mine,len){
  const P=P_(g),ix=g.index.array,F=new Float32Array(P.count).fill(NaN),val=v=>Number.isNaN(F[v])?F[v]=f(V().fromBufferAttribute(P,v).sub(J)):F[v],ours=v=>mine[v]&&V().fromBufferAttribute(P,v).sub(J).length()<len*.62;
  const keep=[],mix=[],cache=new Map(),between=(a,b)=>{const k=a<b?`${a},${b}`:`${b},${a}`;if(cache.has(k))return cache.get(k);const [i,j]=a<b?[a,b]:[b,a],u=val(i)/(val(i)-val(j));mix.push([i,j,u]);cache.set(k,P.count+mix.length-1);return P.count+mix.length-1};
  let did=false;for(let i=0;i<ix.length;i+=3){const t=[ix[i],ix[i+1],ix[i+2]];if(!t.every(ours)||t.every(v=>val(v)>=0)){keep.push(...t);continue}did=true;if(t.every(v=>val(v)<0))continue;const poly=[];for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3];if(val(a)>=0)poly.push(a);if(val(a)>=0!==val(b)>=0)poly.push(between(a,b))}for(let k=1;k+1<poly.length;k++)keep.push(poly[0],poly[k],poly[k+1])}
  if(!did)return;between_(g,mix);g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep),1));
}
// New points between two old ones: place, colours and sharing in between.
function between_(g,mix){
  const old=P_(g).count,from=g.userData.from??=[];for(const [name,a] of Object.entries(g.attributes)){const z=a.itemSize,arr=new a.array.constructor((old+mix.length)*z);arr.set(a.array.subarray(0,old*z));const b=new THREE.BufferAttribute(arr,z,a.normalized);if(name!=='skinIndex'&&name!=='skinWeight')mix.forEach(([i,j,u],n)=>{for(let k=0;k<z;k++)b.setComponent(old+n,k,name==='crease'?0:lerp(b.getComponent(i,k),b.getComponent(j,k),u))});g.setAttribute(name,b)}
  mix.forEach(([i,j,u],n)=>{const e=new Map();for(const [v,z] of [[i,1-u],[j,u]])for(const [q,w] of read(g,v))e.set(q,(e.get(q)||0)+w*z);give(g,old+n,e);from.push([old+n,i])});
}
// Finer cloth near a joint, without moving anything: edges longer than `size` get a point in the middle, three times over.
function finer(g,J,reach,size,pick){
  for(let round=0;round<3;round++){const P=P_(g),yes=pick(g),ix=g.index.array,keep=[],mix=[],cache=new Map(),a_=V(),b_=V(),long=(a,b)=>{const k=a<b?`${a},${b}`:`${b},${a}`;if(cache.has(k))return cache.get(k);a_.fromBufferAttribute(P,a);b_.fromBufferAttribute(P,b);let r=-1;if(a_.distanceTo(b_)>size&&a_.add(b_).multiplyScalar(.5).distanceTo(J)<reach&&yes(a,b)){r=P.count+mix.length;mix.push(a<b?[a,b,.5]:[b,a,.5])}cache.set(k,r);return r};
    for(let i=0;i<ix.length;i+=3){const a=ix[i],b=ix[i+1],c=ix[i+2],x=long(a,b),y=long(b,c),z=long(c,a),n=(x>=0)+(y>=0)+(z>=0);
      if(!n)keep.push(a,b,c);else if(n===3)keep.push(a,x,z,x,b,y,z,y,c,x,y,z);
      else if(n===1){if(x>=0)keep.push(a,x,c,x,b,c);else if(y>=0)keep.push(a,b,y,a,y,c);else keep.push(a,b,z,z,b,c)}
      else if(x<0)keep.push(a,b,y,a,y,z,z,y,c);else if(y<0)keep.push(a,x,z,x,b,c,x,c,z);else keep.push(x,b,y,a,x,y,a,y,c)}
    if(!mix.length)return;between_(g,mix);g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep),1))}
}
// Hood, straps, badges: what lies right on cloth or skin that goes with the collar bone goes with it too.
let HOODFAR=.07;
function follow(all,sk,id,at){
  const MAIN=/^(jacket|coat|body|skin|shirt|blouse|dress|gown|knit)$/;
  for(const s of 'LR'){const C=id('shoulder'+s),A=id('upperArm'+s),J=at['upperArm'+s],base=[];
    for(const m of all){if(!m.visible||!MAIN.test(m.name))continue;const {position:P,skinIndex:I,skinWeight:W}=m.geometry.attributes;for(let v=0;v<P.count;v++){const x=V().fromBufferAttribute(P,v);if(x.distanceTo(J)>.17)continue;let c=0,a=0;for(let k=0;k<4;k++){const j=I.getComponent(v,k),w=W.getComponent(v,k);if(j===C)c+=w;if(j===A)a+=w}if(a<.35)base.push([x,Math.min(1,c+a)])}}
    for(const m of all){if(!m.visible||MAIN.test(m.name)||/^(hair|inner|slit|plain|braid|scalp|face|ear|wing|halo|ink|sleeve|sleevein|coatin|lining|through|flat|flow)/.test(m.name))continue;const g=m.geometry,{position:P,skinIndex:I,skinWeight:W}=g.attributes,want=new Map(),first=new Map(),of=[],loose=/^(hood|collar|cape)/.test(m.name);      // a hood stands off the jacket: it is lifted by what rises under it

      for(let v=0;v<P.count;v++){const k=keyOf(P,v);of[v]=first.get(k)??(first.set(k,v),v)}
      for(const v of first.values()){const x=V().fromBufferAttribute(P,v);if(x.distanceTo(J)>.2)continue;let a=0,b=0,near=1e9;for(const [y,c] of base){const d=y.distanceTo(x);if(d<near)near=d;const w=Math.exp(-d/(loose?.012:.006));a+=w*c;b+=w}want.set(v,b>0?a/b*(1-smooth(near,...(loose?[.02,HOODFAR]:[.008,.03]))):0)}
      if(![...want.values()].some(x=>x>.03))continue;
      const by=new Map(),ix=g.index.array;for(let i=0;i<ix.length;i+=3)for(let k=0;k<3;k++){const a=of[ix[i+k]],b=of[ix[i+(k+1)%3]];if(a===b||!want.has(a)||!want.has(b))continue;(by.get(a)??by.set(a,new Set()).get(a)).add(b);(by.get(b)??by.set(b,new Set()).get(b)).add(a)}
      let cur=want;for(let r=0;r<10;r++){const next=new Map();for(const [v,x] of cur){let a=x,n=1;for(const o of by.get(v)??[]){a+=cur.get(o);n++}next.set(v,a/n)}cur=next}
      for(let v=0;v<P.count;v++){const to=cur.get(of[v]);if(!to)continue;const e=read(g,v),own=(e.get(C)||0)+(e.get(A)||0);if(own>.5||e.get(A)>.2||to<=own+.01)continue;const f=(1-to)/(1-own),l=new Map([...e].filter(([j])=>j!==C&&j!==A).map(([j,w])=>[j,w*f]));l.set(C,to);give(g,v,l)}}}
}
// Seams, tapes and strokes lie on cloth: each of their points takes its shares from the very place of the cloth's surface under it, so that it neither sinks in nor waves.
function onto(strips,cloths,J,debug,reach_=.005){
  const tris=[],cells=new Map(),size=.012,c=x=>Math.floor(x/size),A=V(),B=V(),C=V(),x=V(),q=V(),tri=new THREE.Triangle(),bar=V();
  for(const m of cloths){const g=m.geometry,P=P_(g),ix=g.index.array;for(let i=0;i<ix.length;i+=3){const t=[ix[i],ix[i+1],ix[i+2]];A.fromBufferAttribute(P,t[0]);if(A.distanceTo(J)>.2)continue;B.fromBufferAttribute(P,t[1]);C.fromBufferAttribute(P,t[2]);const n=tris.length;tris.push([g,t,A.clone(),B.clone(),C.clone()]);
    for(let a=c(Math.min(A.x,B.x,C.x));a<=c(Math.max(A.x,B.x,C.x));a++)for(let b=c(Math.min(A.y,B.y,C.y));b<=c(Math.max(A.y,B.y,C.y));b++)for(let d=c(Math.min(A.z,B.z,C.z));d<=c(Math.max(A.z,B.z,C.z));d++){const k=`${a},${b},${d}`;(cells.get(k)??cells.set(k,[]).get(k)).push(n)}}}
  // One line lies on one piece of cloth, also where sleeve and body touch: the piece that most of its points lie on. Else it would be pulled apart as soon as the arm goes up.
  const roots=new Map(),kind=t=>{const [g,[a]]=tris[t];return g.userData.fresh?.has(a)?'':g.uuid+(roots.get(g)??roots.set(g,pieces(g)).get(g))[a]};
  const near=(p,far,only)=>{let best=far,hit=null;const had=new Set(),r=Math.ceil(far/size);for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++)for(const t of cells.get(`${c(p.x)+i},${c(p.y)+j},${c(p.z)+k}`)??[]){if(had.has(t))continue;had.add(t);if(only!==undefined&&kind(t)!==only)continue;const [,,a,b,d]=tris[t];tri.set(a,b,d);tri.closestPointToPoint(p,q);const f=q.distanceTo(p);if(f<best){best=f;tri.getBarycoord(q,bar);hit=[t,bar.x,bar.y,bar.z]}}return hit};
  let n=0;const lies=new Map();for(const m of strips){const g=m.geometry,P=P_(g),root=pieces(g),by=new Map(),todo=[];for(let v=0;v<P.count;v++){x.fromBufferAttribute(P,v);if(x.distanceTo(J)>.18)continue;const hit=near(x,reach_);if(hit)(by.get(root[v])??by.set(root[v],[]).get(root[v])).push([v,hit])}
    for(const [r,list] of by){const votes=new Map();for(const [,h] of list){const k=kind(h[0]);votes.set(k,(votes.get(k)||0)+1)}const most=[...votes].sort((a,b)=>b[1]-a[1])[0][0],short=list.length<400;
      for(const [v,h] of list){let hit=h;if(short&&votes.size>1&&kind(h[0])!==most){x.fromBufferAttribute(P,v);hit=near(x,.016,most);if(!hit)continue}const [G,t]=tris[hit[0]],e=new Map();for(let k=0;k<3;k++)for(const [j,w] of read(G,t[k]))e.set(j,(e.get(j)||0)+w*Math.max(0,hit[k+1]));todo.push([v,e])}}
    for(const [v,e] of todo)give(g,v,e);lies.set(m,new Set(todo.map(z=>z[0])));n+=todo.length}
  if(debug)console.info('sewn on: '+n+' points of seams take their shares from the cloth under them');return lies;
}
// Small hard things on the clothes, buckles, straps, buttons: one that is shorter than 7 cm keeps its shape, so all its points share the bones alike.
// Those that touch each other, as a strap and its buckle or the strokes of a badge, belong together and share the bones alike too. They stand off the cloth a little, for cloth under them still bends.
let GROUPS=[];
function stiff(all,J,lies,most=.07,touch=.006,whole=.13,off=.0012){
  const list=[],x=V(),y=V();for(const m of all){const g=m.geometry,P=P_(g),root=pieces(g),by=new Map();for(let v=0;v<P.count;v++){x.fromBufferAttribute(P,v);const o=by.get(root[v])??by.set(root[v],{m,g,P,box:new THREE.Box3(),pts:[]}).get(root[v]);o.box.expandByPoint(x);o.pts.push(v)}
    for(const o of by.values()){o.box.getSize(x);if(Math.max(x.x,x.y,x.z)<=most&&o.box.distanceToPoint(J)<=.2)list.push(o)}}
  const up=list.map((_,i)=>i),top=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},few=o=>{const k=Math.max(1,Math.floor(o.pts.length/150));return o.pts.filter((_,i)=>i%k===0)},some=list.map(few);
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){if(top(i)===top(j)||!list[i].box.clone().expandByScalar(touch).intersectsBox(list[j].box))continue;
    let near=false;for(const v of some[i]){x.fromBufferAttribute(list[i].P,v);for(const w of some[j])if(y.fromBufferAttribute(list[j].P,w).distanceTo(x)<touch){near=true;break}if(near)break}if(near)up[top(i)]=top(j)}
  const groups=new Map();list.forEach((o,i)=>(groups.get(top(i))??groups.set(top(i),[]).get(top(i))).push(o));
  for(const G of groups.values()){const box=G.reduce((b,o)=>b.union(o.box),new THREE.Box3());box.getSize(x);for(const part of Math.max(x.x,x.y,x.z)<=whole?[G]:G.map(o=>[o])){
      const pts=part.flatMap(o=>o.pts.map(v=>[o,v])),on=pts.filter(([o,v])=>lies.get(o.m)?.has(v)),from=on.length?on:pts,e=new Map();for(const [o,v] of from)for(const [j,w] of read(o.g,v))e.set(j,(e.get(j)||0)+w/from.length);
      const out=V();for(const [o,v] of on)out.add(x.fromBufferAttribute(o.g.attributes.normal,v));if(on.length&&out.lengthSq()>1e-6){out.setLength(off);for(const [o,v] of pts){x.fromBufferAttribute(o.P,v).add(out);o.P.setXYZ(v,x.x,x.y,x.z)}}
      for(const [o,v] of pts)give(o.g,v,e);const mid_=V();for(const [o,v] of pts)mid_.add(x.fromBufferAttribute(o.P,v));GROUPS.push({pts:pts.map(([o,v])=>[o.m,v]),mid:mid_.divideScalar(pts.length)})}}
}
// What the outline knows of each piece of cloth: its colour, its width, how far back it lies. It is one mesh with a copy of every piece, in their order.
function inks(all,ink){const out=[];let o=0;if(!ink)return out;const A=ink.geometry.attributes;for(const m of all){if(m===ink||!m.userData.look?.line)continue;const n=P_(m.geometry).count;out.push({m,color:[A.color.getX(o),A.color.getY(o),A.color.getZ(o)],width:A.width.getX(o),back:A.back?.getX(o)??0});o+=n}if(o!==P_(ink.geometry).count)console.info('sewn OUTLINE DOES NOT FIT',o,P_(ink.geometry).count);return out}
// Raised, a sleeve lets us look at the inner side of its cloth here and there. Without this the outline would show there as a dark spot: the same triangles once more, facing inwards.
function innerSide(g,fold){
  if(!fold?.size&&!g.userData.fresh)return;const F=g.userData.fresh,ix=g.index.array,on=v=>fold?.has(v)||F?.has(v),more=[];for(let i=0;i<ix.length;i+=3)if(on(ix[i])&&on(ix[i+1])&&on(ix[i+2]))more.push(ix[i],ix[i+2],ix[i+1]);
  const out=new Uint32Array(ix.length+more.length);out.set(ix);out.set(more,ix.length);g.setIndex(new THREE.BufferAttribute(out,1));
}
// The outline is a second, slightly larger skin of which only the faces that look away are drawn. Where cloth folds over, such a face can lie in front of the cloth, as a dark spot.
// So wherever the cloth's own direction looks at the viewer, the outline is set back behind the cloth. Its place on the picture and its width stay the same.
function facing(ink,by,show){
  const m=ink.material,before=m.onBeforeCompile,key=m.customProgramCacheKey();m.onBeforeCompile=(s,r)=>{before.call(m,s,r);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float shy;').replace('#include <project_vertex>',`#include <project_vertex>
      { vec3 eye = projectionMatrix[3][3] == 1.0 ? vec3(0.0, 0.0, 1.0) : normalize(-mvPosition.xyz); float k = -dot(normalize(transformedNormal), eye);      // three.js turns the direction round for a material that draws the far side
        float off = k > 0.0 ? k * width * 2.0 + (${by.toFixed(4)} + shy * 0.02) * smoothstep(0.0, 0.2, k) : shy * 0.02 * smoothstep(0.2, 0.6, -k);      // shy: cloth that folds when the arm goes up; there also what looks away for good keeps behind
        if (off > 0.0) { vec4 far = projectionMatrix * vec4(mvPosition.xyz - eye * off, 1.0); gl_Position.z = far.z / far.w * gl_Position.w; } }`);if(show){s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying float vK;').replace('float off =','vK = k; float off =');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vK;').replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor = vec4(vK > 0.0 ? vec3(1.0, 0.0, vK) : vec3(0.0, 1.0, -vK), 1.0);')}};
  m.customProgramCacheKey=()=>key+', behind '+by+(show||'');m.needsUpdate=true;
}
// The outline is made anew from the finished cloth, so that both have the same points and move alike.
function outline(ink,looks){
  if(!ink)return;const g=ink.geometry,L=looks.filter(x=>x.m.visible),N=L.reduce((a,x)=>a+P_(x.m.geometry).count,0),pos=new Float32Array(N*3),nor=new Float32Array(N*3),col=new Float32Array(N*3),wid=new Float32Array(N),bak=new Float32Array(N),shy=new Float32Array(N),si=new Uint8Array(N*4),sw=new Uint16Array(N*4),ix=[],more=['fix'].filter(k=>L.some(x=>x.m.geometry.attributes[k])).map(k=>[k,2,new Float32Array(N*2)]);let o=0;
  for(const {m,color,width,back,paint} of L){const G=m.geometry,A=G.attributes,n=A.position.count,F0=G.userData.fresh,B0=G.userData.bare,F=F0||B0?{get:v=>B0?.has(v)?B0.get(v):F0?.get(v)}:null;pos.set(A.position.array,o*3);nor.set(A.normal.array,o*3);si.set(A.skinIndex.array,o*4);sw.set(A.skinWeight.array,o*4);for(const [k,z,a] of more)if(A[k])a.set(A[k].array,o*z);
    for(let v=0;v<n;v++){col.set(paint?.(v)??color,(o+v)*3);wid[o+v]=width*(F?.get(v)??1);bak[o+v]=back;shy[o+v]=G.userData.shy?.get(v)??0}
    const i=G.index.array;for(let k=0;k<i.length;k+=3)if(!F||[0,1,2].some(z=>(F.get(i[k+z])??1)>.02))ix.push(i[k]+o,i[k+1]+o,i[k+2]+o);o+=n}
  const set=(k,a,z,u)=>g.setAttribute(k,new THREE.BufferAttribute(a,z,u));set('position',pos,3);set('normal',nor,3);set('color',col,3);set('width',wid,1);set('shy',shy,1);if(g.attributes.back)set('back',bak,1);set('skinIndex',si,4);set('skinWeight',sw,4,true);for(const [k,z,a] of more)set(k,a,z);g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix),1));
}
function grow(g,add,tri,wide,debug){const old=P_(g).count,n=add.p.length,F=g.userData.fresh??=new Map();for(const [name,a] of Object.entries(g.attributes)){const z=a.itemSize,arr=new a.array.constructor((old+n)*z);arr.set(a.array.subarray(0,old*z));const b=new THREE.BufferAttribute(arr,z,a.normalized);for(let i=0;i<n;i++)for(let k=0;k<z;k++)b.setComponent(old+i,k,name==='position'?add.p[i].getComponent(k):name==='normal'?add.n[i].getComponent(k):name==='skinIndex'?add.si[i][k]:name==='skinWeight'?add.sw[i][k]:name==='crease'?0:name==='color'&&debug?[1,.1,.1][k]??1:a.getComponent(add.src[i],k));g.setAttribute(name,b)}
  const I=g.index.array,out=new Uint32Array(I.length+tri.length*3);out.set(I);for(let i=0;i<n;i++)F.set(old+i,wide[i]);tri.flat().forEach((v,i)=>out[I.length+i]=v+old);g.setIndex(new THREE.BufferAttribute(out,1))}

// The corrective shape. With the arm right up, cloth at the shoulder lies in small knots, because every point only knows its own bones.
// So once, when a model loads, the arm is raised, and round every point its neighbourhood is laid over the same neighbourhood at rest, as one stiff piece, turned and moved as well as it fits (known from film as "delta mush").
// What a point has to move for that is kept with it, and in every picture added as far as the arm is raised. Nothing changes with the arm hanging.
function calm(him,api,seen,{calm:r=.03,key=[140,5],tailor=75,far=[.12,.165],cell=.005,rounds=1,calmOnly=null,calmTop=[-.1,.35],calmMax=.03}={}){
  const {bones,at}=him.motion.rig,sk=seen[0].skeleton,was=sk.bones.map(b=>[b.position.clone(),b.quaternion.clone()]),chest=bones.chest,ci=sk.bones.indexOf(chest);
  const pose=(e,f)=>{for(const b of sk.bones)b.quaternion.identity();for(const s of 'LR'){const J=at['upperArm'+s],side=Math.sign(J.x),d=V(side*Math.sin(e*D)*Math.cos(f*D),-Math.cos(e*D),Math.sin(e*D)*Math.sin(f*D));bones['upperArm'+s].quaternion.setFromUnitVectors(bones['lowerArm'+s].position.clone().normalize(),d)}api.after();
    const c=new THREE.Matrix4().multiplyMatrices(chest.matrixWorld,sk.boneInverses[ci]).invert();return sk.bones.map((b,i)=>new THREE.Matrix4().multiplyMatrices(c,b.matrixWorld).multiply(sk.boneInverses[i]))};
  const up=pose(...key),out=pose(tailor,10);sk.bones.forEach((b,i)=>{b.position.copy(was[i][0]);b.quaternion.copy(was[i][1])});him.motion.rig.group.updateMatrixWorld(true);
  const mix=(e,M)=>{const m=new Array(16).fill(0);for(const [j,w] of e){const x=M[j].elements;for(let k=0;k<16;k++)m[k]+=w*x[k]}return new THREE.Matrix4().fromArray(m)},LAYER=/^(lining|coatin|sleevein|gold|button|badge|bow|hood|bag|strap|toy|metal|gloss|trim)/;
  for(const s of 'LR'){
    const J=at['upperArm'+s],side=Math.sign(J.x),arm=new Set();sk.bones.forEach((b,i)=>{for(let x=b;x;x=x.parent)if(x===bones['upperArm'+s])arm.add(i)});sk.bones.forEach((b,i)=>{if(b.name==='upperArm'+s+'_half')arm.add(i)});const turn=Q().setFromRotationMatrix(up[sk.bones.indexOf(bones['upperArm'+s])]);
    const info=new Map(),of=(m,v)=>{let l=info.get(m);if(!l)info.set(m,l=new Map());let i=l.get(v);if(!i){const g=m.geometry,e=read(g,v),p=V().fromBufferAttribute(P_(g),v),n=V().fromBufferAttribute(g.attributes.normal,v),U=mix(e,up),T=mix(e,out);let a=0;for(const [j,w] of e)if(arm.has(j))a+=w;l.set(v,i={p,n,U,x:p.clone().applyMatrix4(U),t:p.clone().applyMatrix4(T),tn:n.clone().transformDirection(T),a})}return i};
    // the outer cloth as grains, one to a cell of 5 mm, each with its area
    const cells=new Map(),A=V(),B=V(),C=V(),q=V();for(const m of seen){if(ON.test(m.name)||LAYER.test(m.name))continue;const g=m.geometry,P=P_(g),ix=g.index.array;for(let i=0;i<ix.length;i+=3){const t=[ix[i],ix[i+1],ix[i+2]];A.fromBufferAttribute(P,t[0]);if(A.distanceTo(J)>.24)continue;B.fromBufferAttribute(P,t[1]);C.fromBufferAttribute(P,t[2]);const area=q.crossVectors(B.clone().sub(A),C.clone().sub(A)).length()/6;if(area<1e-12)continue;
        for(const v of t){const f=of(m,v),n=f.tn,ax=Math.abs(n.x)>Math.abs(n.y)?(Math.abs(n.x)>Math.abs(n.z)?0:2):(Math.abs(n.y)>Math.abs(n.z)?1:2),k=[f.t.x,f.t.y,f.t.z].map(z=>Math.floor(z/cell)).join()+','+(n.getComponent(ax)>0?ax+3:ax);let c=cells.get(k);if(!c)cells.set(k,c={w:0,p:V(),x:V(),t:V(),n:V(),a:0});c.w+=area;c.p.addScaledVector(f.p,area);c.x.addScaledVector(f.x,area);c.t.addScaledVector(f.t,area);c.n.addScaledVector(n,area);c.a+=f.a*area}}}
    let grains=[...cells.values()];for(const c of grains){for(const k of ['p','x','t'])c[k].divideScalar(c.w);c.n.normalize();c.a/=c.w}
    {const all_=near(grains.map(c=>c.t),.012),d=V();const hid=grains.map(b=>all_(b.t,.05,true).some(([i])=>{const c=grains[i];if(c===b||c.n.dot(b.n)<.4)return false;d.subVectors(c.t,b.t);const h=d.dot(b.n);return h>.004&&d.lengthSq()-h*h<1.2e-4}));grains=grains.filter((_,i)=>!hid[i])}
    if(!grains.length)continue;const find=near(grains.map(c=>c.t),r),cut=r*2.2;
    for(const c of grains)c.l=find(c.t,cut,true).map(([i,d])=>{const o=grains[i],w=o.w*Math.exp(-((d/r)**2))*Math.max(0,o.n.dot(c.n));return [o,w]}).filter(z=>z[1]>0);
    const a_=V(),b_=V(),w_=V(),dq=Q();for(let round=0;round<rounds;round++){for(const c of grains){const P=V(),X=V();let z=0,sh=0;for(const [o,w] of c.l){P.addScaledVector(o.p,w);X.addScaledVector(o.x,w);sh+=o.a*w;z+=w}P.divideScalar(z);X.divideScalar(z);const M=new Float64Array(9);for(const [o,w] of c.l){a_.subVectors(o.x,X);b_.subVectors(o.p,P);const l=[b_.x,b_.y,b_.z];for(let k=0;k<3;k++){M[k*3]+=w*a_.x*l[k];M[k*3+1]+=w*a_.y*l[k];M[k*3+2]+=w*a_.z*l[k]}}
        const R=c.R?.clone()??Q().slerp(turn,sh/z),e=V();for(let it=0;it<24;it++){w_.set(0,0,0);let dot=0;for(let k=0;k<3;k++){e.set(k===0?1:0,k===1?1:0,k===2?1:0).applyQuaternion(R);a_.set(M[k*3],M[k*3+1],M[k*3+2]);dot+=e.dot(a_);w_.add(b_.crossVectors(e,a_))}w_.divideScalar(Math.abs(dot)+1e-12);const an=w_.length();if(an<1e-5)break;R.premultiply(dq.setFromAxisAngle(w_.divideScalar(an),an)).normalize()}
        c.P=P;c.X=X;c.R=R}
      for(const c of grains)c.x=c.p.clone().sub(c.P).applyQuaternion(c.R).add(c.X)}
    // every point of cloth and trimming near the shoulder: where the grains beside it say it should be
    const look=near(grains.map(c=>c.t),.006),HARD=/^(button|badge|gold|metal|gloss|strap|trim)/;let most=0,sum=0,count=0;
    for(const m of seen){if(/^(hood|toy|bow|bag)/.test(m.name)||calmOnly&&!new RegExp(calmOnly).test(m.name))continue;const g=m.geometry,P=P_(g),fix=g.attributes.fix?.array??new Float32Array(P.count*4),fixn=g.attributes.fixn?.array??new Float32Array(P.count*3),x=V(),todo=[];
      for(let v=0;v<P.count;v++){x.fromBufferAttribute(P,v);const d=x.distanceTo(J);if(d>=far[1]||x.x*side<=0)continue;const f=of(m,v),l=look(f.t,.016,true);if(!l.length)continue;const d0=l[0][1],y=V(),n=V();let z=0;for(const [i,e] of l){const w=Math.exp(-(((e-d0*.0)/.005)**2))+1e-9;const c=grains[i];z+=w;y.addScaledVector(a_.copy(f.p).sub(c.P).applyQuaternion(c.R).add(c.X),w);n.addScaledVector(b_.copy(f.n).applyQuaternion(c.R),w)}y.divideScalar(z);n.normalize();
        const ty=f.t.y-J.y,tz=f.t.z-J.z,on=(1-smooth(d,far[0],far[1]))*smooth(x.x*side,.005,.035)*(1-smooth(d0,.010,.016))*smooth(ty/Math.max(.01,Math.hypot(ty,tz)),...calmTop);if(on<.002)continue;todo.push([v,f,y.sub(f.x).multiplyScalar(on),n,on])}
      if(HARD.test(m.name)&&todo.length){const root=pieces(g),by=new Map();for(const z of todo){const o=by.get(root[z[0]])??by.set(root[z[0]],{c:V(),n:0}).get(root[z[0]]);o.c.add(z[2]);o.n++}for(const z of todo){const o=by.get(root[z[0]]);z[2]=o.c.clone().divideScalar(o.n);z[4]=0}}
      for(const [v,f,c,n,on] of todo){const X=new THREE.Matrix3().setFromMatrix4(f.U),Xt=X.clone().transpose(),S=new THREE.Matrix3().multiplyMatrices(Xt,X);S.elements[0]+=.02;S.elements[4]+=.02;S.elements[8]+=.02;const inv=S.invert().multiply(Xt);const len=c.length();most=Math.max(most,len);sum+=len;count++;if(len>calmMax)c.setLength(calmMax);
        const now=f.n.clone().applyMatrix3(X),l0=now.length();c.applyMatrix3(inv);n.multiplyScalar(l0).sub(now).multiplyScalar(on).applyMatrix3(inv);fix.set([c.x,c.y,c.z,side<0?-1:1],v*4);fixn.set([n.x,n.y,n.z],v*3)}
      if(todo.length){g.setAttribute('fix',new THREE.BufferAttribute(fix,4));g.setAttribute('fixn',new THREE.BufferAttribute(fixn,3))}}
    console.info(`sewn calm ${s}: ${grains.length} grains, ${count} points, mean ${(sum/Math.max(1,count)*1000).toFixed(1)} mm, most ${(most*1000).toFixed(1)} mm`);
  }
}
// The flesh that was computed beforehand (cook.mjs): one small picture of numbers for the whole person. Every point knows its row in it (one for each of up to two joints), 0 = none.
const ACROSS=256;
// a row: for each set of numbers where the point goes (3), then for each how its light turns (3), then the joint's number and how folded the cloth is there
function worn(him,seen,data){
  const dv=new DataView(data),n=dv.getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,n)).replace(/\0+$/,''));let o=4+n;const total=head.joints.reduce((a,j)=>a+j.n,0),rank=Math.max(...head.joints.map(j=>j.rank)),row=6*rank+2,wide=Math.ceil(row/4),tex=new Float32Array(ACROSS*wide*Math.ceil(total/ACROSS)*4),slots=seen.map(m=>new Float32Array(m.geometry.attributes.position.count*2)),bent={value:new Float32Array(head.joints.length*rank)},drives=[];let slot=0;
  seen.forEach((m,i)=>{const w=head.meshes[i];if(!w||w[0]!==m.name||w[1]!==m.geometry.attributes.position.count)throw new Error(`flesh was computed for another model: ${m.name} ${m.geometry.attributes.position.count} instead of ${w}`)});
  head.joints.forEach((j,k)=>{const sm=new Uint32Array(data,o,j.n);o+=j.n*4;const sv=new Uint32Array(data,o,j.n);o+=j.n*4;const sp=new Float32Array(data,o,j.n*3*j.rank);o+=j.n*12*j.rank;const sn=new Float32Array(data,o,j.n*3*j.rank);o+=j.n*12*j.rank;const sh=new Float32Array(data,o,j.n);o+=j.n*4;
    for(let i=0;i<j.n;i++,slot++){const a=slots[sm[i]],v=sv[i]*2;a[a[v]?v+1:v]=slot+1;const q=slot*wide*4;for(let c=0;c<3*j.rank;c++){tex[q+c]=sp[i*3*j.rank+c];tex[q+3*rank+c]=sn[i*3*j.rank+c]}tex[q+6*rank]=k;tex[q+6*rank+1]=sh[i]}
    drives.push([j.name,j.side,weigher(him,j.name,j.side,j.dirs,j.C),new Array(j.rank).fill(0)])});
  seen.forEach((m,i)=>m.geometry.setAttribute('fix',new THREE.BufferAttribute(slots[i],2)));const map=new THREE.DataTexture(tex,ACROSS*wide,tex.length/4/(ACROSS*wide),THREE.RGBAFormat,THREE.FloatType);map.needsUpdate=true;const d=V();
  const move=()=>drives.forEach(([name,s,w,c],k)=>{w(pointing(him,name,s,d),c);for(let r=0;r<rank;r++)bent.value[k*rank+r]=c[r]??0});
  // for checks: what a point is moved, as the graphics card does it
  const added=(a,v,out)=>{out.set(0,0,0);for(let u=0;u<2;u++){const f=a.getComponent(v,u);if(f<.5)continue;const q=(f-1)*wide*4,b=tex[q+6*rank]*rank;for(let r=0;r<rank;r++){const w=bent.value[b+r];out.x+=tex[q+r*3]*w;out.y+=tex[q+r*3+1]*w;out.z+=tex[q+r*3+2]*w}}return out};
  return {map,bent,move,added,total,rank,wide,joints:head.joints.length};
}
// In every picture: what is known for the key poses is added before the bones are, as far as the limb points that way
function fleshed(him,w){
  const {rank,wide}=w,n=w.joints*rank,at=i=>`t${i>>2}.${'xyzw'[i&3]}`,sum=from=>Array.from({length:rank},(_,r)=>`b${r} * vec3(${at(from+r*3)}, ${at(from+r*3+1)}, ${at(from+r*3+2)})`).join(' + ');
  const code=`attribute vec2 fix; uniform highp sampler2D flesh; uniform float bent[${n}];
void swell(float f, inout vec3 p, inout vec3 d, inout float h){ if (f < 0.5) return; int i = int(f - 0.5); ivec2 a = ivec2((i % ${ACROSS}) * ${wide}, i / ${ACROSS}); ${Array.from({length:wide},(_,i)=>`vec4 t${i} = texelFetch(flesh, a + ivec2(${i}, 0), 0);`).join(' ')}
  int j = int(${at(6*rank)} + 0.5) * ${rank}; float ${Array.from({length:rank},(_,r)=>`b${r} = bent[j + ${r}]`).join(', ')}; h = max(h, ${at(6*rank+1)}); p += ${sum(0)}; d += ${sum(3*rank)}; }`;
  him.motion.rig.group.traverse(m=>{if(!m.isSkinnedMesh||!m.geometry.attributes.fix)return;const t=m.material,before=t.onBeforeCompile,key=t.customProgramCacheKey;
    t.onBeforeCompile=(s,r)=>{before.call(t,s,r);s.uniforms.flesh={value:w.map};s.uniforms.bent=w.bent;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+code).replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec3 fleshP = vec3(0.0); float fold = 0.0; { vec3 d = vec3(0.0); swell(fix.x, fleshP, d, fold); swell(fix.y, fleshP, d, fold); objectNormal += d; fold *= smoothstep(0.004, 0.012, length(fleshP)); }').replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed += fleshP;').replace('if (off > 0.0) {','off = max(off, fold * 0.02); if (off > 0.0) {')};      // in creases the outline keeps behind the cloth
    t.customProgramCacheKey=()=>key.call(t)+', flesh '+n+' '+rank;t.needsUpdate=true});
}
