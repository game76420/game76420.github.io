'use strict';
/* 3D Pinball: Space Cadet — HTML 重製 Step4
   圖像/牆壁幾何/音效皆抽自原版 PINBALL.DAT（見 README）。
   物理座標：x 向左為正（與畫面鏡像，原版 DAT 座標），y 向下（朝擋板）為正。
   投影公式由 bumper 圓心 vs sprite 中心擬合（透視分母）。
   Step2 物理依 EXE 反編譯核對（audit_physics_exe.md / audit_physics_dat.md）：
   重力 25*sin(0.5)=11.986（table 屬性305，建構子 0x101a5ab）、線性阻力 0.2
   （屬性701，力場 0x10173e7，含 x 隨機抖動）、最大速度 60（0x1015642，
   球半徑*200）、碰撞公式 0x1017883（301=切向保留、302=彈性、401=boost
   閾值、402=boost 量）、swept TOI 最多 10 次/幀（0x1014a68）、
   flipper 等角速度 30.4/15.2 rad/s（804=0.04s/805=0.08s，狀態機 0x101bf98）。 */
const DATA = (typeof window !== 'undefined' && window.PINBALL_DATA) || null;
function proj(x,y,z){
  z=z===undefined?BALL_R:z;
  const y1=-0.913545*y+0.406737*z+3.791398;
  const z1=-0.406737*y-0.913545*z+24.675402;
  return [Math.trunc(x*-400.000702/z1+183), Math.trunc(y1*-400.000702/z1+238)];
}
function projDepth(x,y,z){
  z=z===undefined?BALL_R:z;
  const y1=-0.913545*y+0.406737*z+3.791398;
  const z1=-0.406737*y-0.913545*z+24.675402;
  return Math.hypot(x,y1,z1);
}
const BALL_R = 0.3;                    // DAT ball 屬性500
const GRAV = 25*Math.sin(0.5);         // ≈11.986，DAT table 305: 25*sin(0.5)
let gravScale=1.25; // 手感倍率（1.0=原版），說明畫面可調
const DRAG = 0.2;                      // DAT 屬性701，EXE 0x10173e7
const MAXV = 60;                       // BALL_R*200，EXE 0x1015642
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const len=(x,y)=>Math.hypot(x,y);

/* kicker 參數組（DAT cat400）：[401 觸發閾值, 402 boost]
   EXE 核心函式 0x1017883：impact>=401 時 vel += normal*402 */
const KICKERS={99:[5,15],337:[Infinity,35],339:[Infinity,35],341:[Infinity,35],
  343:[Infinity,35],371:[2.5,17],404:[2.5,12],431:[3,5],441:[3,5],468:[1,18],
  504:[Infinity,55],509:[Infinity,45],511:[Infinity,35],513:[Infinity,35]};

/* ---------- 從 DAT 資料建碰撞世界 ---------- */
function buildWorld(data){
  const segs=[], circles=[], sensors=[], ramps=[];
  const byName={};
  for(const o of data.objects) byName[o.name]=o;
  const maskOf=o=>{
    const v=o.pairs['602'];
    if(!v||!v.length) return 1;
    let m=0; for(const x of v) m|=1<<x; return m;
  };
  for(const o of data.objects){
    const name=o.name||'';
    const mask=maskOf(o);
    const matIdx=(o.pairs['300']||[])[0];
    const mat=matIdx!==undefined?data.materials[matIdx]:null;
    let tang=mat?mat[0]:0.95, rest=mat?mat[1]:0.6;
    const kick=KICKERS[(o.pairs['400']||[])[0]]||[Infinity,0];
    if(name==='drain'||name==='demo') continue;
    if(name.startsWith('lite')) continue;
    if(name==='ramp'||name==='s_ramp9'){
      const a1300=o.attrs.find(a=>a[0]===1300);
      const facets=[];
      if(a1300){
        const n=a1300[1];
        for(let i=0;i<n;i++){
          const b=2+i*13, f=a1300.slice(b,b+13);
          facets.push({plane:[f[0],f[1],f[2]],
            verts:[[f[3],f[4]],[f[5],f[6]],[f[7],f[8]]],
            force:[Math.cos(f[10])*Math.sin(f[9])*25,Math.sin(f[10])*Math.sin(f[9])*25]});
        }
      }
      const segOf=id=>{const a=o.attrs.find(x=>x[0]===id);
        return a?[[a[a.length-5],a[a.length-4]],[a[a.length-3],a[a.length-2]]]:null;};
      const portals=[], trigger=segOf(1303);
      if(name==='ramp'){
        portals.push({seg:segOf(1301),masks:[1,2]});
        portals.push({seg:segOf(1302),masks:[2,4],exit:true});
      }else{
        portals.push({seg:segOf(1302),masks:[1,2]});
        portals.push({seg:segOf(1301),masks:[2,1],exit:true});
      }
      ramps.push({name,facets,portals,trigger,triggerMask:name==='ramp'?4:1,obj:o});
      continue;
    }
    if(o.circle){
      if(name.startsWith('a_kout')){
        const a305=(o.attrs.find(a=>a[0]===305)||[])[1]||32;
        const a306=(o.attrs.find(a=>a[0]===306)||[])[1]||0;
        sensors.push({kind:name==='a_kout1'?'gravity':'kickout',name,
          x:o.circle.x,y:o.circle.y,
          r:o.circle.r,
          capR:a306*o.circle.r,force:a305,mask,obj:o});
        continue;
      }
      if(name==='ramp_hole'){
        sensors.push({kind:'hole',name,x:o.circle.x,y:o.circle.y,r:o.circle.r,
          capR:0.1*o.circle.r,force:10,mask,obj:o});
        continue;
      }
      circles.push({kind:name.startsWith('a_bump')?'bumper':'post',name,
        x:o.circle.x,y:o.circle.y,r:o.circle.r,tang,rest,c:kick[0],d:kick[1],mask,obj:o});
      continue;
    }
    if(!o.poly) continue;
    const pts=o.poly;
    if(name.startsWith('a_roll')){
      sensors.push({kind:'rollover',name,poly:pts,mask,obj:o}); continue;
    }
    if(name.startsWith('s_trip')){
      const dx=pts[1][0]-pts[0][0], dy=pts[1][1]-pts[0][1], L=len(dx,dy)||1;
      sensors.push({kind:'trip',name,a:pts[0],b:pts[1],passDir:[-dy/L,dx/L],mask,obj:o}); continue;
    }
    if(name.startsWith('v_sink')){
      const c=(o.attrs.find(a=>a[0]===601)||[]);
      sensors.push({kind:'sink',name,a:pts[0],b:pts[1],ex:c[1],ey:c[2],mask,obj:o}); continue;
    }
    if(name.startsWith('a_flag')){
      sensors.push({kind:'flag',name,a:pts[0],b:pts[1],mask,obj:o}); continue;
    }
    if(name.startsWith('a_kick')){
      sensors.push({kind:'kickback',name,a:pts[0],b:pts[1],mask,obj:o});
      // TKickback 實體牆：有向邊迎面擋落下球，踢出上行穿過；材質503
      segs.push({kind:'kickbackwall',name,a:pts[0],b:pts[1],tang:0.7,rest:0.2,
        c:Infinity,d:0,mask,obj:o,segIdx:0});
      continue;
    }
    let kind='wall';
    if(name.startsWith('a_targ')) kind='target';
    else if(name.startsWith('v_rebo')) kind='rebound';
    else if(name.startsWith('s_onewy')) kind='oneway';
    else if(name.startsWith('v_gate')) kind='gate';
    else if(name==='plunger'){ kind='plunger'; tang=0.5; rest=0.5; }
    else if(name==='table'){ tang=0.95; rest=0.6; } // TTableLayer groupIndex=-1 預設材質
    { const n=pts.length-1, closed=n>1&&pts[0][0]===pts[n][0]&&pts[0][1]===pts[n][1];
      for(let i=closed?0:1;i<n;i++){
        const prev=pts[(i-1+n)%n], cur=pts[i], next=pts[i+1];
        const v1=[cur[0]-prev[0],cur[1]-prev[1]], v2=[next[0]-cur[0],next[1]-cur[1]];
        if(v1[0]*v2[1]-v1[1]*v2[0]>0)
          circles.push({kind:(kind==='wall'?'post':kind),name,x:cur[0],y:cur[1],r:0.0003,
            tang,rest,c:kick[0],d:kick[1],mask,obj:o});
      } }
    for(let i=0;i<pts.length-1;i++){
      const a=pts[i], b=pts[i+1];
      const seg={kind,name,a,b,tang,rest,c:kick[0],d:kick[1],
        mask,obj:o,segIdx:i};
      // 坡道層(mask2)牆在原版為有向邊；雙側膠囊會擋死坡道，故不碰撞、靠面片場力導引
      if(kind==='plunger') seg.front=[0,-1];
      if(kind==='oneway'){
        const dx=b[0]-a[0], dy=b[1]-a[1], L=len(dx,dy)||1;
        seg.passDir=[dy/L,-dx/L];
        seg.front=seg.passDir;
      }
      segs.push(seg);
    }
  }
  return {segs,circles,sensors,ramps,byName,tilt:false,
          disabledNames:new Set(),gateArmed:{L:true,R:true},blockerOn:false};
}

/* ---------- 幾何工具 ---------- */
function closestOnSeg(px,py,a,b){
  const dx=b[0]-a[0], dy=b[1]-a[1];
  const t=clamp(((px-a[0])*dx+(py-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
  return [a[0]+dx*t, a[1]+dy*t, t];
}
function segCross(p1,p2,a,b){
  const d1=(b[0]-a[0])*(p1[1]-a[1])-(b[1]-a[1])*(p1[0]-a[0]);
  const d2=(b[0]-a[0])*(p2[1]-a[1])-(b[1]-a[1])*(p2[0]-a[0]);
  const d3=(p2[0]-p1[0])*(a[1]-p1[1])-(p2[1]-p1[1])*(a[0]-p1[0]);
  const d4=(p2[0]-p1[0])*(b[1]-p1[1])-(p2[1]-p1[1])*(b[0]-p1[0]);
  return ((d1>0)!==(d2>0)) && ((d3>0)!==(d4>0));
}
function pointInPoly(x,y,poly){
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const xi=poly[i][0],yi=poly[i][1],xj=poly[j][0],yj=poly[j][1];
    if(((yi>y)!==(yj>y)) && x < (xj-xi)*(y-yi)/(yj-yi)+xi) inside=!inside;
  }
  return inside;
}
/* ray（p + v*t）vs 圓（c, R）：回傳最早 t>=0 與法線，approach 才算 */
function rayCircle(px,py,vx,vy,cx,cy,R){
  const ox=px-cx, oy=py-cy;
  const a=vx*vx+vy*vy; if(a<1e-12) return null;
  const b=2*(ox*vx+oy*vy), c=ox*ox+oy*oy-R*R;
  if(c<0){ // 已在圓內：穿透，接近中才回 t=0
    const d=len(ox,oy); if(d<1e-9) return null;
    const nx=ox/d, ny=oy/d;
    if(vx*nx+vy*ny<0) return {t:0,nx,ny,pen:R-d};
    return null;
  }
  const disc=b*b-4*a*c; if(disc<0) return null;
  const t=(-b-Math.sqrt(disc))/(2*a);
  if(t<0) return null;
  const hx=px+vx*t-cx, hy=py+vy*t-cy, d=len(hx,hy)||1;
  return {t,nx:hx/d,ny:hy/d};
}
/* ray vs 膠囊線段（a-b，半徑 R） */
function rayCapsule(px,py,vx,vy,a,b,R){
  let best=null;
  // 端點圓
  for(const e of [a,b]){
    const h=rayCircle(px,py,vx,vy,e[0],e[1],R);
    if(h&&(!best||h.t<best.t)) best=h;
  }
  // 兩側偏移線
  const dx=b[0]-a[0], dy=b[1]-a[1], L=len(dx,dy);
  if(L>1e-9){
    const nx=-dy/L, ny=dx/L;
    for(const s of [1,-1]){
      const ax=a[0]+nx*R*s, ay=a[1]+ny*R*s;
      const denom=vx*dy-vy*dx;
      if(Math.abs(denom)<1e-12) continue;
      const t=((ax-px)*dy-(ay-py)*dx)/denom;
      const u=((ax-px)*vy-(ay-py)*vx)/denom;
      if(t>=0&&u>=0&&u<=1){
        const hnx=nx*s, hny=ny*s;
        if(vx*hnx+vy*hny<0&&(!best||t<best.t)) best={t,nx:hnx,ny:hny};
      }
    }
    // 已穿透膠囊且接近中
    const [cx,cy]=closestOnSeg(px,py,a,b);
    let ox=px-cx, oy=py-cy; const d=len(ox,oy);
    if(d<R&&d>1e-9){
      ox/=d; oy/=d;
      if(vx*ox+vy*oy<0&&(!best||best.t>0)) best={t:0,nx:ox,ny:oy,pen:R-d};
    }
  }
  return best;
}

/* 原版有向偏移邊：線段沿 PerpendicularC=(dy,-dx)/L 偏移球半徑，
   只迎面命中（maths::ray_intersect_line / TLine::Offset） */
function rayDirectedSeg(px,py,vx,vy,a,b,R){
  const dx=b[0]-a[0], dy=b[1]-a[1], L=len(dx,dy);
  if(L<1e-9) return null;
  const nx=dy/L, ny=-dx/L; // PerpendicularC
  if(vx*nx+vy*ny>=0) return null; // 背面穿過
  const ax=a[0]+nx*R, ay=a[1]+ny*R;
  const denom=vx*dy-vy*dx;
  if(Math.abs(denom)<1e-12) return null;
  const t=((ax-px)*dy-(ay-py)*dx)/denom;
  const u=((ax-px)*vy-(ay-py)*vx)/denom;
  if(t>=-0.002/Math.max(1,len(vx,vy))&&u>=0&&u<=1) return {t:Math.max(0,t),nx,ny};
  // 已穿透偏移線且在段內：推出
  const [cx,cy,tpar]=closestOnSeg(px,py,a,b);
  const side=(px-cx)*nx+(py-cy)*ny;
  if(tpar>0&&tpar<1&&side<R&&side>0) return {t:0,nx,ny,pen:R-side};
  return null;
}
/* EXE 碰撞核心 0x1017883：dir/speed 模型
   vn=-(dir·n); tangent=dir+n*vn; dir=normalize(tangent*b + n*vn*a);
   impact=vn*speed; speed-=(1-a)*impact; impact>=c 時 vel=dir*speed+n*d */
function applyCollision(ball,nx,ny,a,b,c,d,tilt,resting){
  const speed=len(ball.vx,ball.vy);
  if(speed<1e-9){
    if(c<=0&&d>0&&!tilt){ ball.vx=nx*d; ball.vy=ny*d; }
    return 0;
  }
  const dirx=ball.vx/speed, diry=ball.vy/speed;
  const vn=-(dirx*nx+diry*ny);
  if(vn<=0){ // 分離中：原版仍扣速，且 rebound 達 threshold 仍給 boost (maths.cpp:258-284)
    const rebound=Math.abs(vn)*speed;
    const ns=Math.max(0,speed-(1-a)*rebound);
    ball.vx=dirx*ns; ball.vy=diry*ns;
    if(rebound>=c&&d>0&&!tilt){ ball.vx+=nx*d; ball.vy+=ny*d; }
    return 0;
  }
  const tx=dirx+nx*vn, ty=diry+ny*vn;
  let ndx=tx*b+nx*vn*a, ndy=ty*b+ny*vn*a;
  const nl=len(ndx,ndy)||1; ndx/=nl; ndy/=nl;
  const impact=vn*speed;
  let ns=Math.max(0,speed-(1-a)*impact);
  let vx=ndx*ns, vy=ndy*ns;
  if(impact>=c&&d>0&&!tilt){ vx+=nx*d; vy+=ny*d; }
  ball.vx=vx; ball.vy=vy;
  return impact;
}
function clampSpeed(ball){
  const sp=len(ball.vx,ball.vy);
  if(sp>MAXV){ ball.vx*=MAXV/sp; ball.vy*=MAXV/sp; }
}

/* flipper 角度（等角速度，804=0.04s 舉起 / 805=0.08s 放下） */
function flipperAngleAt(f,dt){
  if(!f.omega) return f.angle;
  const target=f.targetAngle!==undefined?f.targetAngle:f.angle;
  const next=f.angle+f.omega*dt;
  return f.omega>0?Math.min(next,target):Math.max(next,target);
}
function flipperCapsule(f,angle){
  const tipx=f.px+Math.cos(angle)*f.length, tipy=f.py+Math.sin(angle)*f.length;
  return {a:[f.px,f.py],b:[tipx,tipy]};
}

/* ---------- 物理步進：力場一次 + swept TOI 迴圈（EXE 0x1014a68） ---------- */
function stepBall(ball,world,flippers,events,dt){ ball.now=world.now||0;
  ball.boostedThisStep=false; const hitFlippers=new Set(); if(ball.flipperCd>0)ball.flipperCd--;
  ball.px=ball.x; ball.py=ball.y;
  ball.path=[[ball.x,ball.y]];
  // 力場加速度（EXE 0x10173e7）：重力 - 線性阻力 + x 隨機抖動
  if(dt>0.01&&len(ball.vx,ball.vy)<0.8) dt=0.01; // 原版慢球截斷
  const sp0=len(ball.vx,ball.vy);
  const ax=-ball.vx*DRAG+(Math.random()-0.5)*sp0*DRAG+(ball.extraAx||0);
  const ay=GRAV*gravScale-ball.vy*DRAG+(ball.extraAy||0);
  ball.extraAx=0; ball.extraAy=0;
  ball.vx+=ax*dt; ball.vy+=ay*dt;
  clampSpeed(ball); // MAXV 只在力積分後截斷
  let remaining=dt, elapsed=0;
  for(let iter=0;iter<10&&remaining>1e-6;iter++){
    let best=null;
    // 線段
    const bmask=ball.mask||1;
    for(const s of world.segs){
      if(!(s.mask&bmask)) continue;
      if(world.disabledNames&&world.disabledNames.has(s.name)) continue;
      if(s.kind==='gate'){ // 武裝=閘門放行不碰撞；解除武裝=牆
        const side=s.name==='v_gate1'?'L':'R';
        if(world.gateArmed&&world.gateArmed[side]) continue;
      }
      if(s.name==='v_bloc1'&&!world.blockerOn) continue;
      if(s.front&&(ball.vx*s.front[0]+ball.vy*s.front[1])>=0) continue; // 單側邊背面穿過
      const h=s.name==='table'
        ? rayDirectedSeg(ball.x,ball.y,ball.vx,ball.vy,s.b,s.a,0)
        : rayDirectedSeg(ball.x,ball.y,ball.vx,ball.vy,s.a,s.b,BALL_R);
      if(h&&h.t<=remaining&&(!best||h.t<best.t)) best={...h,seg:s};
    }
    // 圓
    for(const c of world.circles){
      if(!(c.mask&bmask)) continue;
      if(world.disabledNames&&world.disabledNames.has(c.name)) continue;
      if(c.name==='v_bloc1'&&!world.blockerOn) continue;
      const h=rayCircle(ball.x,ball.y,ball.vx,ball.vy,c.x,c.y,BALL_R+c.r);
      if(h&&c.kind==='bumper'&&world.bumperLockUntil&&world.bumperLockUntil[c.name]>(ball.now||0)) h.d=0;
      if(h&&h.t<=remaining&&(!best||h.t<best.t)) best={...h,circle:c};
    }
    // 擋板：靜止膠囊 raycast + 擺動掃掠逐步檢查（EXE 步長約 0.00464s）
    for(const f of flippers){
      if(bmask!==1) continue;
      // 錐形膠囊分段近似（半徑 r0→r1 線性），避免尖端半徑高估卡球
      const cap0=flipperCapsule(f,flipperAngleAt(f,elapsed));
      // LineA/LineB 有向邊（TFlipperEdge）：正面 pivot->tip、背面 tip->pivot
      for(const [fi,[a,b]] of [[cap0.a,cap0.b],[cap0.b,cap0.a]].entries()){
        const h=rayDirectedSeg(ball.x,ball.y,ball.vx,ball.vy,a,b,BALL_R+0.25);
        if(h&&h.t<=remaining&&(!best||h.t<best.t)){
          const hx=ball.x+ball.vx*h.t, hy=ball.y+ball.vy*h.t;
          const [cx,cy]=closestOnSeg(hx,hy,cap0.a,cap0.b);
          const crossF=(cap0.b[0]-cap0.a[0])*(hy-cap0.a[1])-(cap0.b[1]-cap0.a[1])*(hx-cap0.a[0]);
          best={...h,flipper:f,face:(crossF>=0)===(f.side==='L')?0:1,contactDist:len(hx-f.px,hy-f.py),
            surfDot:(()=>{const svx=-f.omega*(cy-f.py),svy=f.omega*(cx-f.px);
              const sl=len(svx,svy);return sl>0?(svx*h.nx+svy*h.ny)/sl:0;})()};
        }
      }
      for(const [ex,ey,er] of [[cap0.a[0],cap0.a[1],f.r0],[cap0.b[0],cap0.b[1],f.r1]]){
        const h=rayCircle(ball.x,ball.y,ball.vx,ball.vy,ex,ey,BALL_R+er);
        if(h&&h.t<=remaining&&(!best||h.t<best.t)){
          const hx=ball.x+ball.vx*h.t, hy=ball.y+ball.vy*h.t;
          const cross=(cap0.b[0]-cap0.a[0])*(hy-cap0.a[1])-(cap0.b[1]-cap0.a[1])*(hx-cap0.a[0]);
          best={...h,flipper:f,face:(cross>=0)===(f.side==='L')?0:1,contactDist:len(hx-f.px,hy-f.py)}; }
      }
      if(f.omega){
        const stepT=0.00464;
        for(let tt=stepT;tt<=remaining+stepT;tt+=stepT){
          const tHit=Math.min(tt,remaining);
          const ang=flipperAngleAt(f,elapsed+tHit);
          const cap=flipperCapsule(f,ang);
          const bx=ball.x+ball.vx*tHit, by=ball.y+ball.vy*tHit;
          const [cx,cy,tpar]=closestOnSeg(bx,by,cap.a,cap.b);
          const r=f.r0+(f.r1-f.r0)*tpar;
          let ox=bx-cx, oy=by-cy; const d=len(ox,oy);
          if(d<BALL_R+r&&d>1e-9){
            ox/=d; oy/=d;
            // 表面速度方向與法線同向（擋板掃向球）或球接近中
            const svx=-f.omega*(cy-f.py), svy=f.omega*(cx-f.px);
            if(svx*ox+svy*oy>0||ball.vx*ox+ball.vy*oy<0){
              if(!best||tHit<best.t){ const cross=(cap.b[0]-cap.a[0])*(by-cap.a[1])-(cap.b[1]-cap.a[1])*(bx-cap.a[0]);
                best={t:tHit,nx:ox,ny:oy,flipper:f,face:(cross>=0)===(f.side==='L')?0:1,
                contactDist:len(bx-f.px,by-f.py),surfDot:len(svx,svy)>0?(svx*ox+svy*oy)/len(svx,svy):0}; }
              break;
            }
          }
          if(tt>remaining) break;
        }
      }
    }
    if(!best){
      ball.x+=ball.vx*remaining; ball.y+=ball.vy*remaining;
      remaining=0; break;
    }
    if(best.t===0&&iter>=3){ remaining=0; break; } // ref pb.cpp:460 distance<=0 停住，不穿牆
    ball.x+=ball.vx*best.t; ball.y+=ball.vy*best.t;
    elapsed+=best.t; remaining-=best.t;
    if(best.pen){ ball.x+=best.nx*best.pen; ball.y+=best.ny*best.pen; }
    ball.x+=best.nx*0.0005; ball.y+=best.ny*0.0005;
    ball.path.push([ball.x,ball.y]);
    let impact=0;
    if(best.seg){
      const s=best.seg;
      impact=applyCollision(ball,best.nx,best.ny,s.rest,s.tang,s.c,s.d,world.tilt,best.t===0);
      if(events&&impact>0.2) events.push({type:'hit',kind:s.kind,name:s.name,speed:impact,x:ball.x,y:ball.y,obj:s.obj});
    }else if(best.circle){
      const c=best.circle;
      impact=applyCollision(ball,best.nx,best.ny,c.rest,c.tang,c.c,best.d!==undefined?best.d:c.d,world.tilt,best.t===0);
      if(c.kind==='bumper'&&impact>c.c){ world.bumperLockUntil=world.bumperLockUntil||{};
        if(!(world.bumperLockUntil[c.name]>(ball.now||0)))
          world.bumperLockUntil[c.name]=(ball.now||0)+0.1; } // 鎖定期間不延長
      if(events&&c.kind==='bumper'&&impact>0.2) events.push({type:'bumper',name:c.name,speed:impact,x:ball.x,y:ball.y,obj:c.obj});
      else if(events&&impact>0.2) events.push({type:'hit',kind:c.kind,name:c.name,speed:impact,x:ball.x,y:ball.y,obj:c.obj});
    }else if(best.flipper){
      const f=best.flipper;
      // 材質354 切向0.5/彈性0.75；boost=803*max(0,面法線·法線)*|omega|*r/DistanceDiv
      const distDiv=f.length+BALL_R+f.r1;
      let d=0,c=Infinity,restF=0.75;
      const r=best.contactDist||0;
      if(f.omega&&r*r>1.01*(f.r0+BALL_R)*(f.r0+BALL_R)){
        let surf=best.surfDot;
      if(surf===undefined){ const svx=-f.omega*(ball.y-f.py),svy=f.omega*(ball.x-f.px);
        const sl=len(svx,svy); surf=sl>0?Math.max(0,(svx*best.nx+svy*best.ny)/sl):0; }
        if(surf>0){ // 原版無 boost 抑制 (TFlipperEdge)
          d=0.9*surf*Math.max(Math.abs(f.omega),Math.abs(f.up-f.rest)/0.08)*r/distDiv; // MoveSpeed 固定值
          if(d>0){ c=-1; ball.boostedThisStep=true; }
        }
      }
      // front/back: face0=pivot->tip 正面；retract 時正面翻轉 (TFlipperEdge)
      const retracting=f.omega!==0&&((f.side==='L')===(f.omega<0));
      const front=best.face===undefined?true:((best.face===0)!==retracting);
      if(!front){ d=0; c=Infinity; }
      if(f.omega&&d===0&&!front&&r>0.614) restF=0.75*Math.max(0,1-r/distDiv); // r>0.614才衰減 (TFlipperEdge.cpp:188) // 背面衰減；正面弱命中不衰減
      impact=applyCollision(ball,best.nx,best.ny,restF,0.5,c,d,world.tilt,false);
      // 原版無 flipperCd 抑制：掃掠中可多次 boost
      if(events&&impact>0.2) events.push({type:'flipperHit',side:f.side,speed:impact});
    }
  }
  ball.path.push([ball.x,ball.y]);
}
if(typeof module!=='undefined' && module.exports){
  module.exports={buildWorld,stepBall,proj,projDepth,closestOnSeg,segCross,pointInPoly,
    applyCollision,flipperAngleAt,BALL_R,GRAV,MAXV};
}

/* ================= 遊戲本體（瀏覽器） ================= */
if(typeof document!=='undefined'){
const canvas=document.getElementById('game');
let ctx=canvas.getContext('2d');
let _mobileLayout=false;
function _checkMobile(){ const m=(typeof matchMedia==='function'&&(matchMedia('(pointer:coarse)').matches||matchMedia('(max-width:900px)').matches))||(typeof innerWidth==='number'&&innerWidth<=900);
  if(m!==_mobileLayout){ _mobileLayout=m; canvas.width=m?365:568; canvas.height=470; } }
_checkMobile();
const _off=document.createElement?document.createElement('canvas'):canvas; _off.width=568; _off.height=470;

ctx.imageSmoothingEnabled=false;
if(!DATA){ const ov=document.getElementById('overlay');
  if(ov){ ov.hidden=false; ov.textContent='資料載入失敗：data.js 缺失或損壞'; }
  throw new Error('PINBALL_DATA missing'); }
const world=buildWorld(DATA);
const byName=world.byName;
/* 圖片載入 */
const images={};
function loadImg(key,src){ const im=new Image(); im.src=src; images[key]=im; return im; }
loadImg('table','assets/table.png'); loadImg('background','assets/background.png');
const spriteImgs={};
for(const o of DATA.objects){
  for(const st of (o.states||[])){
    if(st && !spriteImgs[st.g]) spriteImgs[st.g]=loadImg('g'+st.g,'assets/g'+st.g+'.png');
  }
  if(o.bmp && !spriteImgs[o.bmp.g]) spriteImgs[o.bmp.g]=loadImg('g'+o.bmp.g,'assets/g'+o.bmp.g+'.png');
}
for(const l of DATA.lights){ if(l.bmp&&!spriteImgs[l.bmp.g]) spriteImgs[l.bmp.g]=loadImg('g'+l.bmp.g,'assets/g'+l.bmp.g+'.png'); }
const digitSprites=[5,6,7,8,9,10,11,12,13,14].map(g=>{ if(!spriteImgs[g]) spriteImgs[g]=loadImg('g'+g,'assets/g'+g+'.png'); return g; });
const ballSprites=[108,109,110,111,112,113,114].map(g=>{
  // 球圖 base64 內嵌：file:// 下外部圖會污染畫布，getImageData 會丟例外
  const embedded=(window.PINBALL_BALL_SPRITES||{})[g];
  spriteImgs[g]=loadImg('g'+g,embedded||('assets/g'+g+'.png')); return g; });

/* ---------- 音效 ---------- */
let audioCtx=null, soundOn=true, musicOn=true, _master=null, audioUnlocked=false, soundVol=0.8, musicVol=0.42;
try{ const _set=JSON.parse(localStorage.getItem('pinball_settings')||'null');
  if(_set){ soundOn=_set.sound!==false; musicOn=_set.music!==false;
    if(typeof _set.soundVol==='number') soundVol=clamp(_set.soundVol,0,1);
    if(typeof _set.musicVol==='number') musicVol=clamp(_set.musicVol,0,1);
    if(typeof _set.gravScale==='number') gravScale=clamp(_set.gravScale,0.8,1.8); } }catch(e){}
function saveSettings(){ try{localStorage.setItem('pinball_settings',
  JSON.stringify({sound:soundOn,music:musicOn,soundVol,musicVol,gravScale}));}catch(e){} }
function masterGain(){ if(!_master){ _master=audioCtx.createGain(); _master.gain.value=soundVol;
  const comp=audioCtx.createDynamicsCompressor(); _master.connect(comp); comp.connect(audioCtx.destination);} return _master; }
const soundBuffers={};
let soundsPreloaded=false;
function preloadSounds(){
  if(soundsPreloaded||!audioCtx) return; soundsPreloaded=true;
  for(const g of Object.keys(DATA.sounds)) loadSound(g);
}
function ensureAudio(){
  if(!audioCtx){ try{ audioCtx=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} }
  if(audioCtx && audioCtx.state!=='running') audioCtx.resume().catch(()=>{});
  if(_master&&!(typeof G!=='undefined'&&G&&G.paused)) _master.gain.value=soundVol; // 防靜音卡住
  preloadSounds();
  return audioCtx;
}
const soundPromises={};
function loadSound(groupIdx){
  if(soundPromises[groupIdx]) return soundPromises[groupIdx];
  soundPromises[groupIdx]=loadSoundInner(groupIdx);
  return soundPromises[groupIdx];
}
async function loadSoundInner(groupIdx){
  if(soundBuffers[groupIdx]!==undefined) return soundBuffers[groupIdx];
  const fn=DATA.sounds[groupIdx];
  if(!fn||fn==='...'){ soundBuffers[groupIdx]=null; return null; }
  try{
    // 音效 base64 內嵌（assets_data.js），file:// 本地開啟也能播（fetch 會被擋）
    const FALLBACK={19:'sound1.wav',49:'sound29.wav',58:'sound28.wav',59:'sound34.wav'}; // 缺檔替代（語境最近）
    let b64=(window.PINBALL_SOUNDS||{})[fn.toLowerCase()];
    if(!b64&&FALLBACK[groupIdx]){ console.warn('missing sound',groupIdx,fn,'->',FALLBACK[groupIdx]);
      b64=(window.PINBALL_SOUNDS||{})[FALLBACK[groupIdx]]; }
    if(!b64) throw 0;
    const bin=atob(b64), bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
    const buf=await ensureAudio().decodeAudioData(bytes.buffer);
    soundBuffers[groupIdx]=buf; return buf;
  }catch(e){ soundBuffers[groupIdx]=null; return null; }
}
const activeVoices=[]; // 原版 8 聲道，滿時偷最舊
function playSound(groupIdx,vol,delay){
  if(!soundOn||!audioUnlocked) return; // 未互動前不排隊，避免解鎖瞬間爆音
  ensureAudio(); if(!audioCtx) return;
  loadSound(groupIdx).then(buf=>{
    if(!buf||!soundOn) return;
    while(activeVoices.length>=8){ const old=activeVoices.shift(); try{old.stop();}catch(e){} }
    const src=audioCtx.createBufferSource(); src.buffer=buf;
    const g=audioCtx.createGain(); g.gain.value=vol===undefined?0.9:vol;
    src.connect(g); g.connect(masterGain());
    src.onended=()=>{ const i=activeVoices.indexOf(src); if(i>=0)activeVoices.splice(i,1); };
    activeVoices.push(src); src.start(audioCtx.currentTime+(delay||0));
  });
}
function stopAllSounds(){ for(const src of activeVoices.splice(0)) try{src.stop();}catch(e){} }
/* 物件音效：pairs 1100=擊中、1101=離開、304/406=事件（DAT 交叉引用） */
function objSound(obj,key){
  if(!obj) return;
  const v=(obj.pairs[key]||[])[0];
  if(v!==undefined) playSound(v,0.85);
}

/* ---------- MIDI 音樂（簡易合成，原版 pinball.mid） ---------- */
/* 背景音樂：原版 PINBALL.MID 即時合成（WebAudio）。
   聲道：1=Synth Bass(38) 2=Xylophone(11) 3=Muted Guitar(28) 9=Drums。
   音量/聲像/殘響取 MIDI CC7/CC10/CC91。舊 music.mp3 渲染音色錯誤已停用。 */
const Music={
  playing:false,notes:null,duration:528,idx:0,loopStart:0,timer:null,
  bus:null,verb:null,noiseBuf:null,
  track:0,
  ensureNotes(){
    const want=(typeof G!=='undefined'&&G&&G.ftMode)?(this.track||1):0;
    if(this.notes&&this.loadedTrack===want) return true;
    const b64=want===1?window.PINBALL_TABA1:want===2?window.PINBALL_TABA2:window.PINBALL_MIDI;
    if(!b64) return false;
    this.loadedTrack=want;
    const bin=atob(b64), buf=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) buf[i]=bin.charCodeAt(i);
    this.notes=parseMidi(buf);
    this.duration=this.notes.duration||528;
    return this.notes.length>0;
  },
  makeBus(){
    const ctx=audioCtx;
    this.bus=ctx.createGain(); this.bus.gain.value=musicVol;
    const comp=ctx.createDynamicsCompressor();
    comp.threshold.value=-18; comp.ratio.value=4;
    this.bus.connect(comp); comp.connect(masterGain());
    // 殘響：指數衰減噪聲脈衝
    const len=Math.floor(ctx.sampleRate*1.6);
    const imp=ctx.createBuffer(2,len,ctx.sampleRate);
    for(let c=0;c<2;c++){ const d=imp.getChannelData(c);
      for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6); }
    this.verb=ctx.createConvolver(); this.verb.buffer=imp;
    const vg=ctx.createGain(); vg.gain.value=0.5;
    this.verb.connect(vg); vg.connect(this.bus);
    const nlen=ctx.sampleRate;
    this.noiseBuf=ctx.createBuffer(1,nlen,ctx.sampleRate);
    const nd=this.noiseBuf.getChannelData(0);
    for(let i=0;i<nlen;i++) nd[i]=Math.random()*2-1;
  },
  chanOut(ch){
    // CC7 音量 / CC10 聲像 / CC91 殘響送出
    const cfg={1:[1.0,0,0.10],2:[0.43,-0.36,0.45],3:[0.83,0.16,0.55],9:[0.79,0,0.35]}[ch]||[0.7,0,0.2];
    const ctx=audioCtx, g=ctx.createGain(); g.gain.value=cfg[0];
    let out=g;
    if(ctx.createStereoPanner){ const pan=ctx.createStereoPanner(); pan.pan.value=cfg[1];
      g.connect(pan); out=pan; }
    out.connect(this.bus);
    const send=ctx.createGain(); send.gain.value=cfg[2];
    out.connect(send); send.connect(this.verb);
    return g;
  },
  env(g,t,peak,dec,hold){
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(peak,t+0.004);
    if(hold>0){ g.gain.setValueAtTime(peak,t+hold);
      g.gain.exponentialRampToValueAtTime(0.0008,t+hold+dec); }
    else g.gain.exponentialRampToValueAtTime(0.0008,t+dec);
  },
  osc(type,freq,t,dur,out,peak,dec,hold){
    const ctx=audioCtx,o=ctx.createOscillator(),g=ctx.createGain();
    o.type=type; o.frequency.setValueAtTime(freq,t);
    this.env(g,t,peak,dec,hold||0);
    o.connect(g); g.connect(out); o.start(t); o.stop(t+dur+dec+0.1);
    return o;
  },
  noise(t,dur,out,peak,filterType,freq,q){
    const ctx=audioCtx,src=ctx.createBufferSource(); src.buffer=this.noiseBuf;
    src.loop=true;
    const f=ctx.createBiquadFilter(); f.type=filterType; f.frequency.value=freq; f.Q.value=q||0.8;
    const g=ctx.createGain(); this.env(g,t,peak,dur,0);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t,Math.random()*0.5); src.stop(t+dur+0.1);
  },
  playNote(n,t){
    const ctx=audioCtx,out=this.chanOut(n.ch),vel=n.vel/127;
    const freq=440*Math.pow(2,(n.note-69)/12);
    if(n.ch===9){ // drums
      const d=n.note;
      if(d===36){ const o=this.osc('sine',120,t,0.16,out,0.95*vel,0.16);
        o.frequency.exponentialRampToValueAtTime(42,t+0.12); }
      else if(d===37){ this.noise(t,0.05,out,0.35*vel,'bandpass',1700,6); }
      else if(d===38){ this.noise(t,0.14,out,0.55*vel,'bandpass',1900,0.7);
        this.osc('triangle',190,t,0.09,out,0.35*vel,0.09); }
      else if(d===42||d===44){ this.noise(t,0.045,out,0.20*vel,'highpass',7500,0.7); }
      else if(d===46){ this.noise(t,0.3,out,0.22*vel,'highpass',7500,0.7); }
      else if(d===49||d===55||d===57){ this.noise(t,1.1,out,0.30*vel,'highpass',5200,0.7); }
      else { const tf={41:98,43:110,45:123,47:139,48:147,50:165}[d]||140;
        const o=this.osc('sine',tf,t,0.22,out,0.55*vel,0.22);
        o.frequency.exponentialRampToValueAtTime(tf*0.72,t+0.18); }
      return;
    }
    if(n.ch===1){ // synth bass
      const f=ctx.createBiquadFilter(); f.type='lowpass'; f.Q.value=4;
      f.frequency.setValueAtTime(950,t);
      f.frequency.exponentialRampToValueAtTime(260,t+Math.min(n.dur,0.28));
      f.connect(out);
      this.osc('sawtooth',freq,t,n.dur,f,0.34*vel,0.06,Math.max(0,n.dur-0.05));
      this.osc('sine',freq,t,n.dur,out,0.30*vel,0.06,Math.max(0,n.dur-0.05));
    }else if(n.ch===3){ // muted guitar
      const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=2100; f.Q.value=1.2;
      f.connect(out);
      const dec=Math.min(0.22,0.06+n.dur*0.7);
      this.osc('square',freq,t,dec,f,0.10*vel,dec);
      this.osc('triangle',freq,t,dec,f,0.20*vel,dec);
      this.osc('triangle',freq*2,t,dec*0.6,f,0.05*vel,dec*0.6);
    }else{ // xylophone (ch2) 與其他
      this.osc('sine',freq,t,0.55,out,0.42*vel,0.55);
      this.osc('sine',freq*3.92,t,0.16,out,0.10*vel,0.16);
      this.osc('sine',freq*2,t,0.28,out,0.08*vel,0.28);
    }
  },
  schedule(){
    if(!this.playing||!audioCtx) return;
    const ahead=audioCtx.currentTime+0.35;
    while(true){
      if(this.idx>=this.notes.length){
        this.idx=0; this.loopStart+=this.duration;
        if(this.loopStart<audioCtx.currentTime-1) this.loopStart=audioCtx.currentTime+0.05;
      }
      const n=this.notes[this.idx], t=this.loopStart+n.t;
      if(t>ahead) break;
      if(t>=audioCtx.currentTime-0.05) this.playNote(n,Math.max(t,audioCtx.currentTime));
      this.idx++;
    }
  },
  start(){
    if(!musicOn||this.playing) return;
    ensureAudio(); if(!audioCtx) return;
    if(!this.ensureNotes()) return;
    this.makeBus();
    this.playing=true; this.idx=0;
    this.loopStart=audioCtx.currentTime+0.06;
    this.schedule();
    this.timer=setInterval(()=>this.schedule(),110);
  },
  stop(){
    this.playing=false;
    if(this.timer){ clearInterval(this.timer); this.timer=null; }
    if(this.bus){ try{this.bus.disconnect();}catch(e){} this.bus=null; this.verb=null; }
  }
};
function parseMidi(buf){
  let p=0; const u32=()=>{const v=(buf[p]<<24)|(buf[p+1]<<16)|(buf[p+2]<<8)|buf[p+3];p+=4;return v>>>0;};
  const u16=()=>{const v=(buf[p]<<8)|buf[p+1];p+=2;return v;};
  if(String.fromCharCode(...buf.slice(0,4))!=='MThd') return [];
  p=4; const hlen=u32(); const format=u16(), ntrk=u16(), ppq=u16(); p=8+hlen;
  const events=[];
  for(let tr=0;tr<ntrk && p<buf.length;tr++){
    if(String.fromCharCode(...buf.slice(p,p+4))!=='MTrk') break;
    p+=4; const tlen=u32(); const tend=p+tlen;
    let tick=0, running=0; const active={};
    const varlen=()=>{let v=0;while(true){const b=buf[p++];v=(v<<7)|(b&0x7f);if(!(b&0x80))break;}return v;};
    while(p<tend){
      tick+=varlen();
      let st=buf[p];
      if(st&0x80){ p++; running=st; } else st=running;
      if(st===0xff){ const type=buf[p++]; const l=varlen();
        if(type===0x51 && l===3){ const tempo=(buf[p]<<16)|(buf[p+1]<<8)|buf[p+2]; events.push({tick,tempo}); }
        p+=l;
      } else if(st===0xf0||st===0xf7){ const l=varlen(); p+=l; }
      else{
        const hi=st&0xf0, ch=st&0x0f;
        const d1=buf[p++]; const d2=(hi===0xc0||hi===0xd0)?0:buf[p++];
        if(hi===0x90 && d2>0){ active[ch+':'+d1]={tick,note:d1,ch,vel:d2}; }
        else if(hi===0x80||(hi===0x90&&d2===0)){
          const a=active[ch+':'+d1];
          if(a){ events.push({tick:a.tick,endTick:tick,note:a.note,ch,vel:a.vel}); delete active[ch+':'+d1]; }
        }
      }
    }
    p=tend;
  }
  events.sort((a,b)=>a.tick-b.tick);
  // tempo map 換算秒
  let tempo=500000,lastTick=0,lastTime=0; const notes=[];
  const tempoEvents=events.filter(e=>e.tempo);
  function tickToTime(tick){
    let tp=500000,lt=0,ltime=0;
    for(const te of tempoEvents){ if(te.tick>tick)break; ltime+=(te.tick-lt)*tp/1e6/ppq; lt=te.tick; tp=te.tempo; }
    return ltime+(tick-lt)*tp/1e6/ppq;
  }
  for(const e of events){ if(e.note!==undefined){
    const t=tickToTime(e.tick); notes.push({t,dur:Math.max(0.05,tickToTime(e.endTick)-t),note:e.note,ch:e.ch,vel:e.vel});
  }}
  notes.sort((a,b)=>a.t-b.t);
  notes.duration=notes.reduce((m,n)=>Math.max(m,n.t+n.dur),0);
  return notes;
}

/* ---------- 規則（Step3：依 EXE 反編譯 audit_rules_exe.md / audit_flow_exe.md） ----------
   證實：加分核心 0x1017526（乘倍率+累積器）、collectBonus 0x100c335（不乘）、
   target 組效果、使命選取/接受/完成獎、軍銜進度、燃料水位、掉球結算順序。
   推定處見 README。 */
const RANKS=['軍校生','海軍少尉','海軍中尉','海軍上尉','海軍少校','海軍中校','海軍准將','海軍上將','海軍一級上將']; // translations.cpp
const MULTIPLIERS=[1,2,3,5,10]; // 等級0-4，表 0x1024758
const SKILL_SCORES=[15000,30000,75000,30000,15000,7500]; // 燈位 index，乘倍率
const TARGET_SCORE={1:500,2:500,3:500,4:1500,5:1500,6:1500,7:500,8:500,9:500,
 10:750,11:750,12:750,13:1000,14:1000,15:1000,16:750,17:750,18:750,19:750,20:750,21:750,22:750};
const TARGET_GROUPS=[[1,2,3],[4,5,6],[7,8,9],[10,11,12],[13,14,15],[16,17,18],[19,20,21]];
// 使命：state=原版狀態碼(2-18)，award=完成獎(不乘倍率)，prog=晉升進度點(滿18升階)
// need 為事件計數；stages 為依序階段事件。次數未逐指令確認者標推定（README）。
const MISSIONS=[
 {state:2, name:'目標練習',award:500000,prog:6, need:{attack:8},label:'攻擊緩衝器擊中'},
 {state:3, name:'發射訓練',award:500000,prog:6, need:{ramp:3},label:'剩餘發射次數'},
 {state:4, name:'重返訓練',award:500000,prog:6, need:{toplane:3},label:'所剩重返次數'},
 {state:5, name:'科學',award:750000,prog:9, need:{sciTarget:9},label:'擊落目標'},
 {state:6, name:'離群的彗星',award:1000000,prog:8, stages:['grp1921','hyperspace'],label:'右危害目標後超空發射'},
 {state:7, name:'黑洞',award:1000000,prog:8, stages:['launchUpgrade','blackhole'],label:'升級引擎後進入黑洞'},
 {state:8, name:'太空輻射',award:1000000,prog:8, stages:['grp1618','wormhole'],label:'左危害目標後進蟲洞'},
 {state:9, name:'獵蟲',award:750000,prog:7, need:{anyTarget:15},label:'摧毀 Xenomorphs'},
 {state:10,name:'外星人威脅',award:750000,prog:7, stages:['attackUpgrade','attack8'],label:'升級武器後攻擊緩衝器'},
 {state:11,name:'援助',award:750000,prog:7, stages:['flagUpgrade','hyperspace'],label:'升級旗幟後超空發射'},
 {state:12,name:'衛星回收',award:1250000,prog:9, need:{bump4:3},label:'擊中右上緩衝器'},
 {state:13,name:'偵察',award:1250000,prog:9, need:{lane:15},label:'航道通行'},
 {state:14,name:'世界末日機器',award:1250000,prog:9, need:{outlane:3},label:'出口航道通行'},
 {state:15,name:'宇宙災難',award:1750000,prog:11,stages:['flag75','warp'],label:'滾動旗幟後太空扭曲'},
 {state:16,name:'機密',award:1500000,prog:10,stages:['sink3','sink1','sink2'],label:'依序進入黃紅綠蟲洞'},
 {state:17,name:'時間扭曲',award:2000000,prog:12,stages:['rebound25','timeEnd'],label:'彈回25次後坡道向前/超空間向後'},
 {state:18,name:'大漩渦',award:5000000,prog:18,stages:['sciTarget3','soloTarget3','lane5','roll184','ramp','flag','wormhole','hyperspace'],label:'依序完成八階段'},
];
function acceptAward(state){ return state<=5?10000:(state<=12?20000:30000); } // 表 0x10246a0
function missionCandidates(rankCount){
  if(rankCount<=1) return [3,4,2,5];
  if(rankCount<=3) return [9,11,10,16];
  if(rankCount<=5) return [6,8,7,15];
  if(rankCount<=7) return [12,13,14,17];
  return [15,16,17,18];
}
function missionByState(s){ return MISSIONS.find(m=>m.state===s); }

function makeFlipper(side){
  const s=side==='L'?1:-1;
  const rest=side==='L'?Math.atan2(1.068,-1.528):Math.atan2(1.068,1.528);
  const up=rest+(side==='L'?1.2154:-1.2154);
  return {side,px:2.489*s,py:12.063,length:1.864,r0:0.311,r1:0.193,angle:rest,rest,up,targetAngle:rest,omega:0,pressed:false,
          obj:byName[side==='L'?'a_flip1':'a_flip2']};
}
const flippers=[makeFlipper('L'),makeFlipper('R')];

let G=null, gameGen=0;
const hitCooldown={};
function cooled(key,secs){
  if(hitCooldown[key]!==undefined && G.time-hitCooldown[key]<secs) return true;
  hitCooldown[key]=G.time; return false;
}
function newPlayerState(){
  return {score:0,ball:1,rank:0,progress:0,missionsDone:0,multLevel:0,multTimer:0,
    fuelIdx:0,fuelTimer:Infinity,
    extraBalls:0,replayBall:false,lockCount:0,
    selectedState:0,activeState:0,missionProgress:{},missionStage:0,stageCount:0,
    attackLvl:0,launchLvl:0,bumperTimer:0,attackTimer:0,launchTimer:0,flagUp:false,flagTimer:0,hyperLevel:0,hyperTimer:0,
    jackpotPool:20000,jackpotOn:false,jackpotTimer:0,bonusOn:false,bonusTimer:0,
    bonusHeld:false,medalStage:0,medalTimer:0,
    litTargets:new Set(),topLaneLit:new Set(),rampRollLit:new Set(),
    kickback:{L:true,R:true},wormholeColor:0,
    extraLights:false,extraLightTimer:0,bonusLane:{L:false,R:false},lite16:false,
    gravityOn:false,centerPostOn:false,centerPostTimer:0,reflex54Until:0,reflex25Until:0,
    goalLit:new Set(),flagLights:false,grandArmed:false,soloClearAt:{},topLaneFlashUntil:0,rampLaneFlashUntil:0};
}
const FUEL_TIMES=[3,14,3,12,3,10,3,8,3,6,3,4]; // index0..11 停留秒數（904表）
function newGame(numPlayers){
  const keepHidden=G&&G.hiddenTest, keepEasy=G&&G.easyMode, keepFT=G&&G.ftMode; // 作弊/FT 模式全域保留 (pb.cpp:38)
  gameGen++;
  for(const k of Object.keys(hitCooldown)) delete hitCooldown[k];
  for(const f of flippers){ f.pressed=false; f.angle=f.rest; }
  G={state:'ready',paused:false,players:Array.from({length:clamp(numPlayers||1,1,4)},newPlayerState),
     cur:0,balls:[],time:0,launchTime:0,plungerCharge:0,charging:false,gen:gameGen,
     info:'',infoUntil:0,missionMsg:'',anim:{},flashLights:{},
     tiltMeter:0,tiltWarned:false,tilt:false,nudges:{},multiball:false,gameOver:false,
     demo:false,ftMode:false,cheatUsed:false,cheatBuf:'',infiniteBalls:false,easyMode:false,launchedOnce:false,
     stuckTimer:0,skillArmed:false,skillCount:0,skillGate:false,redeployUntil:0,redeployArmed:false,
     betweenUntil:0,pendingNext:null,lastRampAt:-9,fuelWarned:false,infoQueue:[],flagSpin:{},kickTimers:{},drainAt:0,crashPool:10000};
  const ov=document.getElementById('overlay'); if(ov) ov.hidden=true;
  if(_master) _master.gain.value=soundVol;
  const bp=document.getElementById('btnPause'); if(bp) bp.textContent='暫停 (F3)';
  const bf=document.getElementById('btnFT'); if(bf) bf.textContent='Full Tilt 多球：'+(keepFT?'開':'關');
  G.hiddenTest=!!keepHidden; G.easyMode=!!keepEasy; G.ftMode=!!keepFT;
  if(G.ftMode) for(const pl of G.players) pl.jackpotPool=Math.max(pl.jackpotPool,500000); // TPinballTable.cpp:459-464
  spawnBallInPlunger();
  G.lightShowUntil=5.0; // 開場音 sound1 長 5.02s (TPinballTable.cpp:452) // 新局燈光秀 0.2s 間隔（LightShowAnimation）
  playSound(18); if(!G.demo&&musicOn) Music.start(); // demo亦播開場音 // 開場+音樂
  setInfo('玩家 1\n等待部署',3);
  updateMissionMsg();
}
function P(){ return G.players[G.cur]; }
function resetBallState(p){
  // 一般結算+feed 才重置（re-deploy/replay 不重置，見 onDrain）
  p.attackLvl=0; p.launchLvl=0; p.multLevel=0; p.multTimer=0;
  p.fuelIdx=0; p.fuelTimer=Infinity; // feed 不設燃料，gate1 才設11
  p.litTargets.clear(); p.topLaneLit.clear(); p.rampRollLit.clear();
  for(let n=1;n<=22;n++) world.disabledNames.delete('a_targ'+n);
  p.kickback={L:true,R:true}; p.kickbackAtL=G.time; p.kickbackAtR=G.time; p.kickFlashL=0; p.kickFlashR=0; p.wormholeColor=0;
  p.activeState=0; p.selectedState=0; p.missionProgress={}; p.missionStage=0; p.stageCount=0;
  p.hyperLevel=0; p.extraLights=false; p.bonusLane={L:false,R:false};
  p.flagUp=false; p.flagTimer=0; p.medalStage=0; p.gravityOn=false;
  p.centerPostOn=false; p.lite16=false; p.reflex54Until=0; p.reflex25Until=0;
  p.goalLit.clear(); // jackpot/bonus 旗標原版不隨球清除（quirk）
  p.topLaneFlashUntil=0; p.rampLaneFlashUntil=0; p.soloClearAt={}; if(G) G.flashLights={}; // drain Reset 殺所有 flasher
  p.bonusTimer=0; p.jackpotTimer=0; // 排水殺計時、旗標續存 (control.cpp:2846)
  p.centerPostTimer=0; p.extraLightTimer=0; p.hyperTimer=0; p.medalTimer=0; p.attackTimer=0; p.launchTimer=0; p.flagLights=false; p.grandArmed=false;
  G.tilt=false; G.tiltWarned=false; G.multiball=false; G.nudges={};
  G.skillArmed=true; G.skillCount=0; G.skillGate=false;
  G.redeployArmed=true; G.redeployUntil=Infinity; // gate1 後才倒數5+5
  G.fuelWarned=false; G.flagSpin={}; G.kickTimers={}; G.gateEnableAt={};
  syncWorldFlags();
}
function syncWorldFlags(){
  const p=P();
  const ge=G.gateEnableAt||{};
  world.gateArmed={
    L:G.easyMode||p.kickback.L||(ge.L&&G.time<ge.L),
    R:G.easyMode||p.kickback.R||(ge.R&&G.time<ge.R)};
  const _blk=(p.centerPostOn||G.easyMode)&&!G.tilt;
  if(_blk!==world.blockerOn){ world.blockerOn=_blk; playSound(28,0.7); } // TBlocker 啟停音 DAT 1100/1101=[28]
}
function spawnBallInPlunger(keepState){
  if(!keepState) resetBallState(P());
  else { G.tilt=false;
         world.disabledNames.clear();
         for(const n of P().litTargets) if(n<=9) world.disabledNames.add('a_targ'+n);
         if(keepState!=='redeploy'){ G.skillArmed=true; G.skillCount=0; G.skillGate=false;
           G.redeployArmed=true; G.redeployUntil=Infinity; }
         syncWorldFlags(); }
  G.balls=G.balls.filter(b=>b.locked);
  G.balls.push({x:-7.021,y:11.675,vx:0,vy:0,state:'plunger',px:-7.021,py:11.675,mask:1,z:BALL_R});
  for(const f of flippers) f.pressed=false;
  G.state='ready'; G.plungerCharge=0; G.charging=false; G.tiltMeter=-2; // pb::tilt_no_more (feed)
  playSound(21); // TPlunger feed 音 sound4
  updateMissionMsg();
}
function setInfo(text,secs){
  // 雙 FIFO 佇列簡化：同文刷新、過期丟棄、依序顯示
  const until=G.time+(secs||2);
  const ex=G.infoQueue.find(q=>q.text===text);
  if(ex){ ex.until=until; return; }
  G.infoQueue.push({text,until});
  if(G.infoQueue.length>6) G.infoQueue.splice(1,1);
}
function currentInfo(){
  // 排隊訊息顯示時才起算時長，避免排隊即過期
  if(G.infoQueue.length&&!G.infoQueue[0].started){
    G.infoQueue[0].started=true;
    G.infoQueue[0].until=Math.max(G.infoQueue[0].until,G.time+1.5);
  }
  while(G.infoQueue.length&&G.time>G.infoQueue[0].until){ G.infoQueue.shift();
    if(G.infoQueue.length&&!G.infoQueue[0].started){ G.infoQueue[0].started=true;
      G.infoQueue[0].until=Math.max(G.infoQueue[0].until,G.time+1.5); } }
  return G.infoQueue.length?G.infoQueue[0].text:'';
}
function updateMissionMsg(){
  const p=P();
  if(p.activeState){
    const m=missionByState(p.activeState);
    let detail=m.label;
    if(m.need){ const k=Object.keys(m.need)[0];
      detail=`${m.label} 剩 ${Math.max(0,m.need[k]-(p.missionProgress[k]||0))}`; }
    else if(m.stages) detail=`${m.label}（階段 ${p.missionStage+1}/${m.stages.length}）`;
    G.missionMsg=`使命：${m.name}\n${detail}`;
  } else {
    const m=p.selectedState?missionByState(p.selectedState):null;
    G.missionMsg=m?`選定 ${m.name} 使命\n打發射坡道接受`:'擊中使命目標以選定使命';
  }
}
/* 加分核心：addScore 乘倍率，啟用中的累積器同步累加基礎分（上限5M） */
function addScore(base){
  const p=P();
  if(p.jackpotOn) p.jackpotPool=Math.min(G.ftMode?10000000:5000000,p.jackpotPool+base);
  if(p.bonusOn) G.crashPool=Math.min(5000000,G.crashPool+base);
  const pts=base*MULTIPLIERS[p.multLevel];
  p.score+=pts;
  return pts;
}
/* collectBonus：不乘倍率、不回饋累積器（使命/墜毀/頭獎/reflex） */
function collect(amount){ P().score+=amount; return amount; }
function awardExtraBall(){
  P().extraBalls++; setInfo('加分球！',2); playSound(39); // 原版2s
}
function flashLight(name,secs,wasOn){ // TLight flasher: 底層亮先滅、底層滅先亮；重觸發不重置相位只延長
  const ex=G.flashLights[name];
  if(ex&&G.time<ex[1]){ ex[1]=G.time+(secs||0.6); return; } // 重觸發重置到期 (TLight.cpp:117)
  G.flashLights[name]=[G.time,G.time+(secs||0.6),!!wasOn]; }
function flashGroup(groupName,secs){
  // ref FlashWhenOn 只閃已亮的燈（TLightGroup.cpp:338-351），不整組點亮
  const litNow=computeLights();
  for(const n of (DATA.lightGroups[groupName]||[])) if(litNow.has(n)) flashLight(n,secs);
}
function advanceProgress(n){
  const p=P(), oldProg=p.progress; p.progress+=n; p.lite16=true;
  if(p.progress>=18){
    p.progress=0; // 溢出丟棄，一次一階
    for(const nm of (DATA.lightGroups.outer_circle||[])) flashLight(nm,5,true); // 滿格整組 ThenStayOff 5 (control.cpp:1184)
    if(p.rank<8){ p.rank++; setInfo(`晉升到 ${RANKS[p.rank]}`,4); playSound(55);
      const mid=DATA.lightGroups.middle_circle||[]; if(mid[p.rank]) flashLight(mid[p.rank],5,true); } // 新 rank 燈 ThenStayOn 5 (:1189)
    return true;
  }else{ const outer=DATA.lightGroups.outer_circle||[];
    for(let i=oldProg;i<p.progress;i++) if(outer[i]) flashLight(outer[i],2,true); } // 所有新亮閃2s (:1176)
  return false;
}
function completeMission(timeDir){
  const p=P(), m=missionByState(p.activeState);
  const ftPool=G.ftMode&&p.activeState!==17; // Time Warp 例外不加 pool
  const awardTotal=m.award+(ftPool?p.jackpotPool:0);
  collect(awardTotal);
  if(ftPool) p.jackpotPool=500000;
  setInfo(`完成使命：${m.name}\n${awardTotal.toLocaleString()}`,4.5);
  p.goalLit.add(p.activeState); // 原版完成時 goal 燈直接 ResetAndTurnOff，無完成閃
  const wasState=p.activeState;
  p.activeState=0; p.missionProgress={}; p.missionStage=0; p.stageCount=0; p.missionsDone++;
  p.selectedState=0;
  for(let n=13;n<=15;n++) p.litTargets.delete(n);
  if(wasState===17&&timeDir==='back'){ if(p.rank>0)p.rank--; playSound(55); }
  else if(wasState===17){ if(p.rank<8)p.rank++; advanceProgress(m.prog); playSound(55); }
  else if(!advanceProgress(m.prog)) playSound(25); // 升階只播55，否則25
  updateMissionMsg();
}
function missionEvent(kind){
  const p=P(); if(!p.activeState) return; // ref mission controller 不查 tilt
  const m=missionByState(p.activeState); if(!m) return;
  if(m.need){
    if(!(kind in m.need)) return;
    p.missionProgress[kind]=(p.missionProgress[kind]||0)+1;
    if(Object.entries(m.need).every(([k,v])=>(p.missionProgress[k]||0)>=v)){ completeMission(); return; }
  } else if(m.stages){
    // latch 脫鉤修正：Rescue 查當下 flagUp、BlackHole 查當下 launchLvl
    if(p.activeState===11&&p.missionStage===1&&!p.flagLights&&!p.flagUp) p.missionStage=0;
    if(p.activeState===7&&p.missionStage===1&&p.launchLvl===0) p.missionStage=0;
    const want=m.stages[p.missionStage];
    const needCount={attack8:8,flag75:75,rebound25:25,sciTarget3:3,soloTarget3:3,lane5:5}[want]||1;
    const match=want===kind||(want==='attack8'&&kind==='attack')||
      (want==='flag75'&&kind==='flag')||(want==='rebound25'&&kind==='rebound')||
      (want==='sciTarget3'&&kind==='sciTarget')||(want==='soloTarget3'&&kind==='soloTarget')||
      (want==='lane5'&&kind==='lane')||(want==='timeEnd'&&(kind==='ramp'||kind==='hyperspace'));
    if(!match) return;
    p.stageCount++;
    if(p.stageCount>=needCount){
      p.stageCount=0; p.missionStage++;
      if(p.missionStage>=m.stages.length){ completeMission(kind==='hyperspace'?'back':'fwd'); return; }
      if(p.activeState===15&&p.missionStage===1){ p.flagLights=false; p.flagScoreOff=true; } // 宇宙災難 Part Two 熄 lite19/20
      if(p.activeState===18&&p.missionStage===5) p.flagLights=true;
      if(p.activeState===18&&p.missionStage===6){ p.flagLights=false; p.flagScoreOff=true; p.wormholeColor=p.wormholeColor%3+1; }
      if(p.activeState===18&&p.missionStage===7) p.grandArmed=true;
      setInfo(`使命進展：${m.name}\n階段 ${p.missionStage+1}/${m.stages.length}`,2.5);
    }
  }
  updateMissionMsg();
}
function acceptMission(){
  const p=P();
  if(p.activeState||!p.selectedState) return false;
  if(p.fuelIdx<=0){ setInfo('燃料不足，無法接受使命',3); return false; }
  p.activeState=p.selectedState; p.selectedState=0; p.goalLit.clear();
  p.missionProgress={}; p.missionStage=0; p.stageCount=0;
  if(p.activeState===7) p.launchLvl=0;
  if(p.activeState===10) p.attackLvl=0;
  if(p.activeState===6){ for(let n=19;n<=21;n++) p.litTargets.delete(n); delete p.soloClearAt[19]; }
  if(p.activeState===8){ for(let n=16;n<=18;n++) p.litTargets.delete(n); delete p.soloClearAt[16]; }
  if(p.activeState===5){ for(let n=1;n<=9;n++){ world.disabledNames.delete('a_targ'+n); p.litTargets.delete(n); } } // Science 只重啟 popup1-9
  if(p.activeState===9){ for(let n=10;n<=21;n++) p.litTargets.delete(n); p.litTargets.delete(22);
    for(let n=1;n<=9;n++){ world.disabledNames.delete('a_targ'+n); p.litTargets.delete(n); } } // Bug Hunt 熄 solo 燈
  if(p.activeState===15) p.flagLights=true;
  if(p.activeState===11){ p.flagLights=false; p.flagScoreOff=true; } // Rescue 熄 lite19/20
  // 機密使命接受只熄燈、保留蟲洞目的地值（control.cpp:4125）
  const m=missionByState(p.activeState);
  if(G.ftMode){ Music.track=2; if(Music.playing){ Music.stop(); Music.start(); } } // FT Track2
  const acc=G.ftMode?100000:acceptAward(p.activeState);
  collect(acc);
  setInfo(`接受使命：${m.name}\n${acc.toLocaleString()}`,3.5);
  updateMissionMsg();
  return true;
}

/* ---------- 事件處理 ---------- */
function handleHit(ev,ball){
  const p=P(), name=ev.name||'';
  if(ev.type==='bumper'){
    const num=parseInt(name.slice(6),10);
    if(ev.speed>2.5&&!G.tilt){ G.anim[name]=G.time; playSound(26); }
    if(G.tilt||ev.speed<=2.5||cooled(name,0.1)) return;
    world.bumperLockUntil=world.bumperLockUntil||{}; world.bumperLockUntil[name]=(world.now||0)+0.1;
    if(num<=4){
      const pts=addScore([500,1000,1500,2000][p.attackLvl]);
      missionEvent('attack'); if(num===4) missionEvent('bump4');

    }else{
      const pts=addScore([1500,2500,3500,4500][p.launchLvl]);

    }
    return;
  }
  if(ev.type!=='hit'||G.tilt) return;
  if(ev.kind==='target'){
    const num=parseInt(name.slice(6),10);
    if(ev.speed<=3||cooled(name,0.1)) return;
    G.anim[name]=G.time;
    const wasActive=!!p.activeState;
    const firstHit=num>=10||!p.litTargets.has(num);
    if(firstHit){ missionEvent('anyTarget');
      if(num>=10) missionEvent('soloTarget');
      if(num<=9) missionEvent('sciTarget'); }
    if(num===22){ playSound(56,0.6);
      addScore(750); p.litTargets.add(22);
      world.disabledNames.add(name);
      G.kickTimers[name]=G.time+0.1;
      const wasClosed=!p.wormholeColor;
      if(p.activeState!==16) p.wormholeColor=p.wormholeColor%3+1;
      if(wasClosed) flashLight('lite110',3,true); // ThenStayOn 僅未亮時 (control.cpp:2122)
      if(wasClosed) setInfo('蟲洞已開啟',2.5);
      return;
    }
    if(num<=9){
      playSound(51);
      if(p.litTargets.has(num)) return;
      p.litTargets.add(num);
      world.disabledNames.add(name);
      const g0=TARGET_GROUPS.find(g=>g.includes(num));
      if(!(g0&&g0.every(n=>p.litTargets.has(n)))) addScore(TARGET_SCORE[num]);
    }else{
      world.disabledNames.add(name);
      G.kickTimers[name]=G.time+0.1;
      p.litTargets.add(num);
      { const gl={10:'top_circle_tgt_lights',13:'ramp_tgt_lights',16:'lchute_tgt_lights',19:'bpr_solotgt_lights'};
        const g0=Object.keys(gl).map(Number).find(k=>num>=k&&num<k+3);
        const nm=g0&&(DATA.lightGroups[gl[g0]]||[])[num-g0];
        if(nm) flashLight(nm,2,true); } // 逐顆 ThenStayOn 2 (control.cpp:1994等)
      // solo 擊中本身無聲，control 音依組別（組滿音在 targetGroupComplete）
      const grpNow=TARGET_GROUPS.find(g=>g.includes(num));
      const grpFull=grpNow&&grpNow.every(n=>p.litTargets.has(n));
      if(num>=13&&num<=15) playSound(wasActive?52:54);
      else if(!grpFull) playSound(52);
      addScore(TARGET_SCORE[num]);
    }
    if(num>=13&&num<=15&&!wasActive&&!p.activeState){
      const cand=missionCandidates(p.rank+1);
      const allLit=[13,14,15].every(n=>p.litTargets.has(n));
      const idx=allLit?3:(num-13);
      if(cand[idx]){ p.selectedState=cand[idx]; flashLight('lite56',2,true); updateMissionMsg(); // lite56 ThenStayOn 2 (control.cpp:4301)
        setInfo(`選定 ${missionByState(p.selectedState).name} 使命`,2); }
    }
    const grp=TARGET_GROUPS.find(g=>g.includes(num));
    if(grp&&grp.every(n=>p.litTargets.has(n))){
      const solo=grp[0]>=10;
      if(solo&&p.soloClearAt[grp[0]]&&G.time<p.soloClearAt[grp[0]]){
        p.soloClearAt[grp[0]]=G.time+2; targetGroupComplete(grp); // 窗內重打延長2秒
      }else{
        if(solo) p.soloClearAt[grp[0]]=G.time+2;
        else grp.forEach(n=>{ p.litTargets.delete(n);
          if(n<=9) G.kickTimers['a_targ'+n]=G.time+0.25; });
        targetGroupComplete(grp);
      }
    }
    return;
  }
  if(ev.kind==='rebound'){
    if(ev.speed<=1) return;
    G.anim[name]=G.time; playSound(22);
    addScore(500); missionEvent('rebound');
    if(name==='v_rebo1') flashLight('lite84',0.1);
    if(name==='v_rebo2') flashLight('lite85',0.1);
    return;
  }
  if(ev.kind==='post'||ev.kind==='wall'){
    if(ev.speed>0.2) objSound(ev.obj,ev.speed>5?'406':'304');
    return;
  }
}
function targetGroupComplete(grp){
  const p=P(), key=grp.join(',');
  { const gl={'10,11,12':'top_circle_tgt_lights','13,14,15':'ramp_tgt_lights',
      '16,17,18':'lchute_tgt_lights','19,20,21':'bpr_solotgt_lights'}[key];
    if(gl) for(const nm of (DATA.lightGroups[gl]||[])) flashLight(nm,2,true); } // 組滿整組閃2後滅 (control.cpp:1998等)
  if(key==='1,2,3'){ if(p.flagUp||!((p.activeState===15&&p.missionStage===0)||(p.activeState===18&&p.missionStage===5))) playSound(50); } // booster soundwave45-48; lite61未亮且msg15/29時原版不播 (control.cpp:1902-1912)
  else if(key==='10,11,12') playSound(36); // fuel 組滿 soundwave25
  // medal/multiplier/mission 組滿無 control 音；hazard 在下方播27
  if(key==='1,2,3'){
    missionEvent('grp123');
    if(((p.activeState===15&&p.missionStage===0)||(p.activeState===18&&p.missionStage===5))&&!p.flagUp){ /* 不點 flag 燈 */ }
    else if(!p.flagUp){ p.flagUp=true; p.flagScoreOff=false; p.flagTimer=60; setInfo('旗幟已升級',3);
      missionEvent('flagUpgrade'); }
    else if(!p.jackpotOn){ p.jackpotOn=true; p.jackpotTimer=60; setInfo('頭獎已點亮',3); }
    else if(!p.bonusOn){ p.bonusOn=true; p.bonusTimer=60; setInfo('獎分已點亮',3); }
    else if(!p.bonusHeld){ p.bonusHeld=true; setInfo('獎分保留',3); }
    else addScore(5000); // 全亮雙份
    addScore(5000);
  }else if(key==='4,5,6'){
    { const _ms=p.medalStage; p.medalStage=Math.min(3,p.medalStage+1); p.medalTimer=30;
    if(p.medalStage>_ms){ const nm=(DATA.lightGroups.bumper_target_lights||[])[p.medalStage-1]; if(nm) flashLight(nm,2,true); } } // GroupResetAndTurnOn 2 (control.cpp:1932)
    if(p.medalStage===1){ addScore(10000); setInfo('一級嘉獎\n10,000',3); }
    else if(p.medalStage===2){ addScore(50000); setInfo('二級嘉獎\n50,000',3); }
    else { setInfo('三級嘉獎',3); awardExtraBall(); }
  }else if(key==='7,8,9'){
    addScore(1500); p.multTimer=30;
    if(p.multLevel<4){ p.multLevel++;
      const nm=(DATA.lightGroups.top_target_lights||[])[p.multLevel-1]; if(nm) flashLight(nm,2,true); } // GroupResetAndTurnOn 2 (control.cpp:1952)
    setInfo(`場地倍率 ${MULTIPLIERS[p.multLevel]}x`,3);
  }else if(key==='10,11,12'){
    p.fuelIdx=11; p.fuelTimer=FUEL_TIMES[11];
    setInfo('燃料補滿',2.5); missionEvent('fuel');
  }else if(key==='13,14,15'){
  }else if(key==='16,17,18'){
    p.kickback.L=true; p.kickbackAtL=G.time; p.kickFlashL=0; flashLight('lite30',5,true); syncWorldFlags(); // ThenStayOn 5 (control.cpp:1281)
    if(p.activeState===8&&p.missionStage===0) p.wormholeColor=p.wormholeColor%3+1; // 僅首次
    missionEvent('grp1618'); playSound(27);
  }else if(key==='19,20,21'){
    p.kickback.R=true; p.kickbackAtR=G.time; p.kickFlashR=0; flashLight('lite29',5,true); syncWorldFlags(); // ThenStayOn 5 (control.cpp:1295)
    missionEvent('grp1921'); playSound(27);
  }
}
function handleSensor(s,ball,dt){
  const p=P(), name=s.name;
  if(s.kind==='rollover'){
    if(G.tilt) return;
    if(ball.vy<-1&&/a_roll([123]|17[9]|18[0-4])$/.test(name)) return; // 頂部/燃料航道只下行計分
    if(cooled(name,0.8)) return;
    G.anim[name]=G.time;
    objSound(s.obj,'304');
    if(name==='a_roll1'||name==='a_roll2'||name==='a_roll3'){
      addScore(2000); missionEvent('toplane'); missionEvent('lane');
      if(G.time<(p.topLaneFlashUntil||0)) return;
      if(p.topLaneLit.has(name)){ if(!G.ftMode) p.topLaneLit.delete(name); } else p.topLaneLit.add(name);
      if(p.topLaneLit.size>=3){
        p.topLaneLit.clear(); p.topLaneFlashUntil=G.time+5; for(const nm of ['lite8','lite9','lite10']) flashLight(nm,5,true); // 整組閃5後滅 (control.cpp:1467)
        p.attackTimer=60; if(p.attackLvl<3){ p.attackLvl++; playSound(26); // attack 4顆各播一次 (TBumper.cpp:38-41)
          setInfo('武器已升級',3); missionEvent('attackUpgrade'); }
      }
    }else if(name==='a_roll4'||name==='a_roll8'){
      addScore(20000);
      missionEvent('outlane'); missionEvent('lane');
      if(p.extraLights){ p.extraLights=false; awardExtraBall(); }
      else playSound(37);
      // 外道通過且 kickback 燈亮: 主燈+輔助燈無限閃 (control.cpp:1555-1562)
      if(name==='a_roll4'&&p.kickback.L&&!p.kickFlashL) p.kickFlashL=G.time;
      if(name==='a_roll8'&&p.kickback.R&&!p.kickFlashR) p.kickFlashR=G.time;
    }else if(name==='a_roll5'){
      p.fuelIdx=11; p.fuelTimer=FUEL_TIMES[11];
      missionEvent('lane'); missionEvent('fuel');
      if(p.lite16){ p.lite16=false; collect(G.crashPool);
        setInfo(`獎分\n${G.crashPool.toLocaleString()}`,3); playSound(53); }
      else { addScore(10000); setInfo('重返航道\n10,000',2.5); playSound(36); }
    }else if(name==='a_roll6'||name==='a_roll7'){
      const side=name==='a_roll6'?'L':'R';
      const pts=addScore(p.bonusLane[side]?25000:5000);
      if(p.bonusLane[side]){ p.bonusTimer=0; } // 領分只熄燈殺計時，旗標續存
      p.bonusLane[side]=false;

      missionEvent('lane');
    }else if(name==='a_roll9'){
      p.bonusLane.L=true; p.bonusLane.R=true;
      missionEvent('warp');
      G.anim[name]=G.time;
    }else if(name==='a_roll110'||name==='a_roll111'||name==='a_roll112'){
      addScore(500); missionEvent('lane');
      if(G.time<(p.rampLaneFlashUntil||0)) return;
      if(p.rampRollLit.has(name)){ if(!G.ftMode) p.rampRollLit.delete(name); } else p.rampRollLit.add(name);
      if(p.rampRollLit.size>=3){ p.rampRollLit.clear(); p.rampLaneFlashUntil=G.time+5; for(const nm of ['lite169','lite170','lite171']) flashLight(nm,5,true); // 整組閃5後滅 (control.cpp:1522)
        p.launchTimer=60; if(p.launchLvl<3){ p.launchLvl++; playSound(26); // launch 3顆各播一次
          setInfo('引擎已升級',3); missionEvent('launchUpgrade'); } }
    }else if(/^a_roll1[7-8]\d$/.test(name)){
      const idx=parseInt(name.slice(6),10)-179;
      if(cooled('fuelroll',0.35)) return;
      addScore(500); missionEvent('fuel');
      if(idx===5) missionEvent('roll184');
      const floor=[1,3,5,7,9,11][idx];
      if(p.fuelIdx<=floor){ p.fuelIdx=floor; p.fuelTimer=FUEL_TIMES[floor]; }
    }
    return;
  }
  if(s.kind==='trip'){
    if(G.tilt) return;
    if(G.skillArmed&&G.skillGate){
      const idx=parseInt(name.slice(6),10);
      if(!(G.skillCount&(1<<idx))){ G.skillCount|=1<<idx; playSound(27); }
    }
    return;
  }
  if(s.kind==='flag'){
    const sp=clamp(len(ball.vx,ball.vy)*20,5,50000);
    G.flagSpin[name]={speed:sp,next:G.time,frame:(G.flagSpin[name]||{}).frame||0,dir:ball.vx>=0?1:-1};
    return;
  }
  if(s.kind==='sink'){
    if(ball.state!=='live') return;
    if(G.tilt){ ball.y=15; return; } // tilt sink 直接掉球
    objSound(s.obj,'1100');
    if(name==='v_sink7'){ // 逃生槽：只捕捉吐出不計分
      ball.state='captured'; ball.captureUntil=G.time+2.0; ball.ejectSound=48;
      ball.eject={x:-7.062,y:-1.569,vx:0,vy:-35};
      return;
    }
    const sinkNum=parseInt(name.slice(6),10);
    missionEvent('wormhole'); missionEvent('sink'+sinkNum);
    { const idx=(!p.wormholeColor||p.wormholeColor===sinkNum)?sinkNum-1:p.wormholeColor-1;
      flashLight(['lite5','lite6','lite7'][idx],2,!!p.wormholeColor); // ThenStayOff sink TimerTime=2 (control.cpp:1807)
      flashLight(['lite4','lite2','lite3'][idx],2,!!p.wormholeColor);
      delete G.flashLights.lite110; } // sink 時 lite110 ResetAndTurnOff (:1782)
    ball.state='captured'; ball.captureUntil=G.time+2.0; ball.ejectSound=48;
    ball.x=s.ex; ball.y=s.ey; ball.vx=0; ball.vy=0; ball.extraAx=0; ball.extraAy=0; ball.mask=1;
    const spd=35*(1+(Math.random()*2-1)*0.05);
    const sinkDirs={1:[1,1],2:[1,-1],3:[1,1]};
    const sd=sinkDirs[sinkNum]||[1,-1];
    const deploy={x:s.ex,y:s.ey,vx:sd[0]*spd,vy:sd[1]*spd}; // 同 sink 斜射吐出
    if(!p.wormholeColor){
      if(!G.tilt) addScore(2500);
      setInfo('蟲洞\n2,500',2.5); ball.eject=deploy;
    }else if(p.wormholeColor===sinkNum){
      if(G.ftMode&&!G.multiball){
        if(!G.tilt) addScore(10000);
        p.lockCount++;
        if(p.lockCount>=3){
          p.lockCount=0; G.multiball=true;
          G.balls=G.balls.filter(b=>!b.locked);
          setInfo('多球！',3.5); playSound(40);
          ball.eject=deploy;
          for(const sn of world.sensors.filter(x=>x.kind==='sink'&&x.name!=='v_sink'+sinkNum&&x.name!=='v_sink7')){
            const n2=parseInt(sn.name.slice(6),10), d2=sinkDirs[n2]||[1,-1];
            const sp2=35*(1+(Math.random()*2-1)*0.05);
            G.balls.push({x:sn.ex,y:sn.ey,vx:0,vy:0,state:'captured',ejectSound:48,
              captureUntil:G.time+2.0,eject:{x:sn.ex,y:sn.ey,vx:d2[0]*sp2,vy:d2[1]*sp2}, // FT grand sink 音長
              px:sn.ex,py:sn.ey,mask:1,z:BALL_R}); }
        }else{
          setInfo(`球已鎖定（${p.lockCount}/3）`,3); playSound(49);
          ball.eject=null; ball.locked=true;
          G.balls.push({x:-7.021,y:11.675,vx:0,vy:0,state:'plunger',
            px:-7.021,py:11.675,mask:1,z:BALL_R});
          G.state='ready'; // FT lock relaunch 不重置技能燈（control.cpp:1087）
          playSound(21); // FT lock 後 relaunch feed 音
        }
      }else if(G.ftMode&&G.multiball){
        if(!G.tilt) addScore(50000);
        if(!G.tilt) p.replayBall=true; setInfo('獎勵重玩球\n50,000',3.5);
        ball.eject=deploy;
      }else{ // 原版：對色永遠 replay+5000
        if(!G.tilt){ addScore(5000); p.replayBall=true; }
        setInfo('獎勵重玩球',3.5);
        ball.eject=deploy;
      }
    }else{
      if(!G.tilt) addScore(7500);
      setInfo('蟲洞\n7,500',2.5);
      const target=world.sensors.find(x=>x.name==='v_sink'+p.wormholeColor);
      const dirs={1:[1,1],2:[1,-1],3:[1,1]};
      const d=dirs[p.wormholeColor];
      ball.eject={x:target?target.ex:deploy.x,y:target?target.ey:deploy.y,
                  vx:d[0]*spd,vy:d[1]*spd}; // 404 不正規化
    }
    p.wormholeColor=0;
    return;
  }
  if(s.kind==='kickout'||s.kind==='gravity'){
    if(ball.state!=='live') return;
    if(name==='a_kout1'&&!p.gravityOn) return;
    ball.state='captured';
    ball.x=s.x; ball.y=s.y; ball.vx=0; ball.vy=0; ball.extraAx=0; ball.extraAy=0; ball.mask=1;
    const spdMul=1+(Math.random()*2-1)*0.05;
    if(name==='a_kout3'){
      if(!G.tilt) playSound(57); ball.ejectSound=57; // 黑洞捕捉soft非tilt、吐出hard
      ball.captureUntil=G.time+(G.tilt?0.1:1.5);
      if(!G.tilt){ addScore(20000); setInfo('黑洞\n20,000',2.5); }
      if(!G.tilt) missionEvent('blackhole');
      ball.eject={x:s.x,y:s.y,vx:-35*spdMul,vy:-35*spdMul};
    }else if(name==='a_kout2'){
      ball.ejectSound=57; // 超空間吐出 hard
      ball.fromHyperspace=!G.tilt;
      const dur=G.tilt?0.1:hyperspaceKickout();
      ball.captureUntil=G.time+dur; // 捕捉時間=音效長度
      if(!G.tilt) missionEvent('hyperspace');
      ball.eject={x:s.x,y:s.y,vx:-35*spdMul,vy:35*spdMul};
    }else{
      ball.ejectSound=57; // 重力井吐出 hard
      ball.captureUntil=G.time+(G.tilt?0.1:SOUND_DUR[23]); // gravity 音長
      if(!G.tilt) p.gravityOn=false;
      if(!G.tilt){ addScore(50000); setInfo('重力井\n50,000',3); }
      playSound(23);
      if(!G.tilt) missionEvent('gravity');
      const ang=(Math.random()*2-1)*1.256637;
      ball.eject={x:s.x,y:s.y,vx:Math.sin(ang)*45*spdMul,vy:-Math.cos(ang)*45*spdMul};
    }
    return;
  }
  if(s.kind==='kickback'){
    if(ball.state!=='live'||ball.vy<=0) return; // 只迎面落入觸發，踢出上行不重武裝
    const side=name==='a_kick1'?'L':'R';
    if(!p.kickback[side]&&!G.easyMode) return; // easy 閘門永開可反覆踢
    if(!G.kickTimers[name]){ // 第一次碰撞武裝計時0.7s
      G.kickTimers[name]=G.time+0.7;
      G.kickTimers[name+'ball']=ball;
      return;
    }
    if(G.time>=G.kickTimers[name]&&G.time<=G.kickTimers[name]+0.1){
      if(!G.easyMode) p.kickback[side]=false; if(side==='L')p.kickFlashL=0; else p.kickFlashR=0; // easy 不解除武裝
      G.gateEnableAt=G.gateEnableAt||{}; G.gateEnableAt[side]=G.time+0.1; // 原版窗口開始+0.1關門
      // 閘門延遲啟用，避免擋回踢出的球（syncWorldFlags 會檢查）
      G.anim[name]=G.time; playSound(29);
      ball.vx=0; ball.vy=-55;
      setInfo('踢回器！',2);
      delete G.kickTimers[name];
    }
    return;
  }
}
const SOUND_DUR={23:2.39,32:0.77,33:0.82,40:0.93,43:1.76,44:3.06,46:1.17,47:2.55,53:1.08};
function hyperspaceKickout(){
  const p=P(), lvl=p.hyperLevel;
  const grand=p.grandArmed||(p.activeState===18&&p.missionStage===7);
  const reflex=p.reflex25Until>G.time;
  // flag 組合音取代等級音：reflex(lite25)->33、flagLights(lite26近似)->32
  const lvlSound=grand?0:(reflex?33:(p.flagLights?32:0));
  let dur=SOUND_DUR[lvlSound]||0;
  if(lvl===0){ addScore(10000); setInfo('超空間獎分\n10,000',3); playSound(lvlSound||43); dur=dur||SOUND_DUR[43]; }
  else if(lvl===1){
    if(G.ftMode){ p.jackpotPool=Math.min(10000000,p.jackpotPool*2);
      setInfo(`頭獎加倍\n${p.jackpotPool.toLocaleString()}`,3.5); playSound(lvlSound||44); dur=dur||SOUND_DUR[44]; }
    else { collect(p.jackpotPool);
      setInfo(`頭獎\n${p.jackpotPool.toLocaleString()}`,3.5); playSound(lvlSound||44); dur=dur||SOUND_DUR[44];
      p.jackpotPool=20000; } } // 旗標續存
  else if(lvl===2){ addScore(20000); p.centerPostOn=true; p.centerPostTimer=60;
    syncWorldFlags(); setInfo('中央柱已啟用\n20,000',3); playSound(lvlSound||43); dur=dur||SOUND_DUR[43]; }
  else if(lvl===3){ addScore(50000); p.extraLights=true; p.extraLightTimer=60;
    setInfo('外道加分球已點亮\n50,000',3); playSound(lvlSound||46); dur=dur||SOUND_DUR[46]; }
  else { addScore(150000); p.gravityOn=true;
    setInfo('重力井已啟用\n150,000',3.5); playSound(lvlSound||47); dur=dur||SOUND_DUR[47]; }
  if(reflex){ collect(25000); setInfo('反射獎分\n25,000',2.5); }
  if(grand){ p.grandArmed=false;
    p.multLevel=4; p.multTimer=30; p.medalStage=3; // 大獎 medal 直接滿級
    p.jackpotOn=true; p.jackpotTimer=60; p.bonusOn=true; p.bonusTimer=60;
    p.flagUp=true; p.flagScoreOff=false; p.flagTimer=60; p.bonusHeld=true;
    p.bonusLane.L=true; p.bonusLane.R=true;
    p.extraLights=true; p.extraLightTimer=60;
    p.centerPostOn=true; p.centerPostTimer=60; p.gravityOn=true;
    p.jackpotPool=Math.max(p.jackpotPool,100000);
    G.crashPool=Math.max(G.crashPool,100000);
    syncWorldFlags(); playSound(40); playSound(44); playSound(53); setInfo('大獎序列！',4); dur=0.7+SOUND_DUR[53]; // 同幀三聲 (control.cpp:2555)
    if(G.ftMode&&!G.multiball){ G.multiball=true;
      const dirs2={1:[1,1],2:[1,-1],3:[1,1]};
      for(const sn of world.sensors.filter(x=>x.kind==='sink'&&x.name!=='v_sink7')){
        const n2=parseInt(sn.name.slice(6),10), d2=dirs2[n2]||[1,-1];
        const sp2=35*(1+(Math.random()*2-1)*0.05);
        G.balls.push({x:sn.ex,y:sn.ey,vx:0,vy:0,state:'captured',ejectSound:48,
          captureUntil:G.time+0.93,eject:{x:sn.ex,y:sn.ey,vx:d2[0]*sp2,vy:d2[1]*sp2},
          px:sn.ex,py:sn.ey,mask:1,z:BALL_R}); } }
  }
  p.reflex25Until=G.time+(lvlSound?dur+5:5); // 一般自碰撞起5s，flag組合 duration+5 (control.cpp:2558,2587)
  p.hyperLevel=lvl>=4?0:lvl+1; p.hyperTimer=60;
  if(lvl<4){ const nm=(DATA.lightGroups.hyperspace_lights||[])[lvl]; if(nm) flashLight(nm,2,true); } // GroupResetAndTurnOn 2 只閃新亮那顆 (control.cpp:1750)
  return dur;
}
function rampControl(){ // 1303 觸發線（上層出口）
  const p=P();
  if(G.time-(G.lastRampAt??-9)<0.5) return; G.lastRampAt=G.time;
  if(G.tilt) return;
  const wasSelected=!!p.selectedState, wasActive=!!p.activeState;
  missionEvent('ramp');
  if(!p.activeState) acceptMission();
  if(p.reflex54Until>G.time){ // 反射獎分無條件 (control.cpp:1377)
    collect(25000); setInfo('反射獎分\n25,000',2.5); playSound(33); }
  else if(wasActive&&!(p.activeState===17&&p.missionStage===1)){ addScore(5000); playSound(35); }
  else if(wasSelected){ playSound(31); }
  else if(p.reflex54Until>G.time){ collect(25000); setInfo('反射獎分\n25,000',2.5); playSound(33); }
  else { addScore(5000); setInfo('發射坡道\n5,000',2); playSound(41); }
}

/* ---------- 球掉落 / 換人（drain handler 0x10126ba 順序） ---------- */
function onDrain(){
  const p=P();
  const finish=(msg,secs)=>{
    if(msg) setInfo(msg,secs||3);
    G.state='between'; G.betweenUntil=G.time+1.82; // drain 407
  };
  if(G.infiniteBalls){ G.infiniteBalls=false; G.pendingNext='redeploy'; finish('無限球救援',2); return; } // bmax 只救一次
  if(!G.tilt&&G.redeployArmed&&(G.redeployUntil===Infinity||G.time<G.redeployUntil)){
    playSound(38); playSound(58); // 同幀
    G.pendingNext='redeploy'; finish('重新部署',3); return;
  }
  if(!G.tilt&&p.replayBall){
    playSound(38); playSound(58); // 同幀
    p.replayBall=false; G.pendingNext='redeploy'; finish('重玩球',3); return;
  }
  G.multiball=false; if(G.tilt) p.replayBall=false;
  if(!G.tilt){
    collect(G.crashPool); if(!(p.extraBalls>0)) playSound(38); // extra只播58 (control.cpp:2785)
    finish(`墜毀獎分\n${G.crashPool.toLocaleString()}`,2);
    if(p.bonusHeld){ p.bonusHeld=false; } else G.crashPool=25000;
  }else{
    playSound(38); // tilt drain 亦播 soundwave27
    finish('TILT!\n獎分取消',3.5);
    if(!p.bonusHeld) G.crashPool=25000;
    p.bonusHeld=false;
  }
  resetBallState(p);
  G.balls=G.balls.filter(b=>!b.locked); if(!G.ftMode) p.lockCount=0; // FT locked 計數跨球保留
  if(p.extraBalls>0){ p.extraBalls--; playSound(58); G.pendingNext='extra'; return; }
  const isLast=G.cur===G.players.length-1;
  if(isLast&&p.ball>=3){ G.pendingNext='gameover'; return; }
  G.pendingNext=isLast?'nextRound':'nextPlayer';
}
function doPendingNext(){
  const kind=G.pendingNext; G.pendingNext=null;
  if(kind==='gameover'){ gameOver(); return; }
  if(kind==='nextRound'){ G.players.forEach(pl=>pl.ball++); G.cur=0; }
  else if(kind==='nextPlayer'){ G.cur++; }
  if(kind==='extra') setInfo(`玩家 ${G.cur+1} 再次射球`,3);
  else if(kind!=='redeploy') setInfo(`玩家 ${G.cur+1}\n球 ${P().ball} — 等待部署`,3);
  spawnBallInPlunger(kind==='redeploy'?'redeploy':true);
}
function loadHighScores(){
  try{
    const v=JSON.parse(localStorage.getItem('pinball_highscores')||'[]');
    if(!Array.isArray(v)) return [];
    return v.filter(s=>s&&typeof s.score==='number'&&isFinite(s.score))
            .map(s=>({name:String(s.name||'CADET').slice(0,31),score:s.score}))
            .sort((a,b)=>b.score-a.score).slice(0,5);
  }catch(e){ return []; }
}
function escHtml(s){ return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function gameOver(){
  G.state='gameover'; G.gameOver=true; G.gameOverAt=G.time; G.balls=[];
  playSound(19); // demo亦播結束音 // table SoundIndex2 結尾
  setInfo('遊戲結束\n按 F2 新局',10);
  if(G.demo) return; // demo 不進高分
  setTimeout(()=>{ if(G.state==='gameover') gameOverScores(); },3000); // 原版 3 秒後進高分
  return;
}
function gameOverScores(){
  const scores=loadHighScores();
  if(G.cheatUsed){ showHighScores(); return; }
  const order=G.players.map((pl,i)=>i).sort((a,b)=>G.players[b].score-G.players[a].score);
  const winners=order.filter(i=>{ const sc=G.players[i].score;
    return sc>0&&(scores.length<5||sc>scores[scores.length-1].score); });
  if(!winners.length){ showHighScores(); return; }
  playSound(20); // 進高分榜只播一次
  let wi=0;
  const askNext=()=>{
    if(wi>=winners.length){
      scores.sort((a,b)=>b.score-a.score); scores.length=Math.min(scores.length,5);
      try{ localStorage.setItem('pinball_highscores',JSON.stringify(scores)); }catch(e){}
      showHighScores(); return;
    }
    const i=winners[wi], sc=G.players[i].score;
    showOverlay(`<h2>新高分！</h2><p>玩家 ${i+1}　${sc.toLocaleString()} 分</p>
      <p><input id="hsName" type="text" maxlength="31" value="Player ${i+1}"
        style="font-size:18px;padding:8px;width:80%;max-width:300px"></p>
      <p><button id="btnHsOk" type="button" style="font-size:16px;padding:8px 24px">確定</button>
      <button id="btnHsSkip" type="button" style="font-size:16px;padding:8px 24px">跳過</button></p>`);
    const inp=document.getElementById('hsName');
    const done=save=>{
      if(save) scores.push({name:((inp&&inp.value)||('Player '+(i+1))).slice(0,31),score:sc});
      wi++; askNext();
    };
    const ok=document.getElementById('btnHsOk'), sk=document.getElementById('btnHsSkip');
    if(ok) ok.onclick=()=>done(true);
    if(sk) sk.onclick=()=>done(false);
    if(inp){ inp.focus(); inp.select();
      inp.onkeydown=e=>{ if(e.key==='Enter') done(true); e.stopPropagation(); }; }
  };
  askNext();
}
function showHighScores(){
  const scores=loadHighScores();
  const rows=scores.map((s,i)=>`<tr><td>${i+1}</td><td>${escHtml(s.name)}</td><td>${s.score.toLocaleString()}</td></tr>`).join('');
  showOverlay(`<h2>高分表</h2><table>${rows||'<tr><td>尚無紀錄</td></tr>'}</table>
    <p>玩家分數：${G.players.map((p,i)=>`玩家${i+1} ${p.score.toLocaleString()}`).join('　')}</p>
    <p>按 F2 或「新局」再玩一場。</p>
    <p><button id="btnClearScores" type="button">清除高分紀錄</button></p>`);
  const bc=document.getElementById('btnClearScores');
  if(bc) bc.onclick=()=>{ try{localStorage.removeItem('pinball_highscores');}catch(e){} showHighScores(); };
}
let overlayOnClose=null;
function showOverlay(html,onClose){
  const ov=document.getElementById('overlay');
  overlayOnClose=onClose||null;
  ov.innerHTML=html+'<p><button id="btnOverlayClose" type="button">關閉</button></p>';
  ov.hidden=false;
  const bc=document.getElementById('btnOverlayClose');
  if(bc) bc.onclick=()=>{ ov.hidden=true;
    if(typeof remapHandler!=='undefined'&&remapHandler){ document.removeEventListener('keydown',remapHandler,true); remapHandler=null; }
    const f=overlayOnClose; overlayOnClose=null; if(f)f(); bc.blur(); };
}
/* ---------- 主更新 ---------- */
function updateFlipper(f,dt){
  // 等角速度線性插值（EXE 狀態機 0x101bf98）：804=0.04s 舉起、805=0.08s 放下
  f.targetAngle=(f.pressed&&!G.tilt)?f.up:f.rest;
  let diff=f.targetAngle-f.angle;
  while(diff>Math.PI)diff-=2*Math.PI;
  while(diff<-Math.PI)diff+=2*Math.PI;
  const travel=Math.abs(f.up-f.rest); // 1.215 rad
  const speed=(f.targetAngle===f.up)?travel/0.04:travel/0.08; // 30.4 / 15.2 rad/s
  f.omega=Math.abs(diff)<1e-4?0:(Math.abs(diff)<=speed*dt?diff/dt:Math.sign(diff)*speed);
}
function advanceFlippers(dt){
  for(const f of flippers){ f.angle=flipperAngleAt(f,dt); }
}
function launchBall(){
  const ball=G.balls.find(b=>b.state==='plunger');
  if(!ball) return;
  // EXE 0x101875f：boost = charge*(1+rand*0.1)，charge 0-100，無最低初速
  const charge=Math.max(1,G.plungerCharge); // 原版按下立即+1，輕點boost>=1 (TPlunger.cpp:35)
  ball.state='live';
  ball.vx=0; ball.vy=-charge*(1+Math.random()*0.1); // boost可達110，積分後才截60
  G.state='playing'; G.launchTime=G.time; G.launchedOnce=true;
  playSound(34); setInfo('擊中使命目標以選定使命',3);
  G.plungerCharge=0; G.charging=false;
  Music.start();
}
/* 撞桌（EXE 0x1014dcf/0x1015072）：衝量 (±2,+1)/(0,+1)（nudge.cpp），
   0.4s 後或放開按鍵時反向衝量（桌面位移模型）；tilt meter 按住+4/s、
   放開-1/s，>0.5 警告、>1.0 TILT、結束重置-2（0x1014c62）。左右鍵對應推定。 */
function nudgeStart(key,dx,dy){ if(G.paused||G.demo) return;
  if((G.state!=='playing'&&G.state!=='ready')||G.tilt) return;
  for(const k of Object.keys(G.nudges)) G.nudges[k].until=Infinity; // 共用計時：舊方向自動反衝取消
  G.nudges[key]={dx,dy,until:G.time+0.4}; G.shakeX=(G.shakeX||0)+dx*6; G.shakeY=(G.shakeY||0)+dy*8;
  for(const b of G.balls) if(b.state==='live'){ b.vx+=dx*0.5; b.vy+=dy*0.5; } // _nudge乘0.5 (nudge.cpp:64)
}
function nudgeEnd(key){
  const n=G.nudges[key]; if(!n) return;
  delete G.nudges[key];
  for(const b of G.balls) if(b.state==='live'){ b.vx-=n.dx*0.5; b.vy-=n.dy*0.5; }
}
function nudge(dx,dy){ nudgeStart('api',dx,dy); }
function update(dt){
  if(!G||G.paused) return;
  G.time+=dt;
  world.now=G.time;
  world.tilt=G.tilt;
  for(const f of flippers) updateFlipper(f,dt);
  // 撞針蓄力：+1/25ms = 40/s，2.5 秒蓄滿（EXE 0x1017314）
  if(G.charging && G.state==='ready'){
    // FT: MaxPullback=50, increment 50/64 per 0.025s (TPlunger.cpp)
    G.plungerCharge=clamp(G.plungerCharge+(G.ftMode?31.25:40)*dt,0,G.ftMode?50:100);
  }
  // 撞桌反向衝量到期
  for(const key of Object.keys(G.nudges)){
    if(G.time>=G.nudges[key].until) nudgeEnd(key);
  }
  // tilt meter（EXE 0x1014c62）
  if(!G.tilt){
    if(Object.keys(G.nudges).length) G.tiltMeter+=4*dt;
    else { G.tiltMeter-=1*dt; if(G.tiltMeter<=0) G.tiltMeter=0; } // pb.cpp:317-320
    if(G.tiltMeter>0.5&&!G.tiltWarned){ G.tiltWarned=true; setInfo('小心...',2); }
    if(G.tiltMeter<=0.5) G.tiltWarned=false;
    if(G.tiltMeter>1.0&&G.state!=='between'&&G.state!=='gameover'){ G.tilt=true; P().fuelIdx=0; G.tiltAt=G.time; G.infiniteBalls=false; setInfo('TILT!',4); playSound(62); }
  }
  // 燃料 bargraph 段計時（904表，滿格約72秒；0格到期才放棄）
  const p=P();
  if(G.state==='playing'||((G.state==='ready'||G.state==='between')&&G.pendingNext==='redeploy')){
    p.fuelTimer-=dt;
    if(p.fuelTimer<=0){
      if(p.fuelIdx>0){
        p.fuelIdx--; p.fuelTimer=FUEL_TIMES[p.fuelIdx];
        if(p.fuelIdx===1) setInfo('警告 -- 燃料不足',2.5);
      }else{
        p.fuelTimer=FUEL_TIMES[0];
        if(p.activeState&&!G.tilt){
          p.activeState=0; p.selectedState=0; p.missionProgress={};
          p.missionStage=0; p.stageCount=0;
          for(let n=13;n<=15;n++) p.litTargets.delete(n);
          setInfo('燃料耗盡\n放棄使命',3.5); updateMissionMsg();
        }else if(p.activeState&&!cooled('fuelmsg',10)) setInfo('補充燃料',2);
      }
    }
  }
  // 衰減/限時機制
  const decay=(timer,fn)=>{ if(p[timer]>0){ p[timer]-=dt; if(p[timer]<=0) fn(); } }; // 原版牆鐘計時
  decay('multTimer',()=>{ if(p.multLevel>0){ p.multLevel--; if(p.multLevel>0)p.multTimer=30; } });
  decay('attackTimer',()=>{ if(p.attackLvl>0){p.attackLvl--; playSound(26); if(p.attackLvl>0)p.attackTimer=60;} });
  decay('launchTimer',()=>{ if(p.launchLvl>0){p.launchLvl--; if(p.launchLvl===0&&p.activeState===7&&p.missionStage===1){p.missionStage=0;updateMissionMsg();} playSound(26); if(p.launchLvl>0)p.launchTimer=60;} });
  decay('hyperTimer',()=>{ if(p.hyperLevel>0){ p.hyperLevel--; if(p.hyperLevel>0)p.hyperTimer=60; } });
  decay('extraLightTimer',()=>{ p.extraLights=false; });
  decay('flagTimer',()=>{ p.flagUp=false; });
  decay('jackpotTimer',()=>{ p.jackpotOn=false; });
  decay('bonusTimer',()=>{ p.bonusOn=false; });
  decay('medalTimer',()=>{ if(p.medalStage>0){ p.medalStage--; if(p.medalStage>0)p.medalTimer=30; } });
  decay('centerPostTimer',()=>{ p.centerPostOn=false; syncWorldFlags(); });
  // 目標 re-enable 計時
  for(const [n,until] of Object.entries(G.kickTimers)){
    if(typeof until==='number'&&n.startsWith('a_kick')&&G.time>=until&&G.time<=until+0.1){
      const kb=G.kickTimers[n+'ball'], side=n==='a_kick1'?'L':'R';
      if(kb&&kb.state==='live'&&(P().kickback[side]||G.easyMode)&&Math.abs(kb.x)>5.5&&kb.y>11.2){
        if(!G.easyMode) P().kickback[side]=false; if(side==='L')P().kickFlashL=0; else P().kickFlashR=0; kb.vy=-55; kb.vx*=0.7; playSound(29); // 切向0.7保留
        G.gateEnableAt=G.gateEnableAt||{}; G.gateEnableAt[side]=G.time+0.1; // 原版窗口開始+0.1關門
        delete G.kickTimers[n]; delete G.kickTimers[n+'ball'];
      }
    }
    if(typeof until==='number'&&G.time>=until&&n.startsWith('a_targ')){
      world.disabledNames.delete(n); if(n==='a_targ4')playSound(53,0.4); if(n==='a_targ7')playSound(30,0.4); delete G.kickTimers[n];
    }
  }
  for(const [g0,until] of Object.entries(p.soloClearAt||{})){
    if(G.time>=until){ for(let n=+g0;n<+g0+3;n++) p.litTargets.delete(n);
      delete p.soloClearAt[g0]; } }
  // 旗幟旋轉每幀計分
  for(const [n,fs] of Object.entries(G.flagSpin)){
    while(fs.speed>=5&&G.time>=fs.next){
      fs.frame=(fs.frame+(fs.dir||1)+8)%8;
      G.anim[n]=G.time-fs.frame*0.01;
      if(!G.tilt){ addScore(((p.flagUp&&!p.flagScoreOff)||p.flagLights)?2500:500); missionEvent('flag'); }
      if(!G.tilt) objSound(byName[n],'304'); // NextFrame 每幀播，tilt 不播
      if(fs.frame===0&&!G.tilt&&p.wormholeColor&&p.activeState!==16) p.wormholeColor=p.wormholeColor%3+1;
      fs.next+=1/fs.speed; fs.speed*=0.65;
    }
    if(fs.speed<5) delete G.flagSpin[n];
  }
  // kickback 窗口過期解除武裝
  for(const n of ['a_kick1','a_kick2']){
    const t0=G.kickTimers[n];
    if(typeof t0==='number'&&G.time>t0+0.1){
      const side=n==='a_kick1'?'L':'R';
      syncWorldFlags(); // 過期只關 gate，不解除武裝
      delete G.kickTimers[n];
    }
  }
  syncWorldFlags();
  // between 換人排程（遊戲時間，暫停/新局不污染）
  if(G.state==='between'&&G.time>=G.betweenUntil&&G.pendingNext) doPendingNext();
  if(G.demo){
    if(G.state==='gameover'&&G.time-(G.gameOverAt||0)>8){ const n=G.players.length; newGame(n); G.demo=true; } // EndGame 3s+TDemo 5s=8s
    if(G.state==='ready'&&!G.charging){ G.charging=true; G.demoChargeAt=G.time+2+Math.random(); }
    if(G.charging&&G.time>=G.demoChargeAt) releaseCharge();
    // demo 左右獨立計時（TDemo 1400-1403 近似）
    G.demoFlip=G.demoFlip||{L:{},R:{}};
    for(const side of ['L','R']){
      const st=G.demoFlip[side];
      const b=G.balls.find(x=>x.state==='live'&&x.y>10.4&&Math.abs(x.x)<2.8&&(side==='L'?x.x>0:x.x<=0));
      if(b&&!st.at&&!st.off) st.at=G.time+0.1+Math.random()*0.2;
      if(st.at&&G.time>=st.at){ G._demoInput=true; pressFlipper(side,true); G._demoInput=false;
        st.off=G.time+0.2+Math.random()*0.4; st.at=0; }
      if(st.off&&G.time>=st.off){ G._demoInput=true; pressFlipper(side,false); G._demoInput=false; st.off=0; }
    }
  }
  // 力場（kickout/gravity/hole/ramp）步進前設定 extraAx/Ay（步進前設定 extraAx/Ay）
  for(const ball of G.balls){
    ball.extraAx=0; ball.extraAy=0;
    if(ball.state!=='live') continue;
    if(ball.mask===2&&ball.y>6) ball.mask=1; // mask洩漏防護
    if(ball.mask===2&&ball.y<-13) ball.vy=Math.max(ball.vy,-20);
    // 坡道面片場力（mask2）+ 總阻力0.4
    if(ball.mask===2){
      // facet 力：點在三角形內優先（TRamp），否則最近重心
      let bestF=null,bd=1e9,inF=null;
      const rampObj=world.ramps.find(r=>r.name===ball.rampName)||world.ramps[0];
      for(const f of rampObj.facets){
        const [a,b,c]=f.verts;
        const d1=(b[0]-a[0])*(ball.y-a[1])-(b[1]-a[1])*(ball.x-a[0]);
        const d2=(c[0]-b[0])*(ball.y-b[1])-(c[1]-b[1])*(ball.x-b[0]);
        const d3=(a[0]-c[0])*(ball.y-c[1])-(a[1]-c[1])*(ball.x-c[0]);
        if((d1>=0&&d2>=0&&d3>=0)||(d1<=0&&d2<=0&&d3<=0)) inF=f;
        const cx=(a[0]+b[0]+c[0])/3, cy=(a[1]+b[1]+c[1])/3;
        const d=len(ball.x-cx,ball.y-cy);
        if(d<bd){ bd=d; bestF=f; }
      }
      const useF=inF||bestF;
      const inFieldRect=ball.x>=-6.5&&ball.x<=4.8&&ball.y>=-11&&ball.y<=3.4;
      if(useF&&inFieldRect){
        ball.z=useF.plane[0]*ball.x+useF.plane[1]*ball.y+BALL_R+useF.plane[2];
        ball.extraAx+=useF.force[0]-ball.vx*0.2;
        ball.extraAy+=useF.force[1]-ball.vy*0.2;
      }
      if(ball.rampName==='ramp'){
        // 坡道原版靠面片邊牆導引；膠囊模型以中心線導引力近似
        const line=[[1.8,0.7],[2.6,0.1],[3.3,-0.5],[3.9,-0.9],[4.35,-1.3]];
        let bi=0,bd2=1e9;
        line.forEach((pt,i)=>{const d=len(ball.x-pt[0],ball.y-pt[1]);if(d<bd2){bd2=d;bi=i;}});
        const dir=ball.vy<-1?1:(ball.vy>2?-1:0);
        const tp=line[clamp(bi+dir,0,line.length-1)];
        ball.extraAx+=clamp((tp[0]-ball.x)*6,-5,5)-ball.vx*0.6;
        
      }
      if(ball.rampName==='s_ramp9'&&ball.y<-7){
        // 超空間槽原版靠槽壁導向出口；膠囊模型以導引力近似
        ball.extraAx+=clamp((-3.4-ball.x)*8,-6,6)-ball.vx*1.0;
        ball.extraAy+=clamp((-10.55-ball.y)*4,-6,6)-ball.vy*0.5;
      }
    }else ball.z=BALL_R;
    if(ball.mask===4){ // 上層通道導引至 ramp_hole（原版靠上層牆+hole力場）
      ball.extraAx+=clamp((5.8702-ball.x)*10,-8,8)-ball.vx*2.2;
      ball.extraAy+=clamp((7.6076-ball.y)*3,-4,8)-ball.vy*0.8;
    }
    // kickout/gravity/hole 力場 F=305*u - v
    for(const sn of world.sensors){
      if(sn.kind!=='kickout'&&sn.kind!=='gravity'&&sn.kind!=='hole') continue;
      if(!(sn.mask&(ball.mask||1))) continue;
      if(sn.name==='a_kout1'&&!p.gravityOn) continue;
      const dx=sn.x-ball.x, dy=sn.y-ball.y, d=len(dx,dy);
      if(d<sn.r&&d>1e-6){
        ball.extraAx+=dx/d*sn.force-ball.vx;
        ball.extraAy+=dy/d*sn.force-ball.vy;
      }
    }
  }
  const events=[];
  for(const ball of G.balls){
    if(ball.state==='captured'){
      if(G.state==='between'&&ball.eject){ ball.captureUntil=Math.max(ball.captureUntil,G.time+0.1); continue; }
      if(G.time>=ball.captureUntil && ball.eject &&
         G.balls.some(o=>o!==ball&&o.state==='live'&&len(o.x-ball.eject.x,o.y-ball.eject.y)<0.6)){
        ball.captureUntil=G.time+0.5; continue; // spawn 佔據延 0.5s (TSink)
      }
      if(G.time>=ball.captureUntil && ball.eject){
        ball.x=ball.eject.x; ball.y=ball.eject.y;
        ball.vx=ball.eject.vx; ball.vy=ball.eject.vy;
        ball.state='live'; ball.eject=null; ball.mask=1; ball.noCaptureUntil=G.time+0.05; // TKickout 免疫 0.05s
        if(ball.ejectSound){ playSound(ball.ejectSound); ball.ejectSound=0; }
        if(ball.fromRampHole) P().reflex54Until=G.time+5;
        ball.fromRampHole=false; ball.fromHyperspace=false;
      }
      continue;
    }
    if(ball.state!=='live') continue;
    const prevMask=ball.mask||1;
    stepBall(ball,world,flippers,events,dt);
    const path=ball.path&&ball.path.length>1?ball.path:[[ball.px,ball.py],[ball.x,ball.y]];
    // portal 跨越切換 mask；1303 觸發線
    for(const r of world.ramps){
      for(const po of r.portals){
        if(!po.seg) continue;
        if(prevMask!==po.masks[0]&&prevMask!==po.masks[1]) continue;
        let crossed=false;
        for(let i=0;i<path.length-1;i++)
          if(segCross(path[i],path[i+1],po.seg[0],po.seg[1])) crossed=true;
        if(!crossed&&r.name==='ramp'&&prevMask===1&&po.masks[0]===1&&ball.vy<-4){
          const c=closestOnSeg(ball.x,ball.y,po.seg[0],po.seg[1]);
          if(len(ball.x-c[0],ball.y-c[1])<0.45) crossed=true;
        }
        if(!crossed&&prevMask===2&&po.exit){
          const c=closestOnSeg(ball.x,ball.y,po.seg[0],po.seg[1]);
          if(len(ball.x-c[0],ball.y-c[1])<0.5) crossed=true;
        }
        // portal 有向：入口須上行、出口須下行（TRamp 有向邊）
        if(crossed&&prevMask===po.masks[0]&&ball.vy>2) crossed=false;
        if(crossed&&prevMask===po.masks[1]&&po.exit&&ball.vy<-2) crossed=false;
        if(crossed){
          ball.mask=prevMask===po.masks[0]?po.masks[1]:po.masks[0];
          if(ball.mask===2) ball.rampName=r.name;
          if(r.name==='s_ramp9'&&prevMask===2&&ball.mask===1){
            ball.x=-3.269; ball.y=-9.493; ball.vx=0; ball.vy=0;
          }
          if(r.name==='ramp'&&ball.mask===4&&!ball.rampScored){
            ball.rampScored=true; rampControl();
          }
          if(ball.mask===1) ball.rampScored=false;
        }
      }
      if(r.trigger&&prevMask===r.triggerMask){
        for(let i=0;i<path.length-1;i++){
          if(segCross(path[i],path[i+1],r.trigger[0],r.trigger[1])){
            if(r.name==='ramp') rampControl();
            break;
          }
        }
      }
    }
    // oneway 觸發：s_onewy1 gate1、s_onewy4 技能計分、s_onewy10 取消
    for(const sg of world.segs){
      if(sg.kind!=='oneway'||!(sg.mask&prevMask)) continue;
      if(!['s_onewy1','s_onewy4','s_onewy9','s_onewy10'].includes(sg.name)) continue;
      for(let i=0;i<path.length-1;i++){
        if(segCross(path[i],path[i+1],sg.a,sg.b)){
          const dirx=path[i+1][0]-path[i][0], diry=path[i+1][1]-path[i][1];
          if(dirx*sg.passDir[0]+diry*sg.passDir[1]<=0){
            if((sg.name==='s_onewy9'||sg.name==='s_onewy10')&&!cooled('oneway'+sg.name,0.3)) playSound(63,0.6);
            break; }
          if(sg.name==='s_onewy1'&&G.skillArmed&&!G.skillGate){
            G.skillGate=true; playSound(27); // skill gate1 soundwave14
            G.redeployUntil=G.time+10; // 常亮5+閃5
            p.fuelIdx=11; p.fuelTimer=FUEL_TIMES[11];
            p.reflex54Until=G.time+5; p.reflex25Until=G.time+5;
          }else if(sg.name==='s_onewy4'&&G.skillArmed){
            { const lit=['lite67']; const tl={1:'lite68',2:'lite69',3:'lite131',4:'lite132',5:'lite133'};
              for(let k=1;k<=5;k++) if(G.skillCount&(1<<k)) lit.push(tl[k]);
              for(const nm of lit) flashLight(nm,1,false); } // FlashWhenOn 1s 後滅 (control.cpp:1324)
            G.skillArmed=false;
            const cnt=[1,2,3,4,5].filter(k=>G.skillCount&(1<<k)).length;
            if(!G.tilt&&G.skillGate){ // count=1+trip數，0trip得15000 (control.cpp:1306)
              const pts=addScore(SKILL_SCORES[cnt]);
              setInfo(`技能發射\n${pts.toLocaleString()}`,3); playSound(20);
            }
          }else if(sg.name==='s_onewy10'){
            G.skillArmed=false; G.skillCount=0;
          }
          break;
        }
      }
    }
    for(const sn of world.sensors){
      if(!(sn.mask&(ball.mask||1))) continue;
      if(sn.kind==='rollover'){
        let hit=path.some(pt=>pointInPoly(pt[0],pt[1],sn.poly)||
          sn.poly.some((q,j)=>j<sn.poly.length-1&&len(pt[0]-closestOnSeg(pt[0],pt[1],q,sn.poly[j+1])[0],pt[1]-closestOnSeg(pt[0],pt[1],q,sn.poly[j+1])[1])<BALL_R));
        if(!hit) for(let i=0;i<path.length-1&&!hit;i++)
          for(let j=0;j<sn.poly.length-1;j++)
            if(segCross(path[i],path[i+1],sn.poly[j],sn.poly[j+1])){ hit=true; break; }
        if(hit) handleSensor(sn,ball,dt);
      }else if(sn.kind==='trip'||sn.kind==='flag'||sn.kind==='sink'||sn.kind==='kickback'){
        for(let i=0;i<path.length-1;i++){
          if(segCross(path[i],path[i+1],sn.a,sn.b)){
            const dirx=path[i+1][0]-path[i][0], diry=path[i+1][1]-path[i][1];
            if(sn.kind==='trip'&&sn.passDir){
              if(dirx*sn.passDir[0]+diry*sn.passDir[1]<=0) break;
            }
            if(sn.kind==='sink'){
              if(G.time<=(ball.noCaptureUntil||0)) break;
              const dx=sn.b[0]-sn.a[0], dy=sn.b[1]-sn.a[1], L=len(dx,dy)||1;
              if(dirx*(dy/L)+diry*(-dx/L)>=0) break; // 只迎面朝洞口 (TSink 有向邊)
            }
            handleSensor(sn,ball,dt); break; }
          if(sn.kind==='sink'){
            const mx=(sn.a[0]+sn.b[0])/2,my=(sn.a[1]+sn.b[1])/2;
            const c=closestOnSeg(mx,my,path[i],path[i+1]);
            if(G.time>(ball.noCaptureUntil||0)&&len(c[0]-mx,c[1]-my)<0.4){ handleSensor(sn,ball,dt); break; }
          }
          if(sn.kind==='kickback'){
            const c=closestOnSeg(ball.x,ball.y,sn.a,sn.b);
            if(len(ball.x-c[0],ball.y-c[1])<0.45){ handleSensor(sn,ball,dt); break; }
          }
        }
      }else if(sn.kind==='kickout'||sn.kind==='gravity'||sn.kind==='hole'){
        let hit=G.time>(ball.noCaptureUntil||0)&&len(ball.x-sn.x,ball.y-sn.y)<sn.capR;
        if(!hit) for(let i=0;i<path.length-1;i++){
          const c=closestOnSeg(sn.x,sn.y,path[i],path[i+1]);
          if(G.time>(ball.noCaptureUntil||0)&&len(c[0]-sn.x,c[1]-sn.y)<sn.capR){ hit=true; break; }
        }
        if(hit){
          if(sn.kind==='hole'){
            ball.state='captured'; ball.captureUntil=G.time+(G.ftMode?0:0.5); ball.fromRampHole=!G.tilt;
            ball.x=sn.x; ball.y=sn.y; ball.vx=0; ball.vy=0;
            ball.eject={x:sn.x,y:sn.y,vx:0,vy:0};
          }else handleSensor(sn,ball,dt);
        }
      }
      if(ball.state!=='live') break;
    }
  }
  advanceFlippers(dt);
  for(const ev of events){
    let best=G.balls[0],bd=1e9;
    for(const b of G.balls){ const d=len(b.x-(ev.x||0),b.y-(ev.y||0)); if(d<bd){bd=d;best=b;} }
    if(best) handleHit(ev,best);
  }
  for(let i=0;i<G.balls.length;i++) for(let j=i+1;j<G.balls.length;j++){
    const a=G.balls[i],b=G.balls[j];
    if(a.state==='live'&&b.state==='live'&&((a.mask||1)&(b.mask||1))){
      let dx=b.x-a.x,dy=b.y-a.y,d=len(dx,dy);
      // swept: 相對運動線段與半徑2R圓最近距離（pb.cpp BallToBallCollision）
      if(d>=BALL_R*2&&a.px!==undefined&&b.px!==undefined){
        const rx=(b.px-a.px), ry=(b.py-a.py);
        const mx=dx-rx, my=dy-ry, mm=mx*mx+my*my;
        if(mm>1e-9){ const t=clamp(-(rx*mx+ry*my)/mm,0,1);
          const cx=rx+mx*t, cy=ry+my*t, cd=len(cx,cy);
          if(cd<BALL_R*2&&cd>1e-6){ dx=cx; dy=cy; d=cd; } }
      }
      if(d<BALL_R*2&&d>1e-6){
        const nx=dx/d,ny=dy/d;
        if((a.vx-b.vx)*nx+(a.vy-b.vy)*ny>0){
          const avn=a.vx*nx+a.vy*ny, bvn=b.vx*nx+b.vy*ny;
          a.vx+=(bvn-avn)*nx; a.vy+=(bvn-avn)*ny;
          b.vx+=(avn-bvn)*nx; b.vy+=(avn-bvn)*ny;
        }
        const push=(BALL_R*2-d)/2;
        a.x-=nx*push; a.y-=ny*push; b.x+=nx*push; b.y+=ny*push;
      }
    }
  }
  if(G.tilt&&G.tiltAt!=null&&G.time-G.tiltAt>30){ for(const b of G.balls) if(b.state==='live') b.y=15; }
  if(G.state==='playing'){
    // 弱發射落回撞針：重新待發（不耗球）
    const b0=G.balls.find(b=>b.state==='live');
    if(!G.tilt&&G.balls.filter(b=>!b.locked).length===1&&b0&&b0.x<-6.4&&b0.y>11.2&&len(b0.vx,b0.vy)<4){
      b0.state='plunger'; b0.x=-7.021; b0.y=11.675; b0.vx=0; b0.vy=0; b0.mask=1;
      G.state='ready'; G.plungerCharge=0; // 弱發射不重置 skill/redeploy（TPlunger）
      setInfo('等待部署',2);
    }
    const before=G.balls.length;
    G.balls=G.balls.filter(b=>!(b.state==='live'&&b.y>14.14));
    if(G.balls.length<before){
      const active=G.balls.filter(b=>!b.locked);
      if(active.length===0){ onDrain(); }
      else if(G.multiball&&active.length===1){ G.multiball=false; setInfo('多球結束',2.5); }
    }
    // 逃出桌面救援
    for(const b of G.balls) if(b.state==='live'&&(b.x<-11||b.x>11||b.y<-16)){
      b.x=0;b.y=0;b.vx=0;b.vy=2;b.mask=1;
    }
    // 全圖層邊界守衛：頂部/側邊穿牆救援
    for(const b of G.balls) if(b.state==='live'&&(b.y<-13.8||Math.abs(b.x)>8.2)){
      b.x=clamp(b.x,-8.2,8.2); b.y=Math.max(b.y,-13.8);
      if(b.vy<0)b.vy*=-0.5; if(Math.abs(b.x)>=8.2)b.vx*=-0.5;
    }
    // mask2 坡道層邊界守衛：探針證實右側 x>8/頂部 y<-14 漏出
    for(const b of G.balls) if(b.state==='live'&&b.mask===2&&(b.x>7.6||b.y<-13.6)){
      b.mask=1; b.x=clamp(b.x,-7.6,7.6); b.y=Math.max(b.y,-13.6);
      if(b.vx>0)b.vx*=-0.5; if(b.vy<0)b.vy*=-0.5;
    }
    // stuck rescue（pb.cpp/control UnstuckBall）：逐球、cradle/plunger 區不處理、
    // 速度<0.8 持續0.5s 後給速度1隨機上半平面衝量；多次無效才重新 feed
    // cradle 判定用球到擋板線段的距離（原版 flipper AABB 概念），
    // 不能用整個下半區，否則兩擋板之間/排水口附近楔住永遠不救援
    const onFlipper=live=>flippers.some(f=>{
      const cap=flipperCapsule(f,f.angle);
      const c=closestOnSeg(live.x,live.y,cap.a,cap.b);
      return len(live.x-c[0],live.y-c[1])<1.0;
    });
    // 救援次數只算「同一次卡住」：球脫困後離開救援點夠遠、或正常打夠久就歸零
    // （原版 StuckCounter 在球移動超過 2*半徑後歸零；不歸零的話整局累積
    //   第 7 次救援會直接把球送回發射台）
    for(const live of G.balls){
      if(live.stuckCount>0&&live.lastRescue&&
         (len(live.x-live.lastRescue.x,live.y-live.lastRescue.y)>2.5||
          G.time-live.lastRescue.t>15)) live.stuckCount=0;
    }
    for(const live of G.balls){
      if(live.state!=='live'||len(live.vx,live.vy)>=0.8||(live.x<-6.4&&live.y>10)){ live.stuckT=0; continue; }
      if(onFlipper(live)){ live.stuckT=0; continue; }
      live.stuckT=(live.stuckT||0)+dt;
      if(live.stuckT>0.5){
        live.stuckCount=(live.stuckCount||0)+1;
        live.lastRescue={x:live.x,y:live.y,t:G.time};
        if(live.stuckCount>20){ live.state='plunger'; live.x=-7.021; live.y=11.675;
          live.vx=0; live.vy=0; live.mask=1; live.stuckCount=0; G.state='ready'; }
        else { const ang=(Math.random()*2-1)*Math.PI/2;
          live.vx=Math.sin(ang); live.vy=-Math.cos(ang); }
        live.stuckT=0;
      }
    }
    // 位置式卡球偵測：小範圍抖動（速度不低但位移小）也算卡住。
    // 用包圍盒視窗而非單一錨點：球在兩點間來回抖動、每次離錨點>0.6
    // 就重置計時的話永遠抓不到；包圍盒寬高都<1.2 持續3秒才算卡住
    for(const live of G.balls){
      if(live.state!=='live'||(live.x<-6.4&&live.y>10)){ live.win=null; continue; }
      if(onFlipper(live)){ live.win=null; continue; }
      const w=live.win;
      if(!w||Math.max(w.maxX,live.x)-Math.min(w.minX,live.x)>1.2||
              Math.max(w.maxY,live.y)-Math.min(w.minY,live.y)>1.2){
        live.win={minX:live.x,maxX:live.x,minY:live.y,maxY:live.y,t:G.time}; continue;
      }
      w.minX=Math.min(w.minX,live.x); w.maxX=Math.max(w.maxX,live.x);
      w.minY=Math.min(w.minY,live.y); w.maxY=Math.max(w.maxY,live.y);
      if(G.time-w.t>3){
        live.win=null;
        live.stuckCount=(live.stuckCount||0)+1;
        live.lastRescue={x:live.x,y:live.y,t:G.time};
        if(live.stuckCount>6){ live.state='plunger'; live.x=-7.021; live.y=11.675;
          live.vx=0; live.vy=0; live.mask=1; live.stuckCount=0; G.state='ready'; }
        else { // 朝桌面中心下方推出
          const dx=-live.x, dy=4; const L=len(dx,dy)||1;
          live.vx=dx/L*7; live.vy=dy/L*7; live.mask=1;
        }
      }
    }
  }
}

/* ---------- 繪製 ---------- */
let _tableZ=null,_spriteZ=null; const drawnSprites=[];
function decodeZ(b64){ if(!b64) return null;
  const bin=atob(b64), buf=new ArrayBuffer(bin.length), u8=new Uint8Array(buf);
  for(let i=0;i<bin.length;i++) u8[i]=bin.charCodeAt(i);
  return new Uint16Array(buf); }
function drawSprite(bmp,alpha){
  if(!bmp) return;
  drawnSprites.push(bmp);
  const im=spriteImgs[bmp.g];
  if(!im||!im.complete||!im.naturalWidth) return;
  if(alpha!==undefined) ctx.globalAlpha=alpha;
  ctx.drawImage(im,bmp.x-137,bmp.y-2);
  if(alpha!==undefined) ctx.globalAlpha=1;
}
const LIGHT_DELAY={};
for(const o of DATA.objects) if(o.name&&o.name.startsWith('lite')){
  const a=Object.fromEntries(o.attrs); LIGHT_DELAY[o.name]=[a[900]||0.1,a[901]||0.1]; }
function blinkPhase(name,elapsed,wasOn){ const d=LIGHT_DELAY[name]||[0.1,0.1];
  const ph=((elapsed%(d[0]+d[1]))+(d[0]+d[1]))%(d[0]+d[1]);
  return wasOn? ph>=d[0] : ph<d[1]; } // TLight flasher 先翻轉: 底層亮先滅900, 底層滅先亮901 (TLight.cpp:319-338)
function blinkOn(name,t){ return blinkPhase(name,t,false); }
function computeLights(){
  if(G.tilt) return new Set(blinkPhase('lite77',t0(),false)?['lite77']:[]); function t0(){return G.time-(G.tiltAt||0);} // tilt 時刻先亮0.8 // TILT 全燈熄滅
  const lit=new Set(), p=P(), t=G.time;
  if(G.lightOverride&&t<G.lightOverride.until){ if(G.lightOverride.on) for(const l of DATA.lights) lit.add(l.name); return lit; }
  if(t<(G.lightShowUntil||0)||G.state==='gameover'){
    // 燈光秀 (TLightGroup.cpp:145-174): 每0.2s約30%燈 TurnOnTimed(0.1-0.7s) 重疊熄滅, 其餘保留;
    // GameOver 每1.4s 每燈30%機率 toggle
    const go=G.state==='gameover', step=go?1.4:0.2, seed=Math.floor(t/step);
    if(!G._showState||G._showState.go!==go) G._showState={go,seed:-1,until:{},on:{}};
    const st=G._showState;
    if(st.seed!==seed){ // 只在跨步時擲一次, computeLights 多次呼叫不重擲
      for(let sd=Math.max(st.seed+1,seed-2);sd<=seed;sd++){
        let h=(sd*2654435761)>>>0;
        for(const l of DATA.lights){ h=(h*1103515245+12345)>>>0;
          if(h%100>70){ if(go) st.on[l.name]=!st.on[l.name];
            else { h=(h*1103515245+12345)>>>0; st.until[l.name]=sd*step+0.1+(h%1000)/1000*0.6; } } }
      }
      st.seed=seed;
    }
    if(go){ for(const n in st.on) if(st.on[n]) lit.add(n); return lit; }
    for(const n in st.until) if(t<st.until[n]) lit.add(n);
  }
  const grp=n=>DATA.lightGroups[n]||[];
  // 燃料條 0-11 -> 6格
  grp('fuel_bargraph').forEach((n,i)=>{
    if(G.state==='ready'){ lit.add(n); return; }
    const top=Math.floor(p.fuelIdx/2);
    if(p.fuelIdx>0&&(i<top||(i===top&&(p.fuelIdx%2===1||blinkPhase(n,t,true))))) lit.add(n); // 偶數頂格閃 0.1/0.1 先滅 (TLightBargraph.cpp:44)
  });
  // 技能發射燈（control.cpp:2203-2275,2606-2608）：
  // 待發 AnimationBackward 0.25s 單燈輪轉；過 gate1 後 lite67 常亮，
  // trip1-5 各點亮對應 lite68/69/131/132/133（非依序累亮）
  if(G.skillArmed){
    const names=grp('skill_shot_lights');
    if(!G.skillGate){
      const idx=(1+Math.floor(t/0.25))%names.length; // AnimationBackward 索引+1, 首格 lite68 (control.cpp:2608)
      if(names[idx]) lit.add(names[idx]);
    }else{
      lit.add('lite67');
      const tripLamp={1:'lite68',2:'lite69',3:'lite131',4:'lite132',5:'lite133'};
      for(let k=1;k<=5;k++) if(G.skillCount&(1<<k)) lit.add(tripLamp[k]);
    }
  }
  // 蟲洞：目標色箭頭+洞燈
  if(p.wormholeColor){
    for(const a of grp('bsink_arrow_lights')) lit.add(a); // 整組亮，顏色換箭頭圖
    for(const w of grp('worm_hole_lights')) lit.add(w);
    lit.add('lite110');
  }
  // 超空間等級 0-4 -> 亮 level 顆
  grp('hyperspace_lights').forEach((n,i)=>{ if(i<p.hyperLevel) lit.add(n); });
  // 目標組燈（正確映射）
  grp('bumper_target_lights').forEach((n,i)=>{ if(i<p.medalStage) lit.add(n); }); // medal 等級燈
  const groupLights={10:'top_circle_tgt_lights',13:'ramp_tgt_lights',16:'lchute_tgt_lights',19:'bpr_solotgt_lights'};
  for(const [start,lg] of Object.entries(groupLights)){
    const names=grp(lg);
    const flashing=p.soloClearAt[start]&&t<p.soloClearAt[start];
    for(let i=0;i<3;i++) if(p.litTargets.has(+start+i)&&names[i]&&(!flashing||blinkPhase(names[i],t-(p.soloClearAt[start]-2),true))) lit.add(names[i]); // 組滿 ThenStayOff 2 先滅
  }
  if(p.flagUp) lit.add('lite61');
  if((p.flagUp&&!p.flagScoreOff)||p.flagLights){ lit.add('lite19'); lit.add('lite20'); }
  if(p.jackpotOn) lit.add('lite60');
  if(p.bonusOn) lit.add('lite59');
  if(p.bonusHeld) lit.add('lite58');
  grp('top_target_lights').forEach((n,i)=>{ if(i<p.multLevel) lit.add(n); });
  // bumper 升級等級燈
  // 頂部航道 rollover 燈（control.cpp:1440-1448 roll3/2/1 -> lite8/9/10）
  if(p.topLaneLit.has('a_roll3')) lit.add('lite8');
  if(p.topLaneLit.has('a_roll2')) lit.add('lite9');
  if(p.topLaneLit.has('a_roll1')) lit.add('lite10');
  if(p.rampRollLit.has('a_roll110')) lit.add('lite169');
  if(p.rampRollLit.has('a_roll111')) lit.add('lite170');
  if(p.rampRollLit.has('a_roll112')) lit.add('lite171');
  // 軍銜 middle 9 / 進度 outer 18
  if(p.progress>=13){ const mid=grp('middle_circle'), sh=Math.floor(t/0.08)%9;
    for(let i=0;i<=p.rank;i++) if(mid[(i-sh+9)%9]) lit.add(mid[(i-sh+9)%9]); } // AnimationForward 0.08 圖案旋轉 (control.cpp:1198)
  else grp('middle_circle').forEach((n,i)=>{ if(i<=p.rank) lit.add(n); });
  if(p.activeState){ const outer=grp('outer_circle'), sh=Math.floor(t/0.08)%18;
    for(let i=0;i<p.progress;i++) if(outer[(i+sh)%18]) lit.add(outer[(i+sh)%18]); } // 接受使命 AnimationBackward 0.08 (control.cpp:4179)
  else grp('outer_circle').forEach((n,i)=>{ if(i<p.progress) lit.add(n); });
  // trek 燈（control.cpp:2609-2614）：feed 時 OffsetAnimationForward+
  // AnimationBackward 0.2s 追逐，遊戲中熄滅（非全程跑馬）
  if(G.state==='ready'||G.state==='gameover'||p.activeState===4||(p.activeState===10&&p.missionStage===0)){
    const li=Math.floor(t/0.2)%5;
    const ln=grp('l_trek_lights')[li], rn=grp('r_trek_lights')[li];
    if(ln)lit.add(ln); if(rn)lit.add(rn);
  }
  // goal 燈依 (state,stage) 查表, FlasherStartTimed 0 無限閃 0.1/0.1 (control.cpp 各 controller)
  const GOAL_LIGHTS={2:[[308,311]],3:[[317]],4:[[307]],5:[[303,309,315]],
    6:[[306],[304]],7:[[316],[314]],8:[[313],[]],9:[[306,308,310,313,319]],
    10:[[307],[308,311]],11:[[303],[304]],12:[[308]],13:[[301,302,307,316,320,321]],
    14:[[301,320]],15:[[305,312],[310]],16:[[],[],[]],17:[[300,322],[55,26,304,317]],
    18:[[303,309,315],[306,308,310,313,319],[301,302,307,316,320,321],[318],[317],[305,312],[],[304]]};
  if(p.activeState){ const stages=GOAL_LIGHTS[p.activeState]||[[]];
    const arr=stages[Math.min(p.missionStage,stages.length-1)]||[];
    const _gk=p.activeState+'/'+p.missionStage;
    if(p._goalKey!==_gk){ p._goalKey=_gk; p._goalAt=t; } // FlasherStartTimed 於階段進入時錨定相位
    for(const n of arr) if(blinkPhase('lite'+n,t-(p._goalAt||0),false)) lit.add('lite'+n);
    if(p.activeState===8&&p.missionStage>=1) for(const a of grp('bsink_arrow_lights')) if(blinkOn(a,t)) lit.add(a); // 組滿後箭頭全閃 (:4381)
    if(p.activeState===16){ const pair=[['lite3','lite7'],['lite4','lite5'],['lite2','lite6']][Math.min(p.missionStage,2)];
      for(const a of pair) if(blinkOn(a,t)) lit.add(a); } } // 機密箭頭依序 (:4068-4134)
  if(!p.activeState){ const nm=p.fuelIdx===0?'lite318':(p.selectedState?'lite317':'lite319');
    if(p._selKey!==nm){ p._selKey=nm; p._selAt=t; }
    if(blinkPhase(nm,t-(p._selAt||0),false)) lit.add(nm); } // 選定指示三選一無限閃, 相位錨定切換時刻 (control.cpp:4339-4363)
  if(p.lite16) lit.add('lite16');
  if(p.reflex54Until>t&&blinkPhase('lite54',t-(p.reflex54Until-5),false)) lit.add('lite54');
  if(p.reflex25Until>t&&blinkOn('lite25',t)) lit.add('lite25');
  if(p.grandArmed) lit.add('lite130');
  // lane / kickback / 特殊燈
  if(p.extraLights&&(p.extraLightTimer>5||blinkPhase('lite17',5-p.extraLightTimer,true))) lit.add('lite17');
  if(p.extraLights&&(p.extraLightTimer>5||blinkPhase('lite18',5-p.extraLightTimer,true))) lit.add('lite18'); // 55s on + 5s flash
  if(p.bonusLane.L) lit.add('lite27');
  if(p.bonusLane.R) lit.add('lite28');
  if((p.kickback.L||G.easyMode)&&(!p.kickFlashL||blinkPhase('lite30',t-p.kickFlashL,true))) lit.add('lite30'); // 外道後無限閃先滅
  if((p.kickback.R||G.easyMode)&&(!p.kickFlashR||blinkPhase('lite29',t-p.kickFlashR,true))) lit.add('lite29');
  if(p.gravityOn){ if(!p._gravAt)p._gravAt=t; if(blinkPhase('lite62',t-p._gravAt,false)) lit.add('lite62'); } else p._gravAt=0; // FlasherStart 無限閃 0.2/0.2 (control.cpp:2187)
  if(G.easyMode||(p.centerPostOn&&(p.centerPostTimer>5||blinkPhase('lite1',5-p.centerPostTimer,true)))) lit.add('lite1'); // easy常亮
  if(G.redeployArmed&&G.state==='playing'&&(G.redeployUntil===Infinity||G.time<G.redeployUntil-5||blinkPhase('lite200',t-(G.redeployUntil-5),true))) lit.add('lite200'); // 後段 ThenStayOff 先滅
  if(p.replayBall) lit.add('lite199');
  if(p.activeState) lit.add('lite198');
  else if(p.selectedState&&blinkOn('lite198',t)) lit.add('lite198');
  if(p.kickback.L&&((p.kickFlashL&&blinkPhase('lite196',t-p.kickFlashL,false))||(!p.kickFlashL&&t-(p.kickbackAtL||-99)<5&&blinkPhase('lite196',t-(p.kickbackAtL||0),false)))) lit.add('lite196');
  if(p.kickback.R&&((p.kickFlashR&&blinkPhase('lite195',t-p.kickFlashR,false))||(!p.kickFlashR&&t-(p.kickbackAtR||-99)<5&&blinkPhase('lite195',t-(p.kickbackAtR||0),false)))) lit.add('lite195');
  if(p.selectedState&&!p.activeState) lit.add('lite56'); // 已選定使命
  if(G.multiball){ if(!G._mbAt)G._mbAt=t; for(const nm of ['lite38','lite39','lite40']) if(blinkPhase(nm,t-G._mbAt,false)) lit.add(nm); } else G._mbAt=0; // 三顆同時無限閃 (control.cpp:1063)
  for(const [n,v] of Object.entries(G.flashLights)){ const [st,until,wasOn]=Array.isArray(v)?v:[0,v,false]; if(t>=until) delete G.flashLights[n]; else if(blinkPhase(n,t-st,wasOn)) lit.add(n); else lit.delete(n); }
  return lit;
}
function wrapText(text,x,y,maxW,lineH,align){
  ctx.textAlign=align||'left';
  let yy=y;
  for(const para of String(text).split('\n')){
    let line='';
    for(const ch of para){
      if(ctx.measureText(line+ch).width>maxW && line){ ctx.fillText(line,x,yy); yy+=lineH; line=ch; }
      else line+=ch;
    }
    ctx.fillText(line,x,yy); yy+=lineH;
  }
  return yy;
}
function render(){
  _checkMobile();
  if(_mobileLayout){ const vctx=canvas.getContext('2d'); ctx=_off.getContext('2d'); renderScene();
    ctx=vctx; ctx.imageSmoothingEnabled=false;
    ctx.drawImage(_off,0,0,365,470,0,0,365,470); // 只顯示桌面，右側面板隱藏
    const mi=document.getElementById('mobileInfo');
    if(mi){ const p=P();
      mi.innerHTML=`Step103　玩家 <span class="led">${G.cur+1}</span>　球 <span class="led">${p.ball}</span>　分數 <span class="led">${p.score.toLocaleString()}</span><br>${escHtml(currentInfo()||'').replace(/\n/g,'<br>')}${G.missionMsg?'<br><span style="color:#bfe3ff">'+escHtml(G.missionMsg).replace(/\n/g,'<br>')+'</span>':''}`; }
    return; }
  renderScene();
}
function renderScene(){
  const bp=document.getElementById('btnPlunger');
  if(bp) bp.style.display=(G.state==='ready')?'':'none';
  ctx.fillStyle='#000'; ctx.fillRect(0,0,568,470);
  // 撞桌桌面位移（原版桌面移動模型）：偏移衰減回正
  { const now=performance.now(), dtS=Math.min(0.05,(now-(G._shakeAt||now))/1000); G._shakeAt=now;
    const decay=Math.pow(0.82,dtS*60); G.shakeX=(G.shakeX||0)*decay; G.shakeY=(G.shakeY||0)*decay; }
  ctx.save(); ctx.translate(Math.round(G.shakeX),Math.round(G.shakeY));
  if(images.table.complete&&images.table.naturalWidth) ctx.drawImage(images.table,0,0);
  drawnSprites.length=0;
  const lit=computeLights();
  // 燈號
  ctx.save(); ctx.shadowColor='rgba(255,220,120,0.9)'; ctx.shadowBlur=6;
  for(const l of DATA.lights){
    if(!lit.has(l.name)) continue;
    const lo=byName[l.name];
    if(lo&&lo.states&&lo.states.length>1&&P().wormholeColor)
      drawSprite(lo.states[3-P().wormholeColor]||l.bmp);
    else drawSprite(l.bmp);
  }
  if(lit.has('lite192')){ // DAT 缺 bitmap，以光點補齊 trek 跑馬燈
    const gx=244-137, gy=39-2;
    const grad=ctx.createRadialGradient(gx,gy,0,gx,gy,9);
    grad.addColorStop(0,'rgba(255,240,180,0.95)');
    grad.addColorStop(1,'rgba(255,200,60,0)');
    ctx.fillStyle=grad; ctx.beginPath(); ctx.arc(gx,gy,9,0,7); ctx.fill();
  }
  ctx.restore();
  // 目標
  for(let n=1;n<=22;n++){
    const o=byName['a_targ'+n]; if(!o) continue;
    const states=o.states||[];
    if(n<=9&&world.disabledNames.has('a_targ'+n)) continue; // popup 已打下隱藏
    let idx=0;
    if(n>=10&&world.disabledNames.has('a_targ'+n)&&states.length>1) idx=1;
    drawSprite(states[idx]||o.bmp);
  }
  // 緩衝器
  for(let n=1;n<=7;n++){
    const o=byName['a_bump'+n]; if(!o) continue;
    const states=o.states||[];
    const lvl=n<=4?P().attackLvl:P().launchLvl;
    const at=G.anim['a_bump'+n];
    let idx=Math.min(states.length-1,2*lvl+((at&&G.time-at<0.1)?1:0));
    drawSprite(states[idx]||o.bmp);
  }
  // 旗幟、門、踢回器、彈回橡皮、中央柱、rollover
  for(const name of ['a_flag1','a_flag2','v_gate1','v_gate2','a_kick1','a_kick2','v_rebo1','v_rebo2','v_rebo3','v_rebo4','v_bloc1']){
    const o=byName[name]; if(!o) continue;
    if(name==='v_gate1'&&(P().kickback.L||G.easyMode)) continue; // easy gate 永開不畫門
    if(name==='v_gate2'&&(P().kickback.R||G.easyMode)) continue;
    if(name==='v_bloc1'&&!world.blockerOn) continue; // 柱體圖不閃，只閃lite1 (TBlocker.cpp)
    const states=o.states||[]; let idx=0;
    const at=G.anim[name];
    if(name.startsWith('v_rebo')&&!(at&&G.time-at<0.1)) continue;
    if(name.startsWith('a_flag')&&G.flagSpin[name]) idx=G.flagSpin[name].frame%Math.max(1,states.length);
    else if(name.startsWith('a_kick')){
      const t0=G.kickTimers[name];
      idx=(typeof t0==='number'&&G.time>=t0&&states.length>1)?1:0;
    }
    drawSprite(states[idx]||o.bmp);
  }
  // rollover sprite 為亮起覆蓋圖：僅對應燈亮時繪製
  const rollLit={a_roll1:P().topLaneLit.has('a_roll1'),a_roll2:P().topLaneLit.has('a_roll2'),
    a_roll3:P().topLaneLit.has('a_roll3'),a_roll4:P().extraLights,a_roll5:P().lite16,
    a_roll6:P().bonusLane.L,a_roll7:P().bonusLane.R,a_roll8:P().extraLights,
    a_roll9:P().bonusLane.L||P().bonusLane.R,
    a_roll110:P().rampRollLit.has('a_roll110'),a_roll111:P().rampRollLit.has('a_roll111'),
    a_roll112:P().rampRollLit.has('a_roll112')};
  for(const [name,on] of Object.entries(rollLit)){
    const o=byName[name]; if(o&&(on||(G.anim[name]&&G.time-G.anim[name]<0.35))) drawSprite(o.bmp);
  }
  // 擋板
  for(const f of flippers){
    const states=f.obj.states||[];
    let prog=(f.angle-f.rest)/(f.up-f.rest);
    prog=clamp(prog,0,1);
    const idx=Math.round(prog*(states.length-1));
    drawSprite(states[idx]||f.obj.bmp);
  }
  // 撞針
  {
    const o=byName['plunger'], states=o.states||[];
    const idx=Math.round(G.plungerCharge/(G.ftMode?50:100)*(states.length-1));
    drawSprite(states[idx]||o.bmp);
    if(G.state==='ready' && G.plungerCharge>0){
      const [bx,by]=proj(-7.02,11.62);
      ctx.fillStyle='#222'; ctx.fillRect(bx+10,by-60,6,60);
      const frac=G.plungerCharge/(G.ftMode?50:100);
      ctx.fillStyle=frac>0.85?'#f33':'#fd3';
      ctx.fillRect(bx+10,by-60*frac,6,60*frac);
    }
  }
  // 球
  for(const ball of G.balls){
    if(ball.state==='captured') continue;
    const pressY=ball.state==='plunger'?G.plungerCharge/(G.ftMode?50:100)*0.55:0;
    const [sx,sy]=proj(ball.x,ball.y+pressY,ball.z);
    const depth=projDepth(ball.x,ball.y,ball.z);
    const sizeIdx=[34.02,25.56,24.55,21.55,20.92,20.72,20.70].findIndex(t=>depth>=t);
    const im2=spriteImgs[ballSprites[clamp(sizeIdx<0?6:sizeIdx,0,6)]];
    const im=im2;
    if(im&&im.complete&&im.naturalWidth){
      // 原版 z-map 遮擋：球像素深度 >= 場景 z 時不畫（裝置蓋住球）
      if(_tableZ===null){ _tableZ=decodeZ(window.PINBALL_TABLE_Z)||false;
        _spriteZ=decodeZ(window.PINBALL_ZMAPS)||false; }
      const bx=Math.round(sx-im.width/2), by=Math.round(sy-im.height/2);
      if(_tableZ){
        if(!render._ballCv){ render._ballCv=document.createElement('canvas');
          render._ballCv.width=40; render._ballCv.height=40; }
        const bc=render._ballCv, bctx=bc.getContext('2d');
        bctx.clearRect(0,0,40,40); bctx.drawImage(im,0,0);
        let img; try{ img=bctx.getImageData(0,0,im.width,im.height); }
        catch(e){ _tableZ=false; ctx.drawImage(im,bx,by); continue; }
        const px=img.data;
        const ballDepth=(depth-19.5013065)*4303.9697;
        const zIdx=window.PINBALL_ZMAP_INDEX||{};
        for(let yy=0;yy<im.height;yy++) for(let xx=0;xx<im.width;xx++){
          const pi=(yy*im.width+xx)*4; if(!px[pi+3]) continue;
          const X=bx+xx, Y=by+yy;
          let z=0xffff;
          if(X>=0&&X<365&&Y>=0&&Y<470) z=_tableZ[Y*365+X];
          if(false&&_spriteZ) for(const sp of drawnSprites){ // sprite z 值域與球深度不相容，會全蓋球，停用
            const zi=zIdx[sp.g]; if(!zi) continue;
            const lx=X-(sp.x-137), ly=Y-(sp.y-2);
            if(lx>=0&&lx<zi[0]&&ly>=0&&ly<zi[1]){
              const zv=_spriteZ[zi[2]+ly*zi[0]+lx];
              if(zv<z) z=zv;
            }
          }
          if(z<=ballDepth) px[pi+3]=0;
        }
        bctx.putImageData(img,0,0);
        ctx.drawImage(bc,0,0,im.width,im.height,bx,by,im.width,im.height);
        { let vis=0,tot=0; for(let i=3;i<px.length;i+=4){ if(px[i])vis++; }
          if(vis<40){ ctx.save(); ctx.globalAlpha=0.45; ctx.drawImage(im,bx,by); ctx.restore(); } } // 完全被蓋時半透明提示
      }else ctx.drawImage(im,bx,by);
    }
    else { ctx.fillStyle='#ddd'; ctx.beginPath(); ctx.arc(sx,sy,6,0,7); ctx.fill(); }
  }
  ctx.restore();
  // 右側面板
  const px=365, py=38;
  if(images.background.complete&&images.background.naturalWidth) ctx.drawImage(images.background,px,py);
  const p=P();
  const drawDigits=(str,x,y)=>{ for(const ch of String(str)){ const g=digitSprites[ch.charCodeAt(0)-48];
    const im=spriteImgs[g]; if(im&&im.complete&&im.naturalWidth) ctx.drawImage(im,x,y); x+=15; } };
  drawDigits(p.ball,px+167,py+140);            // ballcount1 框
  drawDigits(G.cur+1,px+17,py+185);            // player_number1 框
  const scoreStr=String(p.score%1000000000);
  drawDigits(scoreStr,px+47+(9-scoreStr.length)*15,py+185);           // score1 框 135=9位
  ctx.textAlign='left'; ctx.font='14px "Microsoft JhengHei",sans-serif'; ctx.fillStyle='#ffe9a8';
  const info=currentInfo();
  wrapText(info,px+19,py+245,165,18);
  ctx.fillStyle='#bfe3ff'; ctx.font='13.5px "Microsoft JhengHei",sans-serif';
  wrapText(G.missionMsg,px+19,py+309,165,18);
  if(G.paused){
    ctx.fillStyle='rgba(0,0,0,0.6)'; ctx.fillRect(0,0,568,470);
    ctx.fillStyle='#fff'; ctx.font='bold 28px sans-serif'; ctx.textAlign='center';
    ctx.fillText('遊戲暫停',284,225);
    ctx.font='16px sans-serif'; ctx.fillText('F3 繼續',284,255);
  }
  if(G.tilt && G.state==='playing'){
    ctx.fillStyle='#f44'; ctx.font='bold 30px sans-serif'; ctx.textAlign='center';
    ctx.fillText('TILT!',182,120);
  }
}

/* ---------- 輸入 ---------- */
function pressFlipper(side,down){ if(G.demo&&!G._demoInput) return; if(G.paused&&down) return;
  const f=flippers[side==='L'?0:1];
  if(down && !f.pressed){ if(!G.tilt) playSound(60,0.7);
    // lane change：擋板輪轉頂部航道燈（左擋板向左、右擋板向右）
    if(G&&G.players&&!G.tilt){ const p=P(), names=['a_roll1','a_roll2','a_roll3'];
      if(G.time>=(p.topLaneFlashUntil||0)){
        const lit=names.map(n=>p.topLaneLit.has(n));
        const rot=side==='L'?[lit[1],lit[2],lit[0]]:[lit[2],lit[0],lit[1]];
        p.topLaneLit=new Set(names.filter((n,i)=>rot[i])); }
      if(G.time>=(p.rampLaneFlashUntil||0)){
        const rn=['a_roll110','a_roll111','a_roll112'];
        const rl=rn.map(n=>p.rampRollLit.has(n));
        const rr=side==='L'?[rl[1],rl[2],rl[0]]:[rl[2],rl[0],rl[1]];
        p.rampRollLit=new Set(rn.filter((n,i)=>rr[i])); } }
  }
  if(!down && f.pressed){ if(!G.tilt&&!G.paused) playSound(61,0.5); }
  f.pressed=down;
  ensureAudio();
}
function startCharge(){ if(G.paused) return;
  ensureAudio();
  if(G.demo) return; // 原版 demo 忽略玩家輸入
  if(G.state==='gameover'){ newGame(parseInt(document.getElementById('selPlayers').value,10)); return; }
  if(G._plungerHeld) return;
  // 原版非FT隨時可按播59 (TPlunger.cpp:68-76); FT限multiball非tilt, ready發射保留HTML便利
  if(G.ftMode&&G.state!=='ready'&&!(G.multiball&&!G.tilt)) return;
  G._plungerHeld=true; playSound(59,0.5);
  if(G.state==='ready'&&!G.charging) G.charging=true;
}
let KEYMAP={left:'KeyZ',right:'Slash',plunger:'Space',nudgeL:'KeyX',nudgeR:'Period',nudgeB:'ArrowUp'};
try{ const saved=JSON.parse(localStorage.getItem('pinball_keys')||'null');
  if(saved) for(const k of Object.keys(KEYMAP))
    if(typeof saved[k]==='string'&&/^[A-Za-z0-9]+$/.test(saved[k])&&
       !['F1','F2','F3','F4','F5','F6','F8','Escape'].includes(saved[k])) KEYMAP[k]=saved[k];
}catch(e){}
let remapHandler=null;
let remapPausedGame=false;
function remapKeys(){
  if(!G.paused){ togglePause(); remapPausedGame=true; }
  const labels={left:'左擋板',right:'右擋板',plunger:'撞針',nudgeL:'左撞桌',nudgeR:'右撞桌',nudgeB:'底撞桌'};
  showOverlay('<h2>玩家控制（F8）</h2><p>點選項目後按新按鍵，Esc 取消。</p>'+
    Object.keys(labels).map(k=>`<p><button data-remap="${k}">${labels[k]}：${escHtml(KEYMAP[k])}</button></p>`).join(''),
    ()=>{ if(remapPausedGame&&G.paused) togglePause(); remapPausedGame=false; });
  document.querySelectorAll('[data-remap]').forEach(btn=>{
    btn.onclick=()=>{
      btn.textContent='請按新按鍵…';
      if(remapHandler) document.removeEventListener('keydown',remapHandler,true);
      const RESERVED=['F1','F2','F3','F4','F5','F6','F8','Escape'];
      remapHandler=e=>{ e.preventDefault(); e.stopPropagation();
        document.removeEventListener('keydown',remapHandler,true); remapHandler=null;
        if(RESERVED.includes(e.code)) setInfo('該鍵為系統功能鍵，不可綁定',2);
        else if(Object.entries(KEYMAP).some(([k,v])=>k!==btn.dataset.remap&&v===e.code))
          setInfo('該鍵已被其他動作使用',2);
        else { KEYMAP[btn.dataset.remap]=e.code;
          try{localStorage.setItem('pinball_keys',JSON.stringify(KEYMAP));}catch(err){} }
        remapKeys(); };
      document.addEventListener('keydown',remapHandler,true);
    };
  });
}
function onBlur(){ for(const f of flippers) f.pressed=false;
  G.charging=false; G.plungerCharge=0; G._plungerHeld=false; keysDown.clear(); Music.stop(); }
window.addEventListener('blur',onBlur);
window.addEventListener('focus',()=>{ if(musicOn&&!G.paused&&G.state!=='gameover') Music.start(); });
document.addEventListener('visibilitychange',()=>{ if(document.hidden) onBlur();
  else if(musicOn&&!G.paused&&G.state==='playing') Music.start(); });
function releaseCharge(){
  if(G.paused){ G.charging=false; G._plungerHeld=false; return; }
  const held=G._plungerHeld; G._plungerHeld=false;
  if(G.charging && G.state==='ready') launchBall(); // launchBall 播34
  else if(held&&!G.demo) playSound(34,0.5); // 原版放開播 SoundIndexP2 (TPlunger.cpp:124-134)
  G.charging=false;
}
const keysDown=new Set();
document.addEventListener('keydown',e=>{
  audioUnlocked=true; ensureAudio();
  keysDown.add(e.code);
  const ovEl=document.getElementById('overlay');
  if(ovEl&&!ovEl.hidden){
    if(e.code==='Escape'){ e.preventDefault();
      const bc=document.getElementById('btnOverlayClose'); if(bc)bc.onclick&&bc.onclick(); else ovEl.hidden=true; return; }
    if(!['F1','F2','F3','F8'].includes(e.code)) return;
  }
  if(e.repeat){ if([KEYMAP.plunger,'ArrowUp','Space'].includes(e.code)) e.preventDefault(); return; }
  if(!G.paused&&!G.demo&&G.state!=='gameover'&&e.key&&(e.key.length===1||e.key==='Tab')){ // 原版每鍵都進11字buffer, 擋板鍵會打斷序列 (pb.cpp:586)
    G.cheatBuf=(G.cheatBuf+(e.key==='Tab'?'\t':e.key.toLowerCase())).slice(-11);
    const p=P();
    const cheat=(name,fn)=>{ if(G.cheatBuf.endsWith(name)){ G.cheatUsed=true; fn(); G.cheatBuf=''; } };
    cheat('hidden\ttest',()=>{ G.hiddenTest=!G.hiddenTest; setInfo(G.hiddenTest?'作弊模式開 (b加球/r升階/s加分)':'作弊模式關',2); }); cheat('hidden test',()=>{ G.hiddenTest=!G.hiddenTest; setInfo(G.hiddenTest?'作弊模式開 (b加球/r升階/s加分)':'作弊模式關',2); });
    cheat('gmax',()=>{ p.gravityOn=true; setInfo('重力井已啟用',2); });
    cheat('1max',()=>awardExtraBall());
    cheat('bmax',()=>{ G.infiniteBalls=!G.infiniteBalls; setInfo(G.infiniteBalls?'無限球':'無限球關閉',2); });
    cheat('rmax',()=>{ if(p.rank<8)p.rank++; playSound(55); setInfo('軍銜提升',2); });
    cheat('easy mode',()=>{ G.easyMode=!G.easyMode; syncWorldFlags(); setInfo(G.easyMode?'簡單模式':'簡單模式關閉',2); });
    if(G.ftMode&&G.cheatBuf.endsWith('quote')){ setInfo('「太空軍校生，永遠向前！」',4); G.cheatBuf=''; }
    if(G.ftMode&&G.cheatBuf.endsWith('credits')){ setInfo('3D Pinball — Space Cadet\nCinematronics 1994\nHTML 重製版',5); G.cheatBuf=''; }
  }
  if(G.cheatBuf&&['hidden test','easy mode','gmax','1max','bmax','rmax','quote','credits'].some(c=>c.startsWith(G.cheatBuf))&&
     e.key&&/[a-z]/i.test(e.key)&&e.code!=='KeyZ'&&e.code!==KEYMAP.plunger) return;
  if(G.hiddenTest&&!G.paused&&G.state==='playing'){
    const p=P();
    if(e.code==='KeyB'){ if(!G.balls.some(b=>b.state==='live'&&Math.abs(b.x-6)<0.36&&Math.abs(b.y-7)<0.36)){ G.balls.push({x:6,y:7,vx:0,vy:0,state:'live',mask:1,z:BALL_R}); G.multiball=true; } return; } // b需無球佔據 (pb.cpp:618)
    if(e.code==='KeyH'){ showHighScores(); return; }
    if(e.code==='KeyI'){ G.lightOverride={on:true,until:G.time+1}; return; } // TLightFtTmpOverrideOn 1s
    if(e.code==='KeyJ'){ G.lightOverride={on:false,until:G.time+1}; return; }
    if(e.code==='KeyR'){ if(p.rank<8)p.rank++; playSound(55); setInfo('軍銜提升',2); return; }
    if(e.code==='KeyS'){ addScore(Math.floor(Math.random()*1000000)); return; } // AddScore乘倍率
  }
  if(e.target&&(e.target.tagName==='SELECT'||e.target.tagName==='INPUT')) return;
  if(e.code===KEYMAP.left) pressFlipper('L',true);
  else if(e.code===KEYMAP.right){ pressFlipper('R',true); e.preventDefault(); }
  else if(e.code===KEYMAP.plunger){ if(!/hidden $|easy $/.test(G.cheatBuf||'')) startCharge(); e.preventDefault(); }
  else if(e.code===KEYMAP.nudgeL) nudgeStart('left',2,1);
  else if(e.code===KEYMAP.nudgeR) nudgeStart('right',-2,1);
  else if(e.code===KEYMAP.nudgeB){ nudgeStart('bottom',0,1); e.preventDefault(); }
  else switch(e.code){
    case 'F2': e.preventDefault(); newGame(parseInt(document.getElementById('selPlayers').value,10)); break;
    case 'F3': e.preventDefault(); togglePause(); break;
    case 'F4': e.preventDefault(); toggleFull(); break;
    case 'F8': e.preventDefault(); remapKeys(); break;
    case 'F9': e.preventDefault(); { const tb=document.getElementById('toolbar');
      if(tb) tb.style.display=tb.style.display==='none'?'':'none'; } break;
    case 'F1': e.preventDefault(); { const was=G.paused; if(!was) togglePause(); showHelp(()=>{ if(!was&&G.paused) togglePause(); }); } break;
    case 'F5': e.preventDefault(); toggleSound(); break;
    case 'F6': e.preventDefault(); toggleMusic(); break;
    case 'KeyM': if(!/(bm|gm|rm|1m)$/.test(G.cheatBuf||'')) toggleMusic(); break; // 作弊序列後綴不誤觸
    case 'KeyS': if(!/eas$/.test(G.cheatBuf||'')) toggleSound(); break; // easy mode 的 s 不誤觸
  }
});
document.addEventListener('keyup',e=>{
  keysDown.delete(e.code);
  if(e.code===KEYMAP.left) pressFlipper('L',false);
  else if(e.code===KEYMAP.right) pressFlipper('R',false);
  else if(e.code===KEYMAP.plunger) releaseCharge();
  else if(e.code===KEYMAP.nudgeL) nudgeEnd('left');
  else if(e.code===KEYMAP.nudgeR) nudgeEnd('right');
  else if(e.code===KEYMAP.nudgeB) nudgeEnd('bottom');
});
function bindTouch(el,down,up){
  if(!el) return;
  const active=new Set();
  el.addEventListener('pointerdown',e=>{ e.preventDefault();
    try{el.setPointerCapture(e.pointerId);}catch(err){}
    if(active.size===0) down(); active.add(e.pointerId); });
  const end=e=>{ e.preventDefault(); active.delete(e.pointerId); if(active.size===0) up(); };
  el.addEventListener('pointerup',end);
  el.addEventListener('pointercancel',end);
}
bindTouch(document.getElementById('touchLeft'),()=>pressFlipper('L',true),()=>pressFlipper('L',false));
bindTouch(document.getElementById('touchRight'),()=>pressFlipper('R',true),()=>pressFlipper('R',false));
bindTouch(document.getElementById('btnPlunger'),startCharge,releaseCharge);
bindTouch(document.getElementById('btnFlipL'),()=>pressFlipper('L',true),()=>pressFlipper('L',false));
bindTouch(document.getElementById('btnFlipR'),()=>pressFlipper('R',true),()=>pressFlipper('R',false));
bindTouch(document.getElementById('btnNudgeL'),()=>nudgeStart('left',2,1),()=>nudgeEnd('left'));
bindTouch(document.getElementById('btnNudgeR'),()=>nudgeStart('right',-2,1),()=>nudgeEnd('right'));
bindTouch(document.getElementById('btnNudgeB'),()=>nudgeStart('bottom',0,1),()=>nudgeEnd('bottom'));
document.addEventListener('contextmenu',e=>e.preventDefault()); // 鎖定右鍵選單
/* 手機解鎖音訊：Android Chrome 的觸控要在 pointerup/touchend/click 才算「使用者手勢」，
   pointerdown 不算；且擋板/撞針按鈕有 preventDefault，不會走到 canvas 或 btnNew，
   所以 audioUnlocked 永遠是 false → 完全沒聲音。改成全域捕捉任何一次手勢來解鎖。 */
['pointerup','touchend','click'].forEach(ev=>
  window.addEventListener(ev,()=>{ audioUnlocked=true; ensureAudio(); },{capture:true,passive:true}));
document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&audioUnlocked) ensureAudio(); });
canvas.addEventListener('pointerdown',e=>{
  audioUnlocked=true; ensureAudio();
  if(e.pointerType==='touch') return; // 觸控走 touchZone
  e.preventDefault();
  const r=canvas.getBoundingClientRect();
  const x=(e.clientX-r.left)/r.width*568;
  if(x>365) return; // 右側面板
  // 滑鼠左鍵=左擋板、右鍵=右擋板
  if(e.button===1){ startCharge(); canvas._mouseSides=canvas._mouseSides||{};
    canvas._mouseSides[1]='plunger'; return; } // 中鍵撞針
  if(e.button===3){ nudgeStart('left',2,1); return; } // 側鍵撞桌
  if(e.button===4){ nudgeStart('right',-2,1); return; }
  const side=e.button===2?'R':(e.button===0?'L':null);
  if(!side) return;
  canvas._mouseSides=canvas._mouseSides||{};
  canvas._mouseSides[e.button]=side; pressFlipper(side,true);
});
for(const ev of ['pointerup','pointercancel'])
  canvas.addEventListener(ev,e=>{
    const sides=canvas._mouseSides||{};
    if(sides[e.button]==='plunger'){ releaseCharge(); delete sides[e.button]; }
    else if(sides[e.button]){ pressFlipper(sides[e.button],false); delete sides[e.button]; } });
canvas.addEventListener('pointerleave',()=>{
  const sides=canvas._mouseSides||{};
  for(const b of Object.keys(sides)){ pressFlipper(sides[b],false); delete sides[b]; } });

/* ---------- 工具列 ---------- */
function togglePause(){
  if(!G) return;
  G.paused=!G.paused;
  if(G.paused){ G.info=''; G.missionMsg=''; setInfo('暫停',9999); }
  else setInfo('繼續',5); // 原版暫停/恢復訊息
  if(_master) _master.gain.value=G.paused?0:soundVol; // Sound::Deactivate
  if(G.paused) Music.stop();
  else { if(musicOn) Music.start();
    // 暫停中按住的鍵恢復後補觸發
    if(keysDown.has(KEYMAP.left)) pressFlipper('L',true);
    if(keysDown.has(KEYMAP.right)) pressFlipper('R',true);
    if(keysDown.has(KEYMAP.plunger)) startCharge(); }
  document.getElementById('btnPause').textContent=G.paused?'繼續 (F3)':'暫停 (F3)';
}
function toggleFull(){
  if(document.fullscreenElement) document.exitFullscreen().catch(()=>{});
  else { const st=document.getElementById('wrap');
    if(st.requestFullscreen) st.requestFullscreen().catch(()=>{}); }
}
function toggleSound(){
  soundOn=!soundOn; saveSettings();
  if(!soundOn) stopAllSounds();
  document.getElementById('btnSound').textContent='音效：'+(soundOn?'開':'關');
}
function toggleMusic(){
  musicOn=!musicOn; saveSettings();
  document.getElementById('btnMusic').textContent='音樂：'+(musicOn?'開':'關');
  if(musicOn&&!G.paused) Music.start(); else if(!musicOn) Music.stop();
}
function showHelp(onClose){
  showOverlay(`<h2>3D 彈珠台 — 太空軍校生</h2>
  <table>
  <tr><td>左擋板</td><td><b>Z</b></td><td>右擋板</td><td><b>/</b></td></tr>
  <tr><td>撞針</td><td><b>Space</b> 按住蓄力、放開發射</td><td>撞桌</td><td><b>X</b> 左 / <b>.</b> 右 / <b>↑</b> 底</td></tr>
  <tr><td>新局</td><td>F2</td><td>暫停</td><td>F3</td></tr>
  <tr><td>全螢幕</td><td>F4</td><td>改鍵</td><td>F8</td></tr>
  <tr><td>音樂/音效</td><td>M / S</td><td>演示</td><td>工具列</td></tr>
  </table>
  <p>音效音量 <input id="volSound" type="range" min="0" max="100" value="${Math.round(soundVol*100)}">
     音樂音量 <input id="volMusic" type="range" min="0" max="100" value="${Math.round(musicVol*100)}"><br>
     重力手感 <input id="gravScale" type="range" min="80" max="180" value="${Math.round(gravScale*100)}">（100=原版）</p>
  <p>手機：點台面左/右半邊打擋板，按住右下紅鈕蓄力發射。</p>
  <p>玩法：打使命目標（左側三顆）依軍銜選定使命，再打發射坡道接受；完成使命得晉升進度，滿18點升一階。
  燃料水位耗盡會放棄使命，打頂圈目標/坡道燃料航道補充。撞桌太多次會 TILT（取消墜毀獎分與重發資格）。
  打單獨目標開啟蟲洞，對色進入得重玩球/鎖球，鎖滿3顆進入多球。F8 可改鍵。</p>`,onClose);
  const vs=document.getElementById('volSound'), vm=document.getElementById('volMusic');
  if(vs) vs.oninput=()=>{ soundVol=vs.value/100; if(_master)_master.gain.value=soundVol; saveSettings(); };
  if(vm) vm.oninput=()=>{ musicVol=vm.value/100; if(Music.bus)Music.bus.gain.value=musicVol; saveSettings(); };
  const gs=document.getElementById('gravScale');
  if(gs) gs.oninput=()=>{ gravScale=gs.value/100; saveSettings(); };
}
{ const bm=document.getElementById('btnMenu');
  if(bm) bm.onclick=()=>{ document.getElementById('toolbar').classList.toggle('open'); bm.blur(); }; }
document.getElementById('btnNew').onclick=()=>{ audioUnlocked=true; ensureAudio();
  if(G.state==='between'&&G.pendingNext==='gameover') gameOver();
  document.getElementById('overlay').hidden=true;
  newGame(parseInt(document.getElementById('selPlayers').value,10)); };
document.getElementById('btnPause').onclick=togglePause;
document.getElementById('btnFull').onclick=toggleFull;
document.getElementById('btnSound').onclick=toggleSound;
document.getElementById('btnSound').textContent='音效：'+(soundOn?'開':'關');
document.getElementById('btnMusic').textContent='音樂：'+(musicOn?'開':'關');
document.getElementById('btnMusic').onclick=toggleMusic;
document.getElementById('btnHelp').onclick=()=>{ const was=G.paused; if(!was) togglePause(); showHelp(()=>{ if(!was&&G.paused) togglePause(); }); };
document.getElementById('selPlayers').onchange=e=>{ newGame(parseInt(e.target.value,10)); e.target.blur(); };
document.querySelectorAll('#toolbar button').forEach(b=>b.addEventListener('click',()=>b.blur()));
const btnScores=document.getElementById('btnScores');
if(btnScores) btnScores.onclick=()=>{ const was=G.paused; if(!was&&(G.state==='playing'||G.state==='ready')) togglePause();
  showHighScores(); overlayOnClose=()=>{ if(!was&&G.paused) togglePause(); }; };
const btnFT=document.getElementById('btnFT');
if(btnFT) btnFT.onclick=e=>{ G.ftMode=!G.ftMode;
  if(G.ftMode) for(const pl of G.players) pl.jackpotPool=Math.max(pl.jackpotPool,500000);
  else { for(const pl of G.players) pl.lockCount=0; G.balls=G.balls.filter(b=>!b.locked); }
  btnFT.textContent='Full Tilt 多球：'+(G.ftMode?'開':'關'); e.currentTarget.blur(); };
const btnDemo=document.getElementById('btnDemo');
if(btnDemo) btnDemo.onclick=()=>{ ensureAudio();
  if(G.demo){ G.demo=false; G.state='gameover'; G.gameOver=true; G.gameOverAt=G.time; G.balls=[]; G.charging=false; setInfo('遊戲結束\n按 F2 新局',10); return; } // pb.cpp:243-256 toggle 關閉回待機
  newGame(parseInt(document.getElementById('selPlayers').value,10)); G.demo=true; setInfo('演示模式',4); };

/* ---------- 主迴圈 ---------- */
newGame(1);
let lastTs=performance.now();
const padPrev={};
if(typeof setInterval==='function') setInterval(()=>{ const gp=navigator.getGamepads&&[...navigator.getGamepads()].find(x=>x&&x.connected);
  if(!gp) return; const b=i=>!!(gp.buttons[i]&&gp.buttons[i].pressed);
  const edge=(k,v,down,up)=>{ if(v&&!padPrev[k])down&&down(); if(!v&&padPrev[k])up&&up(); padPrev[k]=v; };
  edge('lb',b(4),()=>pressFlipper('L',true),()=>pressFlipper('L',false));
  edge('rb',b(5),()=>pressFlipper('R',true),()=>pressFlipper('R',false));
  edge('a',b(0),()=>startCharge(),()=>releaseCharge());
  edge('dl',b(14),()=>nudgeStart('left',2,1),()=>nudgeEnd('left')); edge('dr',b(15),()=>nudgeStart('right',-2,1),()=>nudgeEnd('right')); edge('du',b(12),()=>nudgeStart('bottom',0,1),()=>nudgeEnd('bottom'));
  edge('st',b(9),()=>togglePause());
},16);
function frame(ts){
  requestAnimationFrame(frame); // 先排下一幀，例外不凍結
  if(!G.lastTs) G.lastTs=ts;
  let dt=Math.min(0.05,(ts-G.lastTs)/1000); // 掉幀不慢動作
  G.lastTs=ts;
  const steps=Math.max(1,Math.ceil(dt/(1/120)));
  for(let i=0;i<steps;i++) update(dt/steps);
  render();
}
requestAnimationFrame(frame);
window.__pinball={get G(){return G;},newGame,launchBall,nudge,pressFlipper,update,world,handleSensor,missionEvent};
}
