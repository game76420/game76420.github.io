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
let gravScale=1.0; // 原版重力 11.986（用戶原則：跟原版相同），說明滑桿仍可調
const DRAG = 0.2;                      // DAT 屬性701，EXE 0x10173e7
const MAXV = 60;                       // BALL_R*200，EXE 0x1015642
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const len=(x,y)=>Math.hypot(x,y);

/* kicker 參數組（DAT cat400）：[401 觸發閾值, 402 boost]
   EXE 核心函式 0x1017883：impact>=401 時 vel += normal*402 */
const KICKERS={99:[5,15], // DAT 401=5,402=4，但 TTableLayer.cpp:72-73 硬編 Boost=15 覆寫 402
  337:[Infinity,35],339:[Infinity,35],341:[Infinity,35],
  343:[Infinity,35],371:[2.5,17],404:[2.5,12],431:[3,5],441:[3,5],468:[1,18],
  504:[Infinity,55],509:[Infinity,45],511:[Infinity,35],513:[Infinity,35]};

/* 原版 grid (TEdgeManager 10x15, Min(-8,-14), Advance(1.6,29/15)):
   place_in_grid Bresenham 插入, FindCollisionDistance 沿 ray box 搜尋 */
const GRID={minX:-8,minY:-14,advX:1.6,advY:29/15,maxX:10,maxY:15};
const boxX=x=>Math.max(0,Math.min(Math.floor((x-GRID.minX)/GRID.advX),GRID.maxX-1));
const boxY=y=>Math.max(0,Math.min(Math.floor((y-GRID.minY)/GRID.advY),GRID.maxY-1));
function gridBoxesLine(x0,y0,x1,y1){ // TLine::place_in_grid / FindCollisionDistance 共用 Bresenham
  const out=[]; let bx0=boxX(x0),by0=boxY(y0); const bx1=boxX(x1),by1=boxY(y1);
  const dirX=x0>=x1?-1:1, dirY=y0>=y1?-1:1;
  if(by0===by1){ if(dirX===1){while(bx0<=bx1)out.push([bx0++,by0]);}else{while(bx0>=bx1)out.push([bx0--,by0]);} }
  else if(bx0===bx1){ if(dirY===1){while(by0<=by1)out.push([bx0,by0++]);}else{while(by0>=by1)out.push([bx0,by0--]);} }
  else{ out.push([bx0,by0]);
    const dyDx=(y0-y1)/(x0-x1), precomp=-x0*dyDx+y0;
    const xBias=dirX===1?1:0, yBias=dirY===1?1:0;
    for(let ix=bx0,iy=by0;ix!==bx1||iy!==by1;){
      const yDiscrete=(iy+yBias)*GRID.advY+GRID.minY;
      const ylinear=((ix+xBias)*GRID.advX+GRID.minX)*dyDx+precomp;
      if(dirY===1?ylinear>=yDiscrete:ylinear<=yDiscrete){ iy+=dirY; if(ylinear===yDiscrete)ix+=dirX; }
      else ix+=dirX;
      out.push([ix,iy]);
    } }
  return out;
}
function gridBoxesCircle(cx,cy,r){ // edges_insert_circle: 圓 AABB box 範圍 (含 dir-1 擴張)
  const out=[];
  let x0=boxX(cx-r),y0=boxY(cy-r); const x1=Math.min(boxX(cx+r)+1,GRID.maxX-1),y1=Math.min(boxY(cy+r)+1,GRID.maxY-1);
  x0=x0-1<=0?0:x0-1; y0=y0-1<=0?0:y0-1;
  for(let ix=x0;ix<=x1;ix++)for(let iy=y0;iy<=y1;iy++)out.push([ix,iy]);
  return out;
}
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
      const a1303=o.attrs.find(x=>x[0]===1303);
      // 1303: [id, groupExp, ?, Pt0x,Pt0y, Pt1x,Pt1y, off]; Line1=TLine(Pt1,Pt0),
      // CollisionGroup=1<<groupExp (ramp=4 上層, s_ramp9=2 槽內) (TRamp.cpp:30-34)
      const trigger=a1303?[[a1303[3],a1303[4]],[a1303[5],a1303[6]]]:null;
      const triggerMask=a1303?(1<<Math.floor(a1303[1])):1;
      const portals=[];
      // TRamp.cpp:36-117: 1301/1302 各以 find_closest_edge 找最近 facet 邊
      // (maths.cpp:392-412, Pt0/Pt1 在 attr[4..7]); Line2/Line3 為該邊反向的
      // mask2 (visual CollisionGroup) 有向 portal 邊, 橫越後 mask=1301/1302
      // 目標層 (1<<attr[1]); facet 每邊建有向邊, 與 portal 對應的邊改掛
      // 目標層 mask (enabled=attr[2], 0 則不建), 其餘 mask2。facet 邊碰撞
      // 不反彈: TRamp::Collision 只設 RampFieldForce/CollisionOffset/mask2。
      const wallOf=id=>{const a=o.attrs.find(x=>x[0]===id); if(!a) return null;
        const pt0=[a[4],a[5]], pt1=[a[6],a[7]];
        let best=1e18, edge=null;
        facets.forEach((f,fi)=>{ for(let pt=0;pt<3;pt++){
          const p1=f.verts[pt], p2=f.verts[(pt+1)%3];
          const d=len(pt0[0]-p1[0],pt0[1]-p1[1])+len(pt1[0]-p2[0],pt1[1]-p2[1]);
          if(d<best){ best=d; edge={p1,p2,fi,pt}; } } });
        return {group:1<<Math.floor(a[1]),enabled:Math.floor(a[2]),offset:a[8],edge}; };
      const wall1=wallOf(1301), wall2=wallOf(1302);
      const zFlag=Math.floor((o.attrs.find(a=>a[0]===1305)||[])[1]||0);
      for(const [wall,exit] of [[wall1,false],[wall2,true]]){
        if(!wall||!wall.edge) continue;
        portals.push({seg:[wall.edge.p1,wall.edge.p2],masks:[2,wall.group],
          fwdMask:wall.group,exit});
        // Line2/Line3: wallStart(=edge.p2) -> wallEnd(=edge.p1), mask2
        segs.push({kind:'rampportal',name,a:wall.edge.p2,b:wall.edge.p1,
          tang:0,rest:0,c:Infinity,d:0,mask:mask,obj:o,segIdx:-1,
          targetMask:wall.group,zFlag,zOffset:wall.offset});
      }
      facets.forEach((f,fi)=>{
        for(let pt=0;pt<3;pt++){
          const p1=f.verts[pt], p2=f.verts[(pt+1)%3];
          let edgeMask=mask; // visual CollisionGroup (mask2)
          if(wall1&&wall1.edge&&p1===wall1.edge.p1&&p2===wall1.edge.p2){
            if(!wall1.enabled) continue; edgeMask=wall1.group;
          }else if(wall2&&wall2.edge&&p1===wall2.edge.p1&&p2===wall2.edge.p2){
            if(!wall2.enabled) continue; edgeMask=wall2.group;
          }
          segs.push({kind:'rampfacet',name,a:p1,b:p2,tang:0,rest:0,
            c:Infinity,d:0,mask:edgeMask,obj:o,segIdx:fi*3+pt,facet:f});
        }
      });
      if(trigger) segs.push({kind:'ramptrigger',name,a:trigger[1],b:trigger[0],
        tang:0,rest:0,c:Infinity,d:0,mask:triggerMask,obj:o,segIdx:-2});
      // Field box 照 TRamp Sic 公式: yMin/xMax/yMax 皆與 xMin 取 min/max
      // (TRamp.cpp:84-96, yMin=...,xMin) // Sic), edges_insert_square 插入
      let xMin=1e9,yMin=1e9,xMax=-1e9,yMax=-1e9;
      for(const f of facets){ const [v1,v2,v3]=f.verts;
        xMin=Math.min(Math.min(Math.min(v3[0],v1[0]),v2[0]),xMin);
        yMin=Math.min(Math.min(Math.min(v3[1],v1[1]),v2[1]),xMin); // Sic
        xMax=Math.max(Math.max(Math.max(v3[0],v1[0]),v2[0]),xMin); // Sic
        yMax=Math.max(Math.max(Math.max(v3[1],v1[1]),v2[1]),xMin); } // Sic
      ramps.push({name,facets,portals,trigger,triggerMask,fieldBox:{xMin,yMin,xMax,yMax},obj:o});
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
      // install_wall offset=CollisionCompOffset=BALL_R，沿 PerpC=(dy,-dx)/L 偏移
      // (TCollisionComponent.cpp:28-30, TEdgeSegment::install_wall, TLine::Offset)
      const perp=[dy/L,-dx/L];
      sensors.push({kind:'trip',name,a:pts[0],b:pts[1],passDir:[-dy/L,dx/L],perp,
        a2:[pts[0][0]+perp[0]*BALL_R,pts[0][1]+perp[1]*BALL_R],
        b2:[pts[1][0]+perp[0]*BALL_R,pts[1][1]+perp[1]*BALL_R],mask,obj:o}); continue;
    }
    if(name.startsWith('v_sink')){
      const c=(o.attrs.find(a=>a[0]===601)||[]);
      const dx=pts[1][0]-pts[0][0], dy=pts[1][1]-pts[0][1], L=len(dx,dy)||1;
      const perp=[dy/L,-dx/L];
      sensors.push({kind:'sink',name,a:pts[0],b:pts[1],ex:c[1],ey:c[2],perp,
        a2:[pts[0][0]+perp[0]*BALL_R,pts[0][1]+perp[1]*BALL_R],
        b2:[pts[1][0]+perp[0]*BALL_R,pts[1][1]+perp[1]*BALL_R],mask,obj:o}); continue;
    }
    if(name.startsWith('a_flag')){
      sensors.push({kind:'flag',name,a:pts[0],b:pts[1],mask,obj:o}); continue;
    }
    if(name.startsWith('a_kick')){
      const dx=pts[1][0]-pts[0][0], dy=pts[1][1]-pts[0][1], L=len(dx,dy)||1;
      const perp=[dy/L,-dx/L];
      sensors.push({kind:'kickback',name,a:pts[0],b:pts[1],perp,
        a2:[pts[0][0]+perp[0]*BALL_R,pts[0][1]+perp[1]*BALL_R],
        b2:[pts[1][0]+perp[0]*BALL_R,pts[1][1]+perp[1]*BALL_R],mask,obj:o});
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
  for(const sg of segs) sg._boxes=new Set(gridBoxesLine(sg.a[0],sg.a[1],sg.b[0],sg.b[1]).map(b=>b[0]+','+b[1]));
  for(const c of circles) c._boxes=new Set(gridBoxesCircle(c.x,c.y,BALL_R+c.r).map(b=>b[0]+','+b[1]));
  for(const sn of sensors) if(sn.capR!==undefined) sn._boxes=new Set(gridBoxesCircle(sn.x,sn.y,sn.capR).map(b=>b[0]+','+b[1]));
  return {segs,circles,sensors,ramps,byName,tilt:false,useGrid:false,
          disabledNames:new Set(),gateArmed:{L:true,R:true},blockerOn:false};
}

/* ---------- 幾何工具 ---------- */
function closestOnSeg(px,py,a,b){
  const dx=b[0]-a[0], dy=b[1]-a[1];
  const t=clamp(((px-a[0])*dx+(py-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
  return [a[0]+dx*t, a[1]+dy*t, t];
}
function segCross(p1,p2,a,b){
  // 端點容許: 接觸端點/共線重疊亦算橫越 (原版 ray_intersect_line 含 Min/MaxCoord 端點)
  const eps=1e-9;
  const d1=(b[0]-a[0])*(p1[1]-a[1])-(b[1]-a[1])*(p1[0]-a[0]);
  const d2=(b[0]-a[0])*(p2[1]-a[1])-(b[1]-a[1])*(p2[0]-a[0]);
  const d3=(p2[0]-p1[0])*(a[1]-p1[1])-(p2[1]-p1[1])*(a[0]-p1[0]);
  const d4=(p2[0]-p1[0])*(b[1]-p1[1])-(p2[1]-p1[1])*(b[0]-p1[0]);
  const sgn=v=>v>eps?1:(v<-eps?-1:0);
  const s1=sgn(d1),s2=sgn(d2),s3=sgn(d3),s4=sgn(d4);
  if(s1*s2<0&&s3*s4<0) return true;
  const on=(p,q,r)=>Math.min(p[0],r[0])-1e-9<=q[0]&&q[0]<=Math.max(p[0],r[0])+1e-9&&
                     Math.min(p[1],r[1])-1e-9<=q[1]&&q[1]<=Math.max(p[1],r[1])+1e-9;
  if(s1===0&&on(a,p1,b)) return true;
  if(s2===0&&on(a,p2,b)) return true;
  if(s3===0&&on(p1,a,p2)) return true;
  if(s4===0&&on(p1,b,p2)) return true;
  return false;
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
  if(c<0){ // 已在圓內 (maths.cpp:92-128 ray_intersect_circle):
    // Tca<0 (背離圓心) 不命中; 接近中回負距離入口點, 不做 pen 推出
    if(ox*vx+oy*vy>=0) return null;
    const t=(-b-Math.sqrt(Math.max(0,b*b-4*a*c)))/(2*a);
    const hx=px+vx*t-cx, hy=py+vy*t-cy, d=len(hx,hy)||1;
    return {t,nx:hx/d,ny:hy/d};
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
  // maths.cpp:165-196 ray_intersect_line: distance>=-MinDistance(0.002) 才命中;
  // 已穿透偏移線超過 0.002 則不命中 (子步穿透), 不做 pen 推出。
  if(t>=-0.002/len(vx,vy)&&u>=0&&u<=1) return {t,nx,ny};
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

/* ---------- 物理步進：力場一次 + 原版距離子步 (pb.cpp:336-463) ----------
   ballSteps=ceil(speed*dt/BallHalfRadius)-1; 每子步 ray.MaxDistance=
   BallHalfRadius(0.15) 或末段餘量, distanceSum<BallHalfRadius 內反覆搜尋且
   MaxDistance 不隨 distanceSum 扣減 (可 overshoot); ray.CollisionMask 在
   子步開始時固定, 子步內 mask 變更 (portal/facet) 不更新 ray mask;
   already_hit/not_again + EdgeCollisionResetFlag 跨幀保留 (TBall.cpp:93-119,
   pb.cpp:443-451): not_again 邊只排除下一次搜尋, 之後清單被重置邏輯清除;
   distance<=0 或 CollisionDisabled 只結束該子步 (pb.cpp:460-461)。
   s_ramp9 出口: 槽內 portal 邊在頂牆 offset 線後約 0.014, 直線競速必先撞
   頂牆; 入口 facet 邊寬於槽口, 球在槽外左側橫越 facet 後, 子步 stale
   rayMask 使其同子步穿過 mask2 左牆, 之後沿左牆外側上行並由 portal 左段
   穿出。原版即靠上述子步/stale mask/穿透/already_hit, 非導引或 portal
   offset。 */
function stepBall(ball,world,flippers,events,dt,others){ ball.now=world.now||0;
  ball.boostedThisStep=false; const hitFlippers=[]; // Step119 小陣列免 Set 配置 if(ball.flipperCd>0)ball.flipperCd--;
  ball.collisionDisabled=false; // pb.cpp:377 每幀重置 CollisionDisabledFlag
  if(!ball._collisions) ball._collisions=[]; // TBall::Collisions[16] 跨幀保留
  if(ball._resetFlag===undefined) ball._resetFlag=false;
  const kickHit=[]; // kickback 感應事件同幀只發一次 (非 already_hit)
  const notAgain=edge=>{ // TBall::not_again (TBall.cpp:93-108)
    const c=ball._collisions;
    if(c.length<16) c.push(edge);
    else{ for(let i=0;i<8;i++) c[i]=c[i+8]; c[8]=edge; c.length=9; }
    ball._resetFlag=true;
  };
  ball.px=ball.x; ball.py=ball.y;
  ball.path=[[ball.x,ball.y]];
  // 力場加速度（EXE 0x10173e7）：重力 - 線性阻力 + x 隨機抖動
  if(dt>0.01&&len(ball.vx,ball.vy)<0.8) dt=0.01; // 原版慢球截斷 (pb.cpp:374-376)
  const sp0=len(ball.vx,ball.vy);
  const ax=-ball.vx*DRAG+(Math.random()-0.5)*sp0*DRAG+(ball.extraAx||0);
  const ay=GRAV*gravScale-ball.vy*DRAG+(ball.extraAy||0);
  ball.extraAx=0; ball.extraAy=0;
  ball.vx+=ax*dt; ball.vy+=ay*dt;
  clampSpeed(ball); // MAXV 只在力積分後截斷 (pb.cpp:391-392)
  const totalDist=len(ball.vx,ball.vy)*dt; // ballStepsDistance (pb.cpp:394)
  const ballSteps=Math.max(0,Math.ceil(totalDist/(BALL_R*0.5))-1); // pb.cpp:395
  let elapsed=0;
  for(let step=0;step<=ballSteps;step++){
    if(ball.collisionDisabled) break; // pb.cpp:420
    const rayMask=ball.mask||1; // ray.CollisionMask 子步開始固定 (pb.cpp:422)
    const maxDist=ballSteps<=step?totalDist-ballSteps*(BALL_R*0.5):BALL_R*0.5; // pb.cpp:428-435
    for(let distSum=0,guard=0;distSum<BALL_R*0.5&&guard<128;guard++){
    const spd=len(ball.vx,ball.vy);
    if(spd<1e-9) break;
    const remaining=maxDist/spd; // 本次搜尋 MaxDistance 的時間等價, 不扣 distSum
    let best=null;
    // 線段
    const bmask=rayMask;
    const _gridBoxes=world.useGrid?new Set(gridBoxesLine(ball.x,ball.y,
      ball.x+ball.vx*remaining,ball.y+ball.vy*remaining).map(b=>b[0]+','+b[1])):null;
    const _inGrid=e=>!_gridBoxes||!e._boxes||[..._gridBoxes].some(k=>e._boxes.has(k));
    for(const s of world.segs){
      if(!_inGrid(s)) continue;
      if(!(s.mask&bmask)) continue;
      if(ball._collisions.includes(s)) continue; // already_hit (TEdgeManager.cpp:81)
      if(world.disabledNames&&world.disabledNames.has(s.name)) continue;
      if(s.kind==='gate'){ // 武裝=閘門放行不碰撞；解除武裝=牆
        const side=s.name==='v_gate1'?'L':'R';
        if(world.gateArmed&&world.gateArmed[side]) continue;
      }
      if(s.name==='v_bloc1'&&!world.blockerOn) continue;
      if(s.front&&(ball.vx*s.front[0]+ball.vy*s.front[1])>=0) continue; // 單側邊背面穿過
      // Step119 AABB 預篩 (精確拒絕: 子步位移<=0.15+offset 0.3+穿透容差 <0.5 邊距, 不改判定)
      if(s._bb===undefined) s._bb=s.name==='table'?null:
        [Math.min(s.a[0],s.b[0]),Math.max(s.a[0],s.b[0]),Math.min(s.a[1],s.b[1]),Math.max(s.a[1],s.b[1])];
      if(s._bb&&(ball.x<s._bb[0]-0.5||ball.x>s._bb[1]+0.5||ball.y<s._bb[2]-0.5||ball.y>s._bb[3]+0.5)) continue;
      const h=s.name==='table'
        ? rayDirectedSeg(ball.x,ball.y,ball.vx,ball.vy,s.b,s.a,0)
        : (s.kind==='rampfacet'||s.kind==='rampportal'||s.kind==='ramptrigger')
          ? rayDirectedSeg(ball.x,ball.y,ball.vx,ball.vy,s.a,s.b,0) // TRamp TLine 無 Offset
          : rayDirectedSeg(ball.x,ball.y,ball.vx,ball.vy,s.a,s.b,BALL_R);
      if(h&&h.t<=remaining&&(!best||h.t<best.t)) best={...h,seg:s};
    }
    // 圓
    for(const c of world.circles){
      if(!_inGrid(c)) continue;
      if(!(c.mask&bmask)) continue;
      if(world.disabledNames&&world.disabledNames.has(c.name)) continue;
      if(c.name==='v_bloc1'&&!world.blockerOn) continue;
      if(Math.abs(ball.x-c.x)>BALL_R+c.r+0.5||Math.abs(ball.y-c.y)>BALL_R+c.r+0.5) continue; // Step119 AABB 預篩
      const h=rayCircle(ball.x,ball.y,ball.vx,ball.vy,c.x,c.y,BALL_R+c.r);
      if(h&&c.kind==='bumper'&&world.bumperLockUntil&&world.bumperLockUntil[c.name]>(ball.now||0)) h.d=0;
      if(h&&h.t<=remaining&&(!best||h.t<best.t)) best={...h,circle:c};
    }
    // 擋板：LineA/LineB 錐形 offset 有向邊 + base/tip 圓 + 擺動掃掠
    // (TFlipperEdge.cpp:66-90, maths.cpp:321-372 distance_to_flipper):
    // LineA 正面 tip->pivot, offset tip 0.4933 (0.1933+R) -> base 0.611
    // (0.311+R); LineB 背面 pivot->tip, offset base 0.611 -> tip 0.4933。
    for(const f of flippers){
      if(hitFlippers.includes(f)) continue; // already_hit: 同 tick 擋板邊只碰一次 (not_again)
      if(!(bmask&1)) continue; // TFlipperEdge CollisionGroup=1, 用 stale rayMask
      const retracting=f.omega!==0&&((f.side==='L')===(f.omega<0));
      const cap0=flipperCapsule(f,flipperAngleAt(f,elapsed));
      const ux=(cap0.b[0]-cap0.a[0])/f.length, uy=(cap0.b[1]-cap0.a[1])/f.length;
      // 正面法線 PerpC(LineA): L 為 (-uy,ux) 旋轉後之 A 側, R 經 swap 亦為正面
      let fnx=-uy, fny=ux; if(f.side==='R'){ fnx=uy; fny=-ux; }
      // 邊方向使 PerpC=正面法線: L LineA tip->pivot, R 經 A/B swap 為 pivot->tip
      const aTip=[cap0.b[0]+fnx*(BALL_R+f.r1),cap0.b[1]+fny*(BALL_R+f.r1)];
      const aBase=[cap0.a[0]+fnx*(BALL_R+f.r0),cap0.a[1]+fny*(BALL_R+f.r0)];
      const bTip=[cap0.b[0]-fnx*(BALL_R+f.r1),cap0.b[1]-fny*(BALL_R+f.r1)];
      const bBase=[cap0.a[0]-fnx*(BALL_R+f.r0),cap0.a[1]-fny*(BALL_R+f.r0)];
      const lineA=f.side==='L'?[aTip,aBase]:[aBase,aTip];
      const lineB=f.side==='L'?[bBase,bTip]:[bTip,bBase];
      // CollisionLinePerp: extend=LineA.PerpC, retract=LineB.PerpC (TFlipperEdge.cpp:150-159)
      const collPerp=retracting?[-fnx,-fny]:[fnx,fny];
      for(const [feature,[a,b]] of [['lineA',lineA],['lineB',lineB]]){
        const h=rayDirectedSeg(ball.x,ball.y,ball.vx,ball.vy,a,b,0);
        if(h&&h.t<=remaining&&(!best||h.t<best.t)){
          const hx=ball.x+ball.vx*h.t, hy=ball.y+ball.vy*h.t;
          best={...h,flipper:f,feature,face:feature==='lineA'?0:1,
            contactDist:len(hx-f.px,hy-f.py),
            boostDot:Math.max(0,collPerp[0]*h.nx+collPerp[1]*h.ny)}; // 線命中 dot=1
        }
      }
      for(const [ex,ey,er] of [[cap0.a[0],cap0.a[1],f.r0],[cap0.b[0],cap0.b[1],f.r1]]){
        const h=rayCircle(ball.x,ball.y,ball.vx,ball.vy,ex,ey,BALL_R+er);
        if(h&&h.t<=remaining&&(!best||h.t<best.t)){
          const hx=ball.x+ball.vx*h.t, hy=ball.y+ball.vy*h.t;
          const cross=(cap0.b[0]-cap0.a[0])*(hy-cap0.a[1])-(cap0.b[1]-cap0.a[1])*(hx-cap0.a[0]);
          best={...h,flipper:f,feature:'circle',face:(cross>=0)===(f.side==='L')?0:1,
            contactDist:len(hx-f.px,hy-f.py),
            boostDot:Math.max(0,collPerp[0]*h.nx+collPerp[1]*h.ny)}; } // 圓命中 PerpC·法線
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
            const svx=-f.omega*(cy-f.py), svy=f.omega*(cx-f.px);
            if(svx*ox+svy*oy>0||ball.vx*ox+ball.vy*oy<0){
              if(!best||tHit<best.t){
                const aux=Math.cos(ang), auy=Math.sin(ang);
                let afnx=-auy, afny=aux; if(f.side==='R'){ afnx=auy; afny=-aux; }
                const acp=retracting?[-afnx,-afny]:[afnx,afny];
                const onFront=ox*afnx+oy*afny>=0;
                const isLine=tpar>0&&tpar<1;
                best={t:tHit,nx:ox,ny:oy,flipper:f,
                  feature:isLine?(onFront?'lineA':'lineB'):'circle',
                  face:onFront?0:1,contactDist:len(bx-f.px,by-f.py),
                  boostDot:isLine&&((onFront&&!retracting)||(!onFront&&retracting))
                    ?1:Math.max(0,acp[0]*ox+acp[1]*oy)}; }
              break;
            }
          }
          if(tt>remaining) break;
        }
      }
    }
    // kickout/gravity/hole 圓邊納入搜尋迴圈 (TKickout/THole TCircle place_in_grid):
    // capR=306*r 圓 ray 命中即捕捉事件, 取代 post-step 鄰近捕捉。
    // world.captureActive(name) 由 update 設定 (gravityOn/busy/disabled/occupied);
    // 未設定時預設 active (harness 直跑 stepBall)。
    if(world.sensors) for(const sn of world.sensors){
      if(sn.kind!=='kickout'&&sn.kind!=='gravity'&&sn.kind!=='hole') continue;
      if(!_inGrid(sn)) continue;
      if(!(sn.mask&bmask)) continue;
      if(ball._collisions.includes(sn)) continue; // already_hit
      if(world.captureActive&&!world.captureActive(sn)) continue;
      if(Math.abs(ball.x-sn.x)>sn.capR+0.5||Math.abs(ball.y-sn.y)>sn.capR+0.5) continue; // Step119 AABB 預篩
      const h=rayCircle(ball.x,ball.y,ball.vx,ball.vy,sn.x,sn.y,sn.capR);
      if(h&&h.t<=remaining&&(!best||h.t<best.t)) best={...h,sensor:sn};
    }
    // 球-球 swept TOI 納入同一迴圈 (pb.cpp:787-806 BallToBallCollision:
    // 對方為半徑 2R 圓 TBall.cpp:183-188, 距離-0.002, mask 交集, AABB<0.9)
    if(others&&!ball.collisionDisabled){
      for(const o of others){
        if(o===ball||o.state!=='live') continue;
        if(!((o.mask||1)&(ball.mask||1))) continue; // BallToBall 用當下 CollisionMask (pb.cpp:780)
        if(Math.abs(o.x-ball.x)>=0.9||Math.abs(o.y-ball.y)>=0.9) continue;
        const h=rayCircle(ball.x,ball.y,ball.vx,ball.vy,o.x,o.y,BALL_R*2);
        if(!h) continue;
        const t=Math.max(0,h.t-(spd>0?0.002/spd:0)); // distance=max(0,d-0.002) (pb.cpp:787)
        if(t<=remaining&&(!best||t<best.t))
          best={t,nx:h.nx,ny:h.ny,ballOther:o};
      }
    }
    // EdgeCollisionResetFlag 重置邏輯在搜尋後、碰撞前 (pb.cpp:443-451)
    if(ball._resetFlag) ball._resetFlag=false;
    else{ ball._collisions.length=0; ball._resetFlag=true; }
    if(!best){
      ball.x+=ball.vx*remaining; ball.y+=ball.vy*remaining; // pb.cpp:452-456
      elapsed+=remaining;
      break;
    }
    const dist=best.t*spd; // signed distance, 可為負小量 (MinDistance 穿透)
    ball.x+=ball.vx*best.t; ball.y+=ball.vy*best.t;
    elapsed+=best.t;
    // basic_collision 落點 +法線*0.0005 (maths.cpp:258-261); facet/portal/
    // ball-ball 為精確交點 (TRamp.cpp:133-134, TBall.cpp:155), 不加推擠
    if(!best.ballOther&&!best.sensor&&!(best.seg&&(best.seg.kind==='rampfacet'||best.seg.kind==='rampportal'||best.seg.kind==='ramptrigger'))){
      ball.x+=best.nx*0.0005; ball.y+=best.ny*0.0005;
    }
    ball.path.push([ball.x,ball.y]);
    let impact=0;
    if(best.ballOther){
      // TBall::EdgeCollision (TBall.cpp:152-181): 等質量彈性交換法線分量,
      // 移動球 CollisionDisabledFlag=true 並停止本步 (pb.cpp:460 break)
      const o=best.ballOther;
      let nx=ball.x-o.x, ny=ball.y-o.y; const nd=len(nx,ny);
      if(nd>1e-9){ nx/=nd; ny/=nd;
        const avn=ball.vx*nx+ball.vy*ny, bvn=o.vx*nx+o.vy*ny;
        ball.vx+=(bvn-avn)*nx; ball.vy+=(bvn-avn)*ny;
        o.vx+=(avn-bvn)*nx; o.vy+=(avn-bvn)*ny;
      }
      ball.collisionDisabled=true;
    }else if(best.sensor){
      // TKickout/THole Collision: 捕捉, CollisionDisabledFlag 停本步;
      // 實際捕捉/計分由 update 事件處理 (handleSensor/hole 分支)
      notAgain(best.sensor);
      ball.collisionDisabled=true;
      if(events) events.push({type:'capture',name:best.sensor.name,sensor:best.sensor,ball});
    }else if(best.seg&&best.seg.kind==='ramptrigger'){
      // TRamp Line1: not_again, 不反彈不改 mask; 非 tilt 播 SoftHit+handler
      // (ramp=LaunchRampControl 計分, s_ramp9 無 handler 只播音)
      notAgain(best.seg);
      if(events&&!world.tilt) events.push({type:'ramptrigger',name:best.seg.name,ball});
    }else if(best.seg&&(best.seg.kind==='rampfacet'||best.seg.kind==='rampportal')){
      // TRamp::Collision (TRamp.cpp:130-176): not_again, 精確交點,
      // 不反彈不改速度, 不沿運動方向推擠過邊
      const s=best.seg; notAgain(s);
      if(s.kind==='rampfacet'){
        ball.mask=2; ball.rampName=s.name;
        ball.lastFacet={ramp:s.name,facet:s.facet};
        ball.z=s.facet.plane[0]*ball.x+s.facet.plane[1]*ball.y+BALL_R+s.facet.plane[2];
      }else{
        ball.mask=s.targetMask;
        if(s.zFlag) ball.z=BALL_R+s.zOffset; // BallZOffsetFlag (1305)
        if(s.targetMask!==2) ball.lastFacet=null;
      }
    }else if(best.seg){
      const s=best.seg;
      if(s.kind==='kickbackwall'&&events&&!kickHit.includes(s)){
        // TKickback 邊本身即感應邊: 接觸 (含靜置壓邊) 觸發 Collision,
        // 非 proximity 半徑 (TKickback.cpp:36-54, install_wall offset R)
        kickHit.push(s);
        events.push({type:'kickbackContact',name:s.name,ball,dirx:ball.vx,diry:ball.vy});
      }
      if(s.kind==='plunger'&&world.tilt){ // P3: tilt 球壓撞針全力射出，不套 tilt 抑制 (TPlunger.cpp:49-55)
        const boost=(world.maxPullback||100)*(1+Math.random()*0.1);
        impact=applyCollision(ball,best.nx,best.ny,s.rest,s.tang,0,boost,false,best.t<=0);
      }else
      impact=applyCollision(ball,best.nx,best.ny,s.rest,s.tang,s.c,s.d,world.tilt,best.t<=0);
      if(events&&impact>0.2) events.push({type:'hit',kind:s.kind,name:s.name,speed:impact,x:ball.x,y:ball.y,obj:s.obj});
    }else if(best.circle){
      const c=best.circle;
      // Step115: 鎖定狀態須在碰撞前判定。原版 TBumper::Fire 在首次
      // DefaultCollision 成功 (projSpeed>Threshold=2.5) 後才把 Threshold
      // 拉到 1e9 鎖 TimerTime=407=0.1s (TBumper.cpp:104-125); 若事件處理
      // 再查 lockUntil, 首次觸發會被自己剛設的鎖擋掉 (anim/音效永不觸發)。
      const wasLocked=c.kind==='bumper'&&world.bumperLockUntil&&world.bumperLockUntil[c.name]>(ball.now||0);
      impact=applyCollision(ball,best.nx,best.ny,c.rest,c.tang,c.c,best.d!==undefined?best.d:c.d,world.tilt,best.t<=0);
      if(c.kind==='bumper'&&impact>c.c&&!wasLocked&&!world.tilt){ world.bumperLockUntil=world.bumperLockUntil||{};
        world.bumperLockUntil[c.name]=(ball.now||0)+0.1; } // Fire 鎖 0.1s, 鎖定期間不延長; tilt 不 Fire
      if(events&&c.kind==='bumper'&&impact>0.2) events.push({type:'bumper',name:c.name,speed:impact,x:ball.x,y:ball.y,obj:c.obj,locked:!!wasLocked});
      else if(events&&impact>0.2) events.push({type:'hit',kind:c.kind,name:c.name,speed:impact,x:ball.x,y:ball.y,obj:c.obj});
    }else if(best.flipper){
      const f=best.flipper; hitFlippers.push(f); // already_hit
      // 材質354 切向0.5/彈性0.75；boost=803*max(0,面法線·法線)*|omega|*r/DistanceDiv
      const distDiv=f.length+BALL_R+f.r1;
      let d=0,c=Infinity,restF=0.75;
      const r=best.contactDist||0;
      // front/back: face0=pivot->tip 正面；retract 時正面翻轉 (TFlipperEdge)
      const retracting=f.omega!==0&&((f.side==='L')===(f.omega<0));
      const front=best.face===undefined?true:((best.face===0)!==retracting);
      if(f.omega) f._recoil=true; // FlipperCollision collisionFlag 反衝 (TFlipper.cpp:170-182), advanceFlippers 結算
      if(f.omega&&front&&r*r>1.01*(f.r0+BALL_R)*(f.r0+BALL_R)){ // already_hit: 同 tick 每擋板只 boost 一次
        // boost=803*dot*|MoveSpeed|*r/DistanceDiv; dot: 正面線命中=1,
        // 圓命中=CollisionLinePerp·法線 (TFlipperEdge.cpp:165-176)
        const dot=best.boostDot||0;
        if(dot>0){ // P8: 固定 MoveSpeed extend=travel/0.04、retract=travel/0.08 (TFlipperEdge.cpp:57-64)
          const moveSpeed=Math.abs(f.up-f.rest)/(retracting?0.08:0.04);
          d=0.9*dot*moveSpeed*r/distDiv;
          if(d>0){ c=-1; ball.boostedThisStep=true; hitFlippers.push(f); }
        }
      }
      if(!front){ d=0; c=Infinity; }
      if(f.omega&&d===0&&!front&&r>0.614) restF=0.75*Math.max(0,1-r/distDiv); // r>0.614才衰減 (TFlipperEdge.cpp:188) // 背面衰減；正面弱命中不衰減
      impact=applyCollision(ball,best.nx,best.ny,restF,0.5,c,d,false,false); // P8: flipper 路徑不查 tilt
      // 連續 boost 由反衝抑制: 碰撞子步擋板不前進反退 delta/(|MoveSpeed|*5)
      if(events&&impact>0.2) events.push({type:'flipperHit',side:f.side,speed:impact});
    }
    if(dist<=0||ball.collisionDisabled) break; // pb.cpp:460-461 只結束該子步
    distSum+=dist; // pb.cpp:462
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
canvas.tabIndex=0; // iframe 焦點: 進頁可直接鍵盤控制, 不用先點新局
function focusCanvas(){ try{ window.focus(); }catch(e){}
  try{ canvas.focus({preventScroll:true}); }catch(e){ try{canvas.focus();}catch(_){} } }
focusCanvas();
document.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch') return; // Step117: 觸控不 focus canvas, 避免捲動/pointercancel 干擾擋板感應
  const t=e.target;
  if(t&&t.closest&&t.closest('button,select,input,textarea,#overlay')) return; // 不搶 overlay/改鍵/hsName
  if(document.activeElement&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  focusCanvas();
},true);
/* Step114 hidden test 子功能 (winmain.cpp:334,907-978 / pb.cpp:618-647):
   dbg 為 winmain 靜態旗標, 跨局保留; drag 為 cheat_mode 左鍵/觸控拖球。 */
const dbg={fps:false,gr:false,palette:false,port:false,single:false};
let _cheatStringDispatch=0,_cheatSubDispatch=0; // Step118 選單/說明派送區分字串密技 vs 子鍵
function _clearDbg(){ dbg.fps=dbg.gr=dbg.palette=dbg.port=dbg.single=false;
  document.title='3D 彈珠台 — 太空軍校生'; } // 除錯 overlay 預設關、不跨局/關 hidden test 殘留
const _CHEAT_STRINGS=['hidden test','hidden\ttest','easy mode','gmax','1max','bmax','rmax','quote','credits'];
function _inCheatStringInput(){ // 字串密技輸入中 (選單派送或手打前綴) 不觸發 y/g/o/F12/F10
  if(_cheatSubDispatch>0) return false;
  if(_cheatStringDispatch>0) return true;
  const buf=(typeof G!=='undefined'&&G&&G.cheatBuf)||'';
  for(let len=1;len<=Math.min(11,buf.length);len++){
    const suf=buf.slice(-len);
    if(_CHEAT_STRINGS.some(c=>c.length>=len&&c.startsWith(suf))) return true; }
  return false; }
const dragBall={active:false,id:null,lastX:0,lastY:0,x:0,y:0};
const _fpsStat={frames:0,updates:0,prev:0,text:''};
const _grData=[]; // frame time ms 歷史 (gfrWindow=5s x 120UPS=600)
function ballset(dx,dy){ // pb::ballset (pb.cpp:268-280): sensitivity=7000, 全部 Active 球
  if(!G) return;
  for(const ball of G.balls) if((ball.state==='live'||ball.state==='plunger')&&!ball.locked){
    // Step118: ready 撞針球 (state='plunger') 也可拖, 拖動即轉 live/playing (原版 Active 球含撞針球)
    if(ball.state==='plunger'&&(dx||dy)){ ball.state='live'; if(G.state==='ready') G.state='playing'; }
    ball.vx=dx*7000; ball.vy=dy*7000; } // x 向左為正: 滑鼠右移 dx=(last-x)/w<0 -> vx<0 畫面右行
}
function dragBallStep(){ // winmain MainLoop mouse_down: 每幀以位移/視窗尺寸 ballset
  if(!dragBall.active) return;
  const w=innerWidth||canvas.width, h=innerHeight||canvas.height;
  ballset((dragBall.lastX-dragBall.x)/w,(dragBall.y-dragBall.lastY)/h);
  dragBall.lastX=dragBall.x; dragBall.lastY=dragBall.y;
}
function drawDebugOverlay(){
  if(!dbg.fps&&!dbg.gr&&!dbg.palette&&!dbg.port&&!dbg.single) return;
  const W=canvas.width,H=canvas.height;
  ctx.save(); ctx.textAlign='left'; ctx.textBaseline='top';
  if(dbg.port){ // F12 port_draw 碰撞邊除錯繪製 (decomp TEdgeSegment::port_draw 為空殼, HTML 視覺化)
    ctx.lineWidth=1;
    for(const sg of world.segs){ const a=proj(sg.a[0],sg.a[1]),b=proj(sg.b[0],sg.b[1]);
      ctx.strokeStyle=sg.mask===1?'rgba(0,255,255,.8)':sg.mask===2?'rgba(255,0,255,.8)':sg.mask===4?'rgba(255,255,0,.8)':'rgba(255,255,255,.8)';
      ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke(); }
    for(const c of world.circles){ const a=proj(c.x,c.y),e=proj(c.x+c.r+BALL_R,c.y);
      ctx.strokeStyle=c.mask===1?'rgba(0,255,0,.8)':'rgba(255,128,0,.8)';
      ctx.beginPath(); ctx.arc(a[0],a[1],Math.max(1,Math.abs(e[0]-a[0])),0,7); ctx.stroke(); }
    for(const f of flippers){ const a=proj(f.px,f.py),
        b=proj(f.px+Math.cos(f.angle)*f.length,f.py+Math.sin(f.angle)*f.length);
      ctx.strokeStyle='#ff4040'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke(); ctx.lineWidth=1; }
  }
  if(dbg.palette){ // o 調色盤測試圖 (winmain.cpp:915-932 plt 生成公式)
    const cell=Math.max(8,Math.floor(Math.min(W,320)/16));
    for(let i=0;i<256;i++){ let r,g,b;
      if(i<10){ r=g=b=i*25; } // 前10系統色 (display_palette 硬編, 此處灰階示意)
      else { const i1=i-10,i2=i1*8; let blue=i2,redGreen=i2;
        if(i2>255){ blue=255; redGreen=i1; } r=g=redGreen; b=blue; }
      ctx.fillStyle=`rgb(${r},${g},${b})`;
      ctx.fillRect(4+(i%16)*cell,24+Math.floor(i/16)*cell,cell,cell); }
    ctx.fillStyle='#fff'; ctx.font='12px monospace'; ctx.fillText('palette test (o)',4,4);
  }
  if(dbg.gr){ // g frame time 圖表 (winmain RenderFrameTimeDialog: target=1000/120, yMax=target*2)
    const gw=Math.min(300,W-8),gh=70,gx=4,gy=H-gh-4,target=1000/120,yMax=target*2;
    ctx.fillStyle='rgba(0,0,20,.85)'; ctx.fillRect(gx,gy,gw,gh);
    ctx.strokeStyle='#4a4f8a'; ctx.strokeRect(gx,gy,gw,gh);
    let avg=0,dev=0; for(const v of _grData){ avg+=v; dev+=Math.abs(target-v); }
    if(_grData.length){ avg/=_grData.length; dev/=_grData.length; }
    ctx.fillStyle='#fff'; ctx.font='11px monospace';
    ctx.fillText(`Frame Times avg ${avg.toFixed(3)}ms dev ${dev.toFixed(3)}ms target ${target.toFixed(3)}ms`,gx+4,gy+3);
    ctx.strokeStyle='#0f0'; ctx.beginPath();
    _grData.forEach((v,i)=>{ const x=gx+gw*i/Math.max(1,_grData.length-1),
      y=gy+gh-4-Math.min(v,yMax)/yMax*(gh-20); i?ctx.lineTo(x,y):ctx.moveTo(x,y); });
    ctx.stroke();
    ctx.strokeStyle='rgba(255,255,0,.6)'; ctx.beginPath();
    const ty=gy+gh-4-target/yMax*(gh-20); ctx.moveTo(gx,ty); ctx.lineTo(gx+gw,ty); ctx.stroke();
  }
  if(dbg.fps){ ctx.fillStyle='rgba(0,0,20,.85)'; ctx.fillRect(0,0,W,20);
    ctx.fillStyle='#fff'; ctx.font='13px monospace';
    ctx.fillText(_fpsStat.text||'Updates/sec = -- Frames/sec = --',6,3); }
  if(dbg.single){ ctx.fillStyle='rgba(120,0,0,.85)'; ctx.fillRect(W-150,20,150,20);
    ctx.fillStyle='#fff'; ctx.font='12px monospace'; ctx.fillText('single_step F1/F10',W-144,23); }
  ctx.restore();
}
const _canvasCtx=canvas.getContext('2d',{alpha:false,desynchronized:true}); // Step119 alpha:false 減少合成成本
let ctx=_canvasCtx;
const _perf={upd:0,ren:0,comp:0,present:0,frames:0,compFrames:0,baseHits:0,baseMiss:0}; // Step119 效能計數 (ms 累計)
let _mobileLayout=false;
const _mqCoarse=typeof matchMedia==='function'?matchMedia('(pointer:coarse)'):null;
const _mqNarrow=typeof matchMedia==='function'?matchMedia('(max-width:900px)'):null;
const _sceneSigCache=new Map(); // canvas -> 上一幀場景簽名 (方案B/ fallback 共用跳幀)
let _baseHash=null,_prevSprites=null; // Step119 base 快取/髒區 diff (宣告須在 _checkMobile 呼叫前)
function _checkMobile(){ const m=((_mqCoarse&&_mqCoarse.matches)||(_mqNarrow&&_mqNarrow.matches))||(typeof innerWidth==='number'&&innerWidth<=900);
  if(m!==_mobileLayout){ _mobileLayout=m; canvas.width=m?365:568; canvas.height=470;
    _sceneSigCache.delete(canvas); _baseHash=null; _prevSprites=null; fitCanvas(true); } } // resize 清空畫布, 簽名/base 快取失效
/* Step118: canvas 依 stage 實際可用尺寸等比填滿 (取代 100dvh-304 固定預留;
   iframe/DevTools responsive 短高時舊公式把台面壓到 ~110px) */
let _fitW=0,_fitH=0;
function fitCanvas(force){
  const stage=document.getElementById('stage'); if(!stage) return;
  const sw=stage.clientWidth, sh=stage.clientHeight;
  if(!sw||!sh) return;
  const aspect=(_mobileLayout?365:568)/470;
  let w=Math.min(sw,sh*aspect), h=w/aspect;
  w=Math.floor(w); h=Math.floor(h);
  if(!force&&w===_fitW&&h===_fitH) return;
  _fitW=w; _fitH=h;
  canvas.style.width=w+'px'; canvas.style.height=h+'px';
}
if(typeof addEventListener==='function'){
  addEventListener('resize',()=>{ _checkMobile(); fitCanvas(); });
  addEventListener('orientationchange',()=>setTimeout(()=>{ _checkMobile(); fitCanvas(true); },50));
  if(window.visualViewport) visualViewport.addEventListener('resize',()=>fitCanvas());
  document.addEventListener('fullscreenchange',()=>setTimeout(()=>fitCanvas(true),50));
  if(typeof ResizeObserver==='function'){ const st=document.getElementById('stage');
    if(st) new ResizeObserver(()=>fitCanvas()).observe(st); } // 工具列開合/iframe 尺寸變化
}
_checkMobile(); fitCanvas(true);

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
let savedPlayers=1, savedShowMenu=true, savedFT=false, hasFocus=true; // 狀態變數為真相, DOM 只反映
try{ const _set=JSON.parse(localStorage.getItem('pinball_settings')||'null');
  if(_set){ soundOn=_set.sound!==false; musicOn=_set.music!==false;
    if(typeof _set.soundVol==='number') soundVol=clamp(_set.soundVol,0,1);
    if(typeof _set.musicVol==='number') musicVol=clamp(_set.musicVol,0,1);
    if(typeof _set.gravScale==='number') gravScale=clamp(_set.gravScale,0.8,1.8);
    if(_set.players>=1&&_set.players<=4) savedPlayers=_set.players|0;
    if(typeof _set.showMenu==='boolean') savedShowMenu=_set.showMenu;
    if(typeof _set.ft==='boolean') savedFT=_set.ft; } }catch(e){}
function saveSettings(){ try{
  localStorage.setItem('pinball_settings',
  JSON.stringify({sound:soundOn,music:musicOn,soundVol,musicVol,gravScale,
    players:savedPlayers,showMenu:savedShowMenu,ft:savedFT}));}catch(e){} }
function applyShowMenu(){ const tb=document.getElementById('toolbar'); if(!tb) return;
  if(savedShowMenu){ tb.style.display=''; } // 清 inline; 手機是否展開由 .open (☰) 決定, 不自動撐開
  else { tb.style.display='none'; tb.classList.remove('open'); } }
function masterGain(){ if(!_master){ _master=audioCtx.createGain(); _master.gain.value=soundVol;
  const comp=audioCtx.createDynamicsCompressor(); _master.connect(comp); comp.connect(audioCtx.destination);} return _master; }
const soundBuffers={};
let soundsPreloaded=false;
function preloadSounds(){
  if(soundsPreloaded||!audioCtx) return; soundsPreloaded=true;
  for(const g of Object.keys(DATA.sounds)) loadSound(g);
}
function ensureAudio(){
  if(!audioCtx){ try{ audioCtx=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){}
    if(audioCtx&&audioCtx.addEventListener) audioCtx.addEventListener('statechange',()=>{
      // Step118: context 轉 running 後補啟音樂 (autoplay 解鎖/失焦恢復)
      if(audioCtx.state==='running'&&audioUnlocked&&musicOn&&typeof Music!=='undefined'&&!Music.playing&&
         !(typeof G!=='undefined'&&G&&G.paused)&&!document.hidden) Music.start(); }); }
  // Step118: 已解鎖手勢後不再以 hasFocus 擋 resume (DevTools/iframe 點擊不一定送 focus 事件,
  // hasFocus 卡 false 會永久無聲); 暫停/隱藏才不 resume
  if(audioCtx && audioCtx.state!=='running'&&audioUnlocked&&!document.hidden&&
     !(typeof G!=='undefined'&&G&&G.paused))
    audioCtx.resume().catch(()=>{});
  if(_master&&!(typeof G!=='undefined'&&G&&G.paused)) _master.gain.value=soundVol; // 防靜音卡住
  preloadSounds();
  return audioCtx;
}
/* Step118 首次手勢必出聲: 手勢內建立/resume context + 靜音 buffer 解鎖 + 補啟音樂;
   同時把 hasFocus 拉回 (點擊即代表使用者在操作, DevTools responsive 下 focus 事件可能不送達) */
function unlockAudio(){
  const first=!audioUnlocked;
  audioUnlocked=true; hasFocus=true;
  ensureAudio(); if(!audioCtx) return;
  if(audioCtx.state!=='running'&&!(typeof G!=='undefined'&&G&&G.paused))
    audioCtx.resume().catch(()=>{});
  if(first){ try{ const b=audioCtx.createBuffer(1,1,22050);
    const s=audioCtx.createBufferSource(); s.buffer=b; s.connect(audioCtx.destination); s.start(0); }catch(e){} }
  if(musicOn&&typeof Music!=='undefined'&&!Music.playing&&
     !(typeof G!=='undefined'&&G&&G.paused)) Music.start();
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
    const FALLBACK={19:'sound1.wav',45:'sound36.wav',49:'sound29.wav',58:'sound28.wav',59:'sound34.wav'}; // 缺檔替代（語境最近，含 sound45 一致性）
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
const activeVoices=[]; // 原版 8 聲道，滿時偷最舊 (Sound.cpp PlaySound: 滿 num_channels 偷 TimeStamp 最舊)
let _soundGen=0; const _pendingSounds=new Set();
function playSound(groupIdx,vol,delay){
  if(!soundOn||!audioUnlocked) return; // 未互動前不排隊，避免解鎖瞬間爆音
  ensureAudio(); if(!audioCtx) return;
  // Step113: 呼叫當下同步預留聲道槽位編序 (原版 PlaySound 同步佔 channel)。
  // pending 解碼未完成亦佔 8 聲道之一; 滿時偷最舊槽 (含 pending, 標記取消不補播)。
  // 舊版等 loadSound resolve 才入列: resolve 順序 != 呼叫順序, 會亂序偷聲道且 pending 不計數可超額。
  while(activeVoices.length>=8){ const old=activeVoices.shift(); try{old.stop();}catch(e){} }
  const slot={gen:_soundGen,src:null,cancelled:false,
    stop(){ this.cancelled=true; if(this.src) try{this.src.stop();}catch(e){} }};
  activeVoices.push(slot); _pendingSounds.add(slot);
  const release=()=>{ _pendingSounds.delete(slot);
    const i=activeVoices.indexOf(slot); if(i>=0)activeVoices.splice(i,1); };
  loadSound(groupIdx).then(buf=>{
    _pendingSounds.delete(slot);
    if(slot.cancelled||!buf||!soundOn||slot.gen!==_soundGen){ release(); return; }
    const src=audioCtx.createBufferSource(); src.buffer=buf; slot.src=src;
    const g=audioCtx.createGain(); g.gain.value=1; // 逐音效音量全改 1 (Sound::PlaySound 全域音量)
    src.connect(g); g.connect(masterGain());
    src.onended=release;
    src.start(audioCtx.currentTime+(delay||0));
  });
}
function stopAllSounds(){ _soundGen++; _pendingSounds.clear(); for(const slot of activeVoices.splice(0)) try{slot.stop();}catch(e){} }
/* 物件音效：pairs 1100=擊中、1101=離開、304/406=事件（DAT 交叉引用） */
function objSound(obj,key){
  if(!obj) return;
  const v=(obj.pairs[key]||[])[0];
  if(v!==undefined) playSound(v);
}

/* ---------- MIDI 音樂（簡易合成，原版 pinball.mid） ---------- */
/* 背景音樂：原版 PINBALL.MID 即時合成（WebAudio）。
   聲道：1=Synth Bass(38) 2=Xylophone(11) 3=Muted Guitar(28) 9=Drums。
   音量/聲像/殘響取 MIDI CC7/CC10/CC91。舊 music.mp3 渲染音色錯誤已停用。 */
const Music={
  playing:false,notes:null,duration:528,idx:0,loopStart:0,timer:null,
  bus:null,verb:null,noiseBuf:null,
  track:0,
  chanProg:{3:28},chanCC:{}, // Step113 跨軌/跨圈保留 (見 parseMidi); 初始 ch3=28
  ensureNotes(force){
    // midi.cpp:73-87 music_init: FT Track1=TABA1,2=TABA2,3=TABA3(=TABA2 同檔);
    // 非FT Track1=PINBALL。loadedTrack 鍵含 ftMode，切 FT 不沿用舊軌。
    const ft=!!(typeof G!=='undefined'&&G&&G.ftMode);
    const track=clamp(this.track||1,1,3);
    const want=ft?('ft'+track):'pinball';
    if(!force&&this.notes&&this.loadedTrack===want) return true; // force: 以保留的 chanProg/chanCC 重解析
    const b64=ft?(track===1?window.PINBALL_TABA1:window.PINBALL_TABA2):window.PINBALL_MIDI;
    if(!b64) return false;
    this.loadedTrack=want;
    const bin=atob(b64), buf=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) buf[i]=bin.charCodeAt(i);
    this.notes=parseMidi(buf);
    this.duration=this.notes.duration||528;
    return this.notes.length>0;
  },
  makeBus(){
    this._chanCache=new Map(); // Step119 聲道輸出節點快取 (bus 重建時失效)
    const ctx=audioCtx;
    this.bus=ctx.createGain(); this.bus.gain.value=musicVol;
    const comp=ctx.createDynamicsCompressor();
    comp.threshold.value=-18; comp.ratio.value=4;
    this.bus.connect(comp); comp.connect(audioCtx.destination); // 音樂音量獨立，不經 masterGain (midi.cpp:104-109 Mix_VolumeMusic)
    // 殘響：指數衰減噪聲脈衝
    const len=Math.floor(ctx.sampleRate*1.0); // Step119 殘響脈衝 1.6->1.0s 降手機音訊執行緒成本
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
  chanOut(ch,note,t){
    // CC7 音量 / CC10 聲像 / CC91 殘響送出（note 帶解析值優先，否則聲道預設）
    let cfg={1:[1.0,0,0.10],2:[0.43,-0.36,0.45],3:[0.83,0.16,0.55],4:[0.75,0.2,0.4],
             5:[0.75,-0.2,0.4],6:[0.7,0.1,0.45],9:[0.79,0,0.35]}[ch]||[0.7,0,0.2];
    if(note&&(note.cc7!==undefined||note.cc10!==undefined||note.cc91!==undefined))
      cfg=[note.cc7!==undefined?note.cc7/127:cfg[0],
           note.cc10!==undefined?(note.cc10-64)/64:cfg[1],
           note.cc91!==undefined?note.cc91/127*0.8:cfg[2]];
    // Step119 同聲道/CC 組合重用 gain/pan/send/chorus 節點, 不逐音符建節點
    const _ck=ch+'|'+cfg[0]+'|'+cfg[1]+'|'+cfg[2]+'|'+((note&&note.cc93)||0);
    if(this._chanCache&&this._chanCache.has(_ck)) return this._chanCache.get(_ck);
    const ctx=audioCtx, g=ctx.createGain(); g.gain.value=cfg[0];
    let out=g;
    if(ctx.createStereoPanner){ const pan=ctx.createStereoPanner(); pan.pan.value=cfg[1];
      g.connect(pan); out=pan; }
    out.connect(this.bus);
    const send=ctx.createGain(); send.gain.value=cfg[2];
    out.connect(send); send.connect(this.verb);
    if(note&&note.cc93){ // CC93 chorus send: modulated delay mixed back
      const dly=ctx.createDelay(0.05); dly.delayTime.value=0.018;
      const cg=ctx.createGain(); cg.gain.value=note.cc93/127*0.6;
      const lfo=ctx.createOscillator(); lfo.frequency.value=0.9;
      const lg=ctx.createGain(); lg.gain.value=0.004;
      lfo.connect(lg); lg.connect(dly.delayTime);
      out.connect(dly); dly.connect(cg); cg.connect(this.bus);
      const t0=t||ctx.currentTime; lfo.start(t0); // Step119 快取節點 LFO 常駐, 不逐音符啟停
    }
    if(this._chanCache) this._chanCache.set(_ck,g);
    return g;
  },
  env(g,t,peak,dec,hold,atk){
    // Step113 atk 為真正起音時間 (lead/pad, prog83 等); 無 atk 維持 4ms 快速起音。
    // hold>0 時起音不超過 hold: 短音符在 release 前到達 peak, 不延長音長。
    let a=atk||0.004; if(hold>0) a=Math.min(a,Math.max(0.004,hold));
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(peak,t+a);
    if(hold>0){ g.gain.setValueAtTime(peak,t+hold);
      g.gain.exponentialRampToValueAtTime(0.0008,t+hold+dec); }
    else g.gain.exponentialRampToValueAtTime(0.0008,t+(atk?a+dec:dec));
  },
  osc(type,freq,t,dur,out,peak,dec,hold,atk){
    const ctx=audioCtx,o=ctx.createOscillator(),g=ctx.createGain();
    o.type=type; o.frequency.setValueAtTime(freq,t);
    if(this._bends&&o.detune){ // pitch bend +-2 semitones, anchored at note start
      for(const b of this._bends) o.detune.setValueAtTime(b.v*200,this._bendT+b.dt);
    }
    this.env(g,t,peak,dec,hold||0,atk);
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
    const ctx=audioCtx,out=this.chanOut(n.ch,n,t),vel=n.vel/127; this._bends=n.bends||null; this._bendT=t;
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
    // 依 GM program 選音色（TABA2 ch4/5/6 不再全變木琴）；無 program 時依聲道預設
    const prog=n.prog!==undefined?n.prog:({1:38,2:11,3:28,4:48,5:56,6:0}[n.ch]??11); // Step113 TABA2 ch3 無 program, 預設 28 muted guitar (同 TABA1/PINBALL ch3)
    if(prog>=32&&prog<=39){ // bass 家族
      const f=ctx.createBiquadFilter(); f.type='lowpass'; f.Q.value=4;
      f.frequency.setValueAtTime(950,t);
      f.frequency.exponentialRampToValueAtTime(260,t+Math.min(n.dur,0.28));
      f.connect(out);
      this.osc('sawtooth',freq,t,n.dur,f,0.34*vel,0.06,Math.max(0,n.dur-0.05));
      this.osc('sine',freq,t,n.dur,out,0.30*vel,0.06,Math.max(0,n.dur-0.05));
    }else if(prog>=24&&prog<=31){ // guitar 家族
      const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=2100; f.Q.value=1.2;
      f.connect(out);
      const dec=Math.min(0.22,0.06+n.dur*0.7);
      this.osc('square',freq,t,dec,f,0.10*vel,dec);
      this.osc('triangle',freq,t,dec,f,0.20*vel,dec);
      this.osc('triangle',freq*2,t,dec*0.6,f,0.05*vel,dec*0.6);
    }else if(prog>=40&&prog<=55){ // strings/choir 家族：鋸齒慢起
      const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=2600; f.connect(out);
      this.osc('sawtooth',freq,t,n.dur,f,0.16*vel,0.12,Math.max(0,n.dur-0.05));
      this.osc('sawtooth',freq*1.003,t,n.dur,f,0.12*vel,0.12,Math.max(0,n.dur-0.05));
    }else if(prog>=56&&prog<=71){ // brass/reed 家族
      const f=ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=Math.min(3200,freq*3); f.Q.value=0.8;
      f.connect(out);
      this.osc('sawtooth',freq,t,n.dur,f,0.30*vel,0.08,Math.max(0,n.dur-0.04));
      this.osc('square',freq,t,n.dur,out,0.08*vel,0.08,Math.max(0,n.dur-0.04));
    }else if(prog>=16&&prog<=23){ // organ 家族
      this.osc('square',freq,t,n.dur,out,0.14*vel,0.05,Math.max(0,n.dur-0.03));
      this.osc('sine',freq*2,t,n.dur,out,0.10*vel,0.05,Math.max(0,n.dur-0.03));
      this.osc('sine',freq*3,t,n.dur,out,0.05*vel,0.05,Math.max(0,n.dur-0.03));
    }else if(prog<=7){ // piano 家族
      const dec=Math.max(0.25,Math.min(1.2,n.dur*1.5));
      this.osc('triangle',freq,t,dec,out,0.40*vel,dec);
      this.osc('sine',freq*2,t,dec*0.6,out,0.12*vel,dec*0.6);
      this.osc('sine',freq*3,t,dec*0.35,out,0.05*vel,dec*0.35);
    }else if(prog>=72&&prog<=95){ // lead(72-87)/pad(88-95) 家族: 方波/鋸齒慢起音
      const pad=prog>=88, f=ctx.createBiquadFilter(); f.type='lowpass';
      f.frequency.value=pad?1800:3200; f.connect(out);
      const atk=pad?0.35:0.08;
      // Step113 atk 同時作 release(dec) 與起音(atk) 傳入 env, 起音不再是固定 4ms
      this.osc(prog<80?'square':'sawtooth',freq,t,n.dur,f,(pad?0.14:0.20)*vel,atk,Math.max(0,n.dur-0.05),atk);
      if(pad) this.osc('sawtooth',freq*1.005,t,n.dur,f,0.10*vel,atk,Math.max(0,n.dur-0.05),atk);
    }else{ // xylophone/vibraphone 等打擊音高家族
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
        this.ensureNotes(true); // Step113 跨圈重解析: tick0 音符繼承圈末 chanProg/chanCC, 不沿用首圈烘焙值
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
    if(!this.ensureNotes(true)) return; // Step113 每次 play_track 重解析, tick0 音符繼承保留的 chanProg/chanCC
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
  // Step113: 不重置聲道狀態 (midi.cpp play_track 只 Mix_PlayMusic, 無 channel reset)。
  // TABA2 ch3 無 program change, 繼承 TABA1/PINBALL ch3=28; tick0 音符先於同軌 prog/CC 事件者
  // 亦繼承前軌/前圈狀態 (原版 MIDI 事件序)。解析中 prog/CC 寫回 Music 保留供下一軌/下一圈。
  const chanProg=Music.chanProg, chanCC=Music.chanCC;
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
        if(type===0x2f) events.push({tick,eot:true}); // End of Track: 循環總長以 EOT 為準
        p+=l;
      } else if(st===0xf0||st===0xf7){ const l=varlen(); p+=l; }
      else{
        const hi=st&0xf0, ch=st&0x0f;
        const d1=buf[p++]; const d2=(hi===0xc0||hi===0xd0)?0:buf[p++];
        if(hi===0xc0){ chanProg[ch]=d1; } // program change
        else if(hi===0xb0&&(d1===7||d1===10||d1===91||d1===93)){
          (chanCC[ch]=chanCC[ch]||{})[d1]=d2; } // CC7/10/91
        else if(hi===0xe0){ events.push({tick,bend:(((d2<<7)|d1)-8192)/8192,ch}); }
        else if(hi===0x90 && d2>0){
          const cc=chanCC[ch]||{};
          const k=ch+':'+d1; (active[k]=active[k]||[]).push({tick,note:d1,ch,vel:d2,prog:chanProg[ch],
            cc7:cc[7],cc10:cc[10],cc91:cc[91],cc93:cc[93]}); } // same-pitch queue FIFO
        else if(hi===0x80||(hi===0x90&&d2===0)){
          const q=active[ch+':'+d1]; const a=q&&q.shift();
          if(a) events.push({tick:a.tick,endTick:tick,note:a.note,ch,vel:a.vel,
            prog:a.prog,cc7:a.cc7,cc10:a.cc10,cc91:a.cc91,cc93:a.cc93});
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
  const bendEvents=events.filter(e=>e.bend!==undefined);
  for(const e of events){ if(e.note!==undefined){
    const t=tickToTime(e.tick);
    let curBend=0; const bends=[];
    for(const be of bendEvents){ if(be.ch!==e.ch) continue;
      if(be.tick<=e.tick) curBend=be.bend;
      else if(be.tick<=e.endTick) bends.push({dt:tickToTime(be.tick)-t,v:be.bend});
      else break; }
    if(curBend) bends.unshift({dt:0,v:curBend});
    notes.push({t,dur:Math.max(0.05,tickToTime(e.endTick)-t),note:e.note,ch:e.ch,vel:e.vel,
      prog:e.prog,cc7:e.cc7,cc10:e.cc10,cc91:e.cc91,cc93:e.cc93,bends:bends.length?bends:undefined});
  }}
  notes.sort((a,b)=>a.t-b.t);
  const _eot=events.filter(e=>e.eot).reduce((m,e)=>Math.max(m,tickToTime(e.tick)),0);
  notes.duration=_eot||notes.reduce((m,n)=>Math.max(m,n.t+n.dur),0);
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
function acceptAward(state){ return state<=5?10000:(state<=14?20000:30000); } // R6: 2-5=10k、6-14=20k、15-18=30k (control.cpp:809-828,4187)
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
    jackpotPool:20000,jackpotOn:false,jackpotLit:false,jackpotTimer:0,bonusOn:false,bonusLit:false,bonusTimer:0,missionBits:0,
    bonusHeld:false,medalStage:0,medalTimer:0,
    litTargets:new Set(),topLaneLit:new Set(),rampRollLit:new Set(),
    kickback:{L:true,R:true},wormholeColor:0,wormholeOpen:false,wormholeLightsOff:false,
    extraLights:false,extraLightTimer:0,bonusLane:{L:false,R:false},lite16:false,
    gravityOn:false,centerPostOn:false,centerPostTimer:0,reflex54Until:0,reflex25Until:0,
    goalLit:new Set(),flagLights:false,grandArmed:false,soloClearAt:{},topLaneFlashUntil:0,rampLaneFlashUntil:0};
}
const FUEL_TIMES=[3,14,3,12,3,10,3,8,3,6,3,4]; // index0..11 停留秒數（904表）
function setMusicTrack(n,restart){ // F14 軌道切換；非 FT 只有 Track1，同軌不重啟
  if(!G||!G.ftMode) n=1;
  const same=Music.track===n; Music.track=n;
  if(Music.playing&&(!same||restart)){ Music.stop(); if(musicOn) Music.start(); }
}
function startTrek(){ if(!G.trekOn){ G.trekOn=true; G.trekAt=G.time; } } // 已跑不重錨
function scheduleFeed(phaseDelay,kind,feedDur){ // F3: feed 音在 feed-wait 開始、0.96s 後 spawn
  G.state='feedwait'; G.pendingSpawn=kind;
  G.feedPhaseAt=G.time+phaseDelay; G.feedAt=G.feedPhaseAt+(feedDur===undefined?0.96:feedDur);
  G.feedSoundPlayed=false; if(kind!=='redeploy'&&kind!=='ftlock') startTrek(); // redeploy/replay/FT鎖球 feed 不重啟 trek (lite200亮時不重跑)
  // R9 bmax 在 PlungerStartFeedTimer 時刻清除 (control.cpp:2601 PlungerControl)，
  // 非 schedule 當下: 燈光秀 phaseDelay>0 時延至 feedPhaseAt 才清。
  if(kind!=='ftlock'){
    if(phaseDelay<=0){ G.infiniteBalls=false; G.clearBmaxAtFeed=false; }
    else G.clearBmaxAtFeed=true;
  }
  if(phaseDelay<=0||kind==='ftlock'){ G.feedSoundPlayed=true; playSound(21); } // RelaunchBall 立即播 feed 音
}
function requestNewGame(n){ _clearDbg(); // Step118 除錯 overlay 不跨局殘留 (含 single_step, winmain.cpp:1266-1272)
  // F3 燈光秀中 F2 跳過；F6 gameover 窗口先同步高分
  if(G&&G.state==='between'&&G.pendingNext==='gameover') gameOver(); // F2 先結算
  if(G&&G.state==='feedwait'&&G.time<(G.lightShowUntil||0)){
    if(G.demo){ G.demo=false; // winmain new_game=replay_level(false): demo 燈光秀 F2 開正常新局跳秀，不 stopDemo 停 gameover
      const bs=document.getElementById('btnScores'); if(bs) bs.disabled=false;
      G.demoFlip={L:{},R:{}}; G.demoChargeAt=0; }
    G.lightShowUntil=G.time; G.feedPhaseAt=G.time; G.feedAt=G.time+0.96; G.playerMsgAt=G.time;
    if(!G.feedSoundPlayed){ G.feedSoundPlayed=true; playSound(21); }
    return;
  }
  if(G&&G.state==='gameover'&&G.gameOverScoresAt&&!G.demo){
    G.gameOverScoresAt=0; G.pendingNewGame=n; gameOverScores();
    if(!overlayOpen()){ G.pendingNewGame=null; newGame(n); }
    return;
  }
  newGame(n);
}
function newGame(numPlayers,instant){ // instant: 首次進頁立即開局（用戶要求，偏離原版燈光秀節奏）
  const keepHidden=G&&G.hiddenTest, keepEasy=G&&G.easyMode, keepFT=G?G.ftMode:savedFT, keepCheatBuf=G?G.cheatBuf:''; // Step113 進頁首局 G=null 以 savedFT 為準: music_init 前 FT 已定 (midi.cpp:73-87), 第一局即正確軌 (TABA1) 與 FT pool, 不在 newGame 後才補套 // 作弊/FT 全域保留; cheatBuf static 跨局 (control.cpp:906)
  gameGen++;
  for(const k of Object.keys(hitCooldown)) delete hitCooldown[k];
  for(const f of flippers){ f.pressed=false; f.sources=new Set(); f.angle=f.rest; }
  world.bumperLockUntil={}; world.now=0; world.tilt=false; // 程式 bug: 新局清除
  world.disabledNames.clear(); world.gateArmed={L:true,R:true}; world.blockerOn=false;
  if(typeof remapHandler!=='undefined'&&remapHandler){ document.removeEventListener('keydown',remapHandler,true); remapHandler=null; } // F10
  overlayOnClose=null; remapPausedGame=false;
  G={state:'ready',paused:false,players:Array.from({length:clamp(numPlayers||1,1,4)},newPlayerState),
     cur:0,balls:[],time:0,launchTime:0,plungerCharge:0,charging:false,gen:gameGen,
     info:'',infoUntil:0,missionMsg:'',missionQueue:[],infoQueue:[],awaitingDeploy:true,gameOverCarouselAt:0,anim:{},flashLights:{},
     tiltMeter:0,tiltWarned:false,tilt:false,nudges:{},multiball:false,gameOver:false,
     demo:false,ftMode:false,cheatUsed:false,cheatBuf:'',infiniteBalls:false,easyMode:false,launchedOnce:false,
     stuckTimer:0,skillArmed:false,skillCount:0,skillGate:false,redeployUntil:0,redeployArmed:false,
     betweenUntil:0,pendingNext:null,lastRampAt:-9,fuelWarned:false,infoQueue:[],flagSpin:{},kickTimers:{},drainAt:0,crashPool:10000,
     rollState:{},kickoutBusy:{},kickoutDisabledUntil:{},trekOn:false,arrowColor:0,
     feedAt:0,feedPhaseAt:0,feedSoundPlayed:false,pendingSpawn:null,pendingNewGame:null,gameOverScoresAt:0,gameOverGen:0,
     _plungerHeld:false,_plungerSources:new Set(),clearBmaxAtFeed:false,blockerExtendUntil:0,easyGateLatch:{L:false,R:false}};
  const ov=document.getElementById('overlay'); if(ov) ov.hidden=true;
  if(_master) _master.gain.value=soundVol;
  const bp=document.getElementById('btnPause'); if(bp) bp.textContent='暫停 (F3)'; const bpm=document.getElementById('btnPauseM'); if(bpm) bpm.textContent='暫停';
  const bf=document.getElementById('btnFT'); if(bf) bf.textContent='Full Tilt 模式：'+(keepFT?'開':'關');
  G.hiddenTest=!!keepHidden; G.easyMode=!!keepEasy; G.ftMode=!!keepFT; G.cheatBuf=keepCheatBuf||'';
  if(G.ftMode){ G.players[0].jackpotPool=500000; // R16: 只玩家1墊 500k，P2-P4 為 20k (TPinballTable.cpp:434,463)
    for(let i=1;i<G.players.length;i++) G.players[i].jackpotPool=20000; }
  G.lightShowUntil=instant?0:5.0; // 開場音 sound1 長 5.02s (TPinballTable.cpp:452)
  if(!instant) scheduleFeed(5.0,undefined); // F3: 燈光秀約5s + feed 0.96s 才 spawn
  playSound(18);
  Music.track=1; if(Music.playing){ Music.stop(); if(musicOn) Music.start(); } // F14 newGame Track1 重啟
  else if(musicOn) Music.start();
  try{ rebuildHeldSources(); }catch(e){}
  clearInfo(); clearMission(); // newGame 只清框 (TPinballTable.cpp:450-451)
  G.playerMsgAt=G.lightShowUntil; G.playerMsgShown=false; // 玩家訊息延燈光秀結束 StartGamePlayer1
  if(instant){ startTrek(); spawnBallInPlunger(); const b=G.balls[G.balls.length-1]; if(b){ b.y=11.675; b.py=11.675; }
    G.playerMsgShown=true; setInfo('玩家 1',-1); } // 球直接就位、蓄力鈕全亮，馬上可玩
  G.endGameDone=false; G.highScoreQual=false; G.carouselStep=null; G.pendingDemo=false;
  // 等待部署延 spawn 才顯示 (spawnBallInPlunger updateMissionMsg)
}
function P(){ return G.players[G.cur]; }
function resetBallState(p){
  // 一般結算+feed 才重置（re-deploy/replay 不重置，見 onDrain）
  p.attackLvl=0; p.launchLvl=0; p.multLevel=0; p.multTimer=0;
  p.fuelIdx=0; p.fuelTimer=Infinity; // feed 不設燃料，gate1 才設11
  p.litTargets.clear(); p.topLaneLit.clear(); p.rampRollLit.clear();
  for(let n=1;n<=22;n++) world.disabledNames.delete('a_targ'+n);
  p.wormholeOpen=false; p.kickback={L:true,R:true}; p.kickbackAtL=G.time; p.kickbackAtR=G.time; p.kickFlashL=G.time; p.kickFlashR=G.time; p.kickInfiniteL=false; p.kickInfiniteR=false; p.wormholeColor=0; p.wormholeLightsOff=false; p.fuelExpired=false; delete p._goalKey; delete p._selKey;
  p.activeState=0; p.selectedState=0; p.missionProgress={}; p.missionStage=0; p.stageCount=0;
  p.hyperLevel=0; p.extraLights=false; p.bonusLane={L:false,R:false};
  p.flagUp=false; p.flagTimer=0; p.medalStage=0; p.gravityOn=false; if(G){ G.gravityOn=false; for(const pl of G.players) pl.gravityOn=false; } // 一般 drain 清全域 gravity
  p.centerPostOn=false; p.lite16=false; p.reflex54Until=0; p.reflex25Until=0;
  p.goalLit.clear(); p.missionBits=0; // R5 掉球重置清 bit
  p.jackpotLit=false; p.bonusLit=false; // R1 drain 只清 Lit 與計時，保留 On (control.cpp:2846-2848)
  p.topLaneFlashUntil=0; p.rampLaneFlashUntil=0; p.soloClearAt={}; if(G) G.flashLights={}; // drain Reset 殺所有 flasher
  p.bonusTimer=0; p.jackpotTimer=0; // 排水殺計時、旗標續存 (control.cpp:2846)
  p.centerPostTimer=0; p.extraLightTimer=0; p.hyperTimer=0; p.medalTimer=0; p.attackTimer=0; p.launchTimer=0; p.flagLights=false; p.grandArmed=false;
  G.tilt=false; G.tiltWarned=false; G.multiball=false;
  for(const k of Object.keys(G.nudges||{})) nudgeEnd(k,null,true); G.nudges={}; G.shakeX=0; G.shakeY=0; // 清 nudges 先反衝回正, shake 不洩漏
  G.skillArmed=true; G.skillCount=0; G.skillGate=false;
  G.redeployArmed=true; G.redeployUntil=Infinity; // gate1 後才倒數5+5
  G.fuelWarned=false; G.kickTimers={}; G.gateEnableAt={}; // P5 drain 不清旗幟鏈
  G.rollState={}; G.kickoutBusy={}; G.kickoutDisabledUntil={}; G.arrowColor=0; // trek 由 scheduleFeed 啟動、drain/oneway4 停止，spawn reset 不清
  G.blockerExtendUntil=0; G.easyGateLatch={L:false,R:false};
  G._blockerSilent=true; syncWorldFlags();
}
function syncWorldFlags(){
  const p=P();
  const ge=G.gateEnableAt||{};
  const latch=G.easyGateLatch||{};
  world.gateArmed={
    L:G.easyMode||latch.L||p.kickback.L||(ge.L&&G.time<ge.L),
    R:G.easyMode||latch.R||p.kickback.R||(ge.R&&G.time<ge.R)};
  // easy blocker duration=-1 無限 (control.cpp:1345); 關 easy 後 ExtendedDuration=5 延長期
  const _blk=G.easyMode||((p.centerPostOn||G.time<(G.blockerExtendUntil||0))&&!G.tilt); // easy blocker tilt 中亦啟用 (TBlockerEnable 無條件)
  if(_blk!==world.blockerOn){ world.blockerOn=_blk;
    if(!G._blockerSilent) playSound(28); G._blockerSilent=false; } // Enable/Disable 才播28, Tilt/Reset 不播
}
function spawnBallInPlunger(keepState){
  if(!keepState) resetBallState(P());
  else { G.tilt=false;
         world.disabledNames.clear();
         for(const n of P().litTargets) if(n<=9) world.disabledNames.add('a_targ'+n);
         if(keepState!=='redeploy'){ G.skillArmed=true; G.skillCount=0; G.skillGate=false; }
         syncWorldFlags(); }
  G.redeployArmed=true; G.redeployUntil=Infinity; // R2 spawn 一律武裝，gate1 後才倒數
  G.rollState={}; G.kickoutBusy={};
  G.balls=G.balls.filter(b=>b.locked);
  G.balls.push({x:-7.0209,y:10.0849,vx:0,vy:0,state:'plunger',px:-7.0209,py:10.0849,mask:1,z:BALL_R}); // 601 餵球點落下至 11.675 (TPlunger.cpp:41,87)
  // 按住跨排水: 同玩家/redeploy/extra 原版不送 PlayerChanged/Reset 給擋板/撞針,
  // 按住狀態保留 (TFlipper/TPlunger 僅 PlayerChanged/Reset 才清); 換人才清。
  if(G._playerChangedPending){ G._playerChangedPending=false;
    for(const f of flippers){ f.pressed=false; f.sources=new Set(); }
    G.charging=false; G.plungerCharge=0; G._plungerHeld=false;
    if(G._plungerSources) G._plungerSources.clear();
  }else if(G._plungerHeld){ G.charging=true; } // 按住撞針跨排水, spawn 後續蓄力不重播59
  else { G.charging=false; G.plungerCharge=0; }
  G.state='ready'; G.tiltMeter=-2;
  if(keepState!=='redeploy') G.awaitingDeploy=!P().activeState&&!P().selectedState; // redeploy/replay 保留原值
  updateMissionMsg();
}
/* 雙文字框 (TTextBox.cpp:110-126,205-215): info/mission 各獨立 FIFO, 無上限;
   入列即定死到期 (TTextBoxMessage EndTicks), 輪到顯示時逾期>2s 跳過,
   逾期<=2s 顯示 max(TimeLeft,0.25); -1 永久: 佇列中若後有訊息被跳過,
   單獨顯示時新訊息先 Clear 全佇列; 去重只比最後一則 (PreviousMessage) 刷新。
   mission 框計時到期 -> MissionControl Started 重顯常駐指示 (control.cpp:2319-2331)。 */
function _msgDisplay(q,text,secs,low){
  if(q.length&&q[q.length-1].text===text){ const last=q[q.length-1];
    last.time=secs; last.until=secs===-1?Infinity:G.time+secs;
    if(q.length===1) last.expiry=last.until; return; }
  if(q.length===1&&q[0].time===-1&&q[0].expiry===Infinity) q.length=0; // Timer==-1 Clear
  q.push({text,time:secs,until:secs===-1?Infinity:G.time+secs,low:!!low,expiry:0});
  if(q.length===1) _msgDraw(q);
}
function _msgDraw(q){
  while(q.length){ const h=q[0];
    if(h.time===-1){ if(q.length===1){ h.expiry=Infinity; return; } q.shift(); continue; }
    const left=h.until-G.time;
    if(left>=-2){ h.expiry=G.time+Math.max(left,0.25); return; }
    q.shift(); }
}
function _msgCurrent(q,isMission){
  let expired=false;
  while(q.length&&q[0].expiry&&G.time>=q[0].expiry){ q.shift(); expired=true; _msgDraw(q); }
  if(expired&&isMission&&G.state!=='gameover') updateMissionMsg(); // 到期重顯常駐指示
  return q.length?q[0].text:'';
}
function setInfo(text,secs,low){ _msgDisplay(G.infoQueue,text,secs===undefined?2:secs,low); }
function setMission(text,secs,low){ _msgDisplay(G.missionQueue,text,secs===undefined?2:secs,low); }
function _msgClear(q,lowOnly){ if(!lowOnly){ q.length=0; return; }
  while(q.length&&q[0].low) q.shift(); // TTextBox::Clear(true) 只刪隊首連續 low (TTextBox.cpp:74-103)
  if(q.length) _msgDraw(q); }
function clearInfo(lowOnly){ _msgClear(G.infoQueue,lowOnly); }
function clearMission(lowOnly){ _msgClear(G.missionQueue,lowOnly);
  if(!lowOnly){ G.creditsActive=false; G.quoteActive=false; } } // 外部全清 (暫停/TILT/drain/gameover) 同步清旗標, 不卡 idle credits
function noteInput(){ if(!G||G.demo) return;
  if(G.state==='gameover'&&G.endGameDone) return; // credits 清除門控: 僅 InGame (pb.cpp:578-584)
  G.idleTime=0;
  if(G.creditsActive){ G.creditsActive=false; clearMission(true); } } // quote 不被輸入清除
function showQuote(){ let _t=0; G.quoteActive=true;
  for(const q of ['Hey, is that a screen saver?','I guess it has been a good week',
    'She may already be a glue bottle','If you don\'t come in Saturday,\n...\n',
    "don't even bother coming in Sunday.",'Tomorrow already sucks',
    'I knew it worked too good to be right.','World\'s most expensive flippers'])
    setMission(q,_t+=3,true); }
function showCredits(){ let _t=0; G.creditsActive=true;
  for(const q of ['Full Tilt! was created by Cinematronics','for Maxis.','Cinematronics Team:',
    'Programming\nMichael Sandige\nJohn Taylor','Art\nJohn Frantz Jr.\nRyan Medeiros',
    'Design\nKevin Gliner','Sound Effects\nMatt Ridgeway','Donald S. Griffin',
    'Design Consultant\nMark Sprenger','Music\nMatt Ridgeway','Producer\nKevin Gliner',
    'Voices\nMike McGeary\nWilliam Rice','Grand Poobah\nDavid Stafford',
    'Special Thanks\nPaula Sandige\nAlex St. John','Brad Silverberg\nJeff Camp',
    'Danny Thorpe\nGreg Hospelhorn','Maxis Team:','Producer\nJohn Csicsery',
    'Product Manager\nLarry Lee','Lead Tester\nMichael Gilmartin','QA Manager\nAlan Barton',
    'Additional Testing\nJoe Longworth\nScott Shicoff','Owen Nelson\nJohn "Jussi" Ylinen',
    'John Landes\nMarc Meyer','Cathy Castro\nKeith Meyer','Additional Art\nOcean Quigley',
    'Rick Macaraeg\nCharlie Aquilina','Art Director\nSharon Barr','Install Program\nKevin O\'Hare',
    'Intro Music','Brian Conrad','John Csicsery','Special Thanks\nSam Poole\nJoe Scirica',
    'Jeff Braun\nBob Derber\nAshley Csicsery','Tom Forge\nWill "Burr" Wright'])
    setMission(q,_t+=2,true); }
function currentInfo(){ return _msgCurrent(G.infoQueue,false); }
function currentMission(){ const t=_msgCurrent(G.missionQueue,true); G.missionMsg=t; return t; }
function missionInstruction(){
  const p=P();
  if(p.activeState){
    const st=p.activeState, stage=p.missionStage;
    const left=(total,done)=>Math.max(0,total-(done||0));
    const needLeft=k=>left(missionByState(st).need[k],p.missionProgress[k]);
    switch(st){
      case 2: return `攻擊緩衝器擊中\n剩 ${needLeft('attack')}`;
      case 3: return `剩餘發射次數：${needLeft('ramp')}`;
      case 4: return `所剩重返次數：${needLeft('toplane')}`;
      case 5: return `擊落目標\n剩 ${needLeft('sciTarget')}`;
      case 6: return stage===0?'填滿右危害目標組':'超空間發射';
      case 7: return p.launchLvl>0?'進入黑洞':'升級發射緩衝器';
      case 8: return stage===0?'填滿左危害目標組':'進入蟲洞';
      case 9: return `目標\n剩 ${needLeft('anyTarget')}`;
      case 10: return stage===0?'升級攻擊緩衝器':`攻擊緩衝器擊中\n剩 ${left(8,p.stageCount)}`;
      case 11: return ((p.flagUp&&!p.flagScoreOff)||p.flagLights)?'超空間發射':'升級旗幟'; // lite20 條件，不改 stage
      case 12: return `遠端攻擊緩衝器擊中\n剩 ${needLeft('bump4')}`;
      case 13: return `航道通行\n剩 ${needLeft('lane')}`;
      case 14: return `出口航道通行\n剩 ${needLeft('outlane')}`;
      case 15: return stage===0?`滾動旗幟：${left(75,p.stageCount)}`:'擊中太空扭曲滾動器';
      case 16: return ['擊中黃色蟲洞','擊中紅色蟲洞','擊中綠色蟲洞'][Math.min(stage,2)];
      case 17: return stage===0?`彈回擊中\n剩 ${left(25,p.stageCount)}`:'擊中超空間槽或發射坡道';
      case 18: return [`擊落目標擊中\n剩 ${left(3,p.stageCount)}`,
        `定點目標擊中\n剩 ${left(3,p.stageCount)}`,
        `航道通行\n剩 ${left(5,p.stageCount)}`,
        '將球打上燃料槽','擊中發射坡道','擊中旗幟','擊中蟲洞',
        '以超空間槽結束大漩渦'][Math.min(stage,7)];
    }
  }
  if(p.selectedState){
    if(p.fuelIdx<=0) return '為船舶重新加油';
    return `打發射坡道接受${missionByState(p.selectedState).name}使命`;
  }
  if(G.awaitingDeploy) return '等待部署';
  if(p.fuelIdx<=0) return '為船舶重新加油';
  return '擊中使命目標以選定使命';
}
function updateMissionMsg(){
  if(!G||G.state==='gameover') return; // gameover 輪播自管 mission 框
  setMission(missionInstruction(),-1);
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
function awardExtraBall(secs){ // table_add_extra_ball(count): 嘉獎三級傳 4, 其餘 2 (control.cpp:1021,2653)
  P().extraBalls++; setInfo('加分球',secs||2); playSound(39);
}
function cheatBumpRank(p){ p=p||P(); if(p.rank>=8) return; p.rank++;
  const mid=DATA.lightGroups.middle_circle||[]; if(mid[p.rank]) flashLight(mid[p.rank],2,true); // 新階燈 flash2s (cheat_bump_rank ResetAndTurnOn 2.0)
  setMission(`晉升到 ${RANKS[p.rank]}`,8); playSound(55); }
function flashLight(name,secs,wasOn){ // TLight flasher: 底層亮先滅、底層滅先亮；重觸發不重置相位只延長
  const ex=G.flashLights[name];
  if(ex&&G.time<ex[1]){ ex[1]=G.time+(secs||0.6); return; } // 重觸發重置到期 (TLight.cpp:117), 不佔啟動序
  // Step113 同一子步 (G.time 相同, 120UPS) 多燈啟動依啟動序錯開相位:
  // 第 i 顆 offset=floor(i/2)/120 s (兩顆一組同相, 每組 8.33ms), 到期同步延後保時長;
  // offset 未到前 computeLights 以 wasOn 底層顯示。goal/trek 為解析式 blink, 不經此處不錯開。
  if(G._flashSeqT!==G.time){ G._flashSeqT=G.time; G._flashSeqN=0; }
  const off=Math.floor((G._flashSeqN++)/2)/120;
  G.flashLights[name]=[G.time+off,G.time+off+(secs||0.6),!!wasOn]; }
function cancelFlash(name){ if(G&&G.flashLights) delete G.flashLights[name]; } // F13 ResetAndTurnOff 取消 flasher (TLight.cpp:212-215)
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
    if(p.rank<8){ p.rank++; setMission(`晉升到 ${RANKS[p.rank]}`,8); playSound(55);
      const mid=DATA.lightGroups.middle_circle||[]; if(mid[p.rank]) flashLight(mid[p.rank],5,true); }
    return true; // 滿格一律抑制完成訊息; 僅 rank<8 顯示晉升+播音 (control.cpp:1170-1193 AddRankProgress result=1)
  }else{ const outer=DATA.lightGroups.outer_circle||[];
    for(let i=oldProg;i<p.progress;i++) if(outer[i]) flashLight(outer[i],2,true); } // 所有新亮閃2s (:1176)
  return false;
}
const MISSION_DONE_TEXT={2:'目標訓練通過',3:'發射訓練通過',4:'重返訓練通過',
  5:'科學使命完成',6:'彗星已摧毀',7:'黑洞已消除',8:'輻射已消除',
  9:'Xenomorphs 已摧毀',10:'外星人已擊退',11:'倖存者已救援',12:'衛星已修復',
  13:'調查完成',14:'世界末日機器已摧毀',15:'瘟疫已消除',16:'計畫已回收'};
function completeMission(timeDir){
  const p=P(), m=missionByState(p.activeState), wasState=p.activeState;
  const ftPool=G.ftMode&&wasState!==17; // Time Warp 例外不加 pool
  const awardTotal=m.award+(ftPool?p.jackpotPool:0);
  collect(awardTotal);
  if(ftPool) p.jackpotPool=500000;
  // 完成專屬訊息 4s (各 controller); 大漩渦 Maelstrom! 在 info 框 4s (control.cpp:3536)
  if(wasState===18) setInfo('大漩渦！',4);
  else if(wasState===17) setMission(timeDir==='back'?'時間扭曲向後':'時間扭曲向前',4);
  else setMission(MISSION_DONE_TEXT[wasState]||'使命完成',4);
  p.goalLit.add(wasState);
  p.activeState=0; p.missionProgress={}; p.missionStage=0; p.stageCount=0; p.missionsDone++;
  p.selectedState=0; p.missionBits=0; // R5 使命完成清 bit
  for(let n=13;n<=15;n++) p.litTargets.delete(n);
  delete p.soloClearAt[13]; cancelFlash('lite56'); delete p._goalKey; delete p._selKey; G.trekOn=false; setMusicTrack(1,false);
  // ramp 燈 flasher 取消 (SelectMissionComplete goal/ramp_tgt ResetAndTurnOff)
  for(const nm of (DATA.lightGroups.ramp_tgt_lights||[])) cancelFlash(nm);
  // Alien/BlackHole 完成不歸零 bumper: 完成前 lite198 已改 20/1, Complete dispatch
  // 到 PartTwo/Select 而非 Alien/BlackHole handler 的 SetBmpIndex(0) (control.cpp:2939,3016)
  p.wormholeLightsOff=true; // Select Complete 熄 worm_hole/bsink_arrow, 保留 wormholeColor (control.cpp:4307-4319)
  const completed8=()=>{ setMission(`使命完成\n${awardTotal.toLocaleString()}`,8); };
  if(wasState===17&&timeDir==='back'){
    if(p.rank>0){ p.rank--; setMission(`降階到 ${RANKS[p.rank]}`,8); } // STRING274, 無完成8s/無音
  }else if(wasState===17){
    const wasRank=p.rank; let promoText=null;
    if(p.rank<8){ p.rank++; promoText=`晉升到 ${RANKS[p.rank]}`; }
    if(!advanceProgress(m.prog)){ // 未滿格才顯示+sound55 (control.cpp:4558-4563)
      if(promoText) setMission(promoText,8);
      else if(wasRank<8) setMission(`使命完成
${awardTotal.toLocaleString()}`,8);
      playSound(55); }
  }else if(!advanceProgress(m.prog)){ completed8(); playSound(25); } // soundwave9
  updateMissionMsg();
}
/* 事件順序: control::handler 先跑裝置 ControlFunc 再 MissionControl
   (control.cpp:895-901), 不分 FT/非FT。裝置入口 (handleHit/handleSensor)
   以 withMissionPending 包住: 期間 missionEvent 只入列, 裝置分/組效果
   (升級、加油、extra ball、sink 鎖球/顏色清除等) 全做完才依序 flush。
   ramp/flag 不包: ramp 見 rampControl (accept 不計入新使命),
   flag 原版 Collision handler 後才 SpinnerLoopReset 進色 (TFlagSpinner.cpp:100-104)。 */
let _missionPending=null;
function missionEvent(kind){
  if(_missionPending){ _missionPending.push(kind); return; }
  missionEventNow(kind);
}
function withMissionPending(fn){
  if(_missionPending) return fn(); // 巢狀 (targetGroupComplete) 共用同一佇列
  const q=[]; _missionPending=q; let r;
  try{ r=fn(); } finally { _missionPending=null; }
  for(const k of q) missionEventNow(k); // 完成後其餘事件 activeState=0 自動 no-op
  return r;
}
function missionEventNow(kind){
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
      if(p.activeState===10&&p.missionStage===1) G.trekOn=false; // Alien PartTwo 停 trek
      if(p.activeState===15&&p.missionStage===1){ p.flagLights=false; p.flagScoreOff=true; } // 宇宙災難 Part Two 熄 lite19/20
      if(p.activeState===18&&p.missionStage===5) p.flagLights=true;
      if(p.activeState===18&&p.missionStage===6){ p.flagLights=false; p.flagScoreOff=true; p.wormholeColor=p.wormholeColor%3+1; p.wormholeLightsOff=false; }
      if(p.activeState===18&&p.missionStage===7) p.grandArmed=true;
    }
  }
  updateMissionMsg();
}
function acceptMission(){
  const p=P();
  if(p.activeState||!p.selectedState) return false;
  if(p.fuelIdx<=0) return false; // 無燃料不接受, 無訊息 (SelectMissionController)
  p.activeState=p.selectedState; p.selectedState=0; p.goalLit.clear();
  p.missionProgress={}; p.missionStage=0; p.stageCount=0;
  if(p.activeState===7){ if(p.launchLvl>0) for(let i=0;i<3;i++) playSound(26); p.launchLvl=0; } // launch 3顆各播 (TBumper SetBmpIndex)
  if(p.activeState===10){ if(p.attackLvl>0) for(let i=0;i<4;i++) playSound(26); p.attackLvl=0; } // attack 4顆各播
  if(p.activeState===6){ for(let n=19;n<=21;n++) p.litTargets.delete(n); delete p.soloClearAt[19];
    for(const nm of (DATA.lightGroups.bpr_solotgt_lights||[])) cancelFlash(nm); }
  if(p.activeState===8){ for(let n=16;n<=18;n++) p.litTargets.delete(n); delete p.soloClearAt[16];
    for(const nm of (DATA.lightGroups.lchute_tgt_lights||[])) cancelFlash(nm); }
  if(p.activeState===5){ for(let n=1;n<=9;n++){ world.disabledNames.delete('a_targ'+n); p.litTargets.delete(n); }
    G.kickTimers['a_targ4']=G.time+0.25; G.kickTimers['a_targ7']=G.time+0.25; } // popup 彈回音53/30
  if(p.activeState===9){ for(let n=10;n<=21;n++) p.litTargets.delete(n); p.litTargets.delete(22);
    for(const k of [10,13,16,19]) delete p.soloClearAt[k]; // R17
    for(const g of ['top_circle_tgt_lights','ramp_tgt_lights','lchute_tgt_lights','bpr_solotgt_lights'])
      for(const nm of (DATA.lightGroups[g]||[])) cancelFlash(nm); // F13 被清 solo 燈
    for(let n=1;n<=9;n++){ world.disabledNames.delete('a_targ'+n); p.litTargets.delete(n); }
    G.kickTimers['a_targ4']=G.time+0.25; G.kickTimers['a_targ7']=G.time+0.25; } // Bug Hunt popup 彈回音
  if(p.activeState===15) p.flagLights=true;
  if(p.activeState===11){ p.flagLights=false; p.flagScoreOff=true; } // Rescue 熄 lite19/20
  if(p.activeState===16) p.wormholeColor=0; // R8 接受機密使命清蟲洞色 (control.cpp:4121-4148,4184-4186)
  if(p.activeState===4||p.activeState===10) startTrek();
  cancelFlash('lite56'); delete p._goalKey; delete p._selKey; // F13 acceptMission
  const m=missionByState(p.activeState);
  if(G.ftMode) setMusicTrack(2,true); // FT 接受使命 Track2 重啟 (control.cpp:4193)
  const acc=G.ftMode?100000:acceptAward(p.activeState);
  collect(acc);
  setMission(`接受使命\n${acc.toLocaleString()}`,4); // STRING178 4s
  updateMissionMsg();
  return true;
}

/* ---------- 事件處理 ---------- */
function handleHit(ev,ball){ return withMissionPending(()=>handleHitInner(ev,ball)); }
function handleHitInner(ev,ball){
  const p=P(), name=ev.name||'';
  if(ev.type==='bumper'){
    const num=parseInt(name.slice(6),10);
    // Step115: 用碰撞前鎖定狀態 (ev.locked), 不重查 lockUntil (首次已設鎖)。
    // 原版 DefaultCollision (TCollisionComponent.cpp:56-75): projSpeed>
    // Threshold(2.5) 播 HardHit(26) 且 Fire 閃爍+計分; 鎖定期 Threshold=1e9,
    // projSpeed>0.2 仍播 SoftHit (1101 同為 26), 但不 Fire 不計分。
    const _bLocked=ev.locked===true;
    if(!G.tilt&&ev.speed>0.2) playSound(26); // hard/soft 同為 26
    if(ev.speed>2.5&&!G.tilt&&!_bLocked) G.anim[name]=G.time; // Fire 閃爍 0.1s
    if(G.tilt||ev.speed<=2.5||_bLocked||cooled(name,0.1)) return;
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
    if(ev.speed<=3) return; // popup 弱擊無聲: 304 是彈回 re-enable 音 (TPopupTarget.cpp:56-82), 非弱擊 soft
    if(cooled(name,0.1)) return;
    G.anim[name]=G.time;
    const wasActive=!!p.activeState;
    const firstHit=num>=10||!p.litTargets.has(num);
    if(num>=13&&num<=15) p.missionBits=(p.missionBits||0)|(1<<(num-13)); // R5 無條件設 bit
    if(firstHit){ missionEvent('anyTarget'); // 入列, 裝置分/組效果後 flush (含 target22 早退路徑)
      if(num>=10) missionEvent('soloTarget');
      if(num<=9) missionEvent('sciTarget'); }
    if(num===22){ playSound(56);
      addScore(750); p.litTargets.add(22);
      world.disabledNames.add(name);
      G.kickTimers[name]=G.time+0.1;
      const wasClosed=!p.wormholeOpen; p.wormholeOpen=true; // 獨立開啟旗標 (lite110, control.cpp:2120-2129)
      if(p.activeState!==16) p.wormholeColor=p.wormholeColor%3+1;
      p.wormholeLightsOff=false; // AdvanceWormHoleDestination 重亮箭頭/洞燈 (control.cpp:1220-1224)
      G.arrowColor=p.wormholeColor; // 蟲洞箭頭閃爍期顏色
      for(const _nm of ['lite2','lite3','lite4','lite5','lite6','lite7']) cancelFlash(_nm); // 重開取消 sink flash
      if(wasClosed) flashLight('lite110',3,true); // ThenStayOn 閃3s後常亮, 僅未亮時
      if(wasClosed) setInfo('蟲洞已開啟',2);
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
    if(num>=13&&num<=15&&!wasActive&&!p.activeState&&!G.awaitingDeploy){ // Waiting(state0) 不 dispatch SelectMission, 不可選定 (control.cpp:2340-2345); missionBits 照常累積
      const cand=missionCandidates(p.rank+1);
      let idx=num-13;
      if(p.missionBits===7){ p.missionBits=0; idx=3; } // R5 ==7 消費歸零選第4候選
      if(cand[idx]){ p.selectedState=cand[idx]; flashLight('lite56',2,true); updateMissionMsg(); } // 常駐指示取代選定訊息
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
    return; // missionEvent 由 handleHit wrapper 在組效果後 flush
  }
  if(ev.kind==='rebound'){
    if(ev.speed<=1) return;
    G.anim[name]=G.time; playSound(22);
    addScore(500); missionEvent('rebound');
    if(name==='v_rebo1'||name==='v_rebo2'){ const _ln=name==='v_rebo1'?'lite84':'lite85';
      cancelFlash(_ln); G.timedOn=G.timedOn||{}; G.timedOn[_ln]=G.time+0.1; } // TurnOnTimed 非 flasher
    return;
  }
  if(ev.kind==='oneway'&&(name==='s_onewy9'||name==='s_onewy10')){
    if(ev.speed>0.2) playSound(63); return; } // 阻擋側 soft63 無冷卻 (TOneway.cpp:38-49)
  if(ev.kind==='post'||ev.kind==='wall'){
    if(name==='table') return;
    if(name==='v_bloc1'){ playSound(42); return; }
    const thr=(KICKERS[((ev.obj&&ev.obj.pairs['400'])||[])[0]]||[Infinity])[0]; // 各物件 kicker401
    if(ev.speed>thr) objSound(ev.obj,'406'); // projSpeed>Threshold hard
    else if(ev.speed>0.2) objSound(ev.obj,'304'); // >0.2 soft (TCollisionComponent.cpp:56-75)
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
    else if(!p.flagUp){ p.flagUp=true; p.flagScoreOff=false; p.flagTimer=60; setInfo('旗幟已升級',2);
      missionEvent('flagUpgrade'); }
    else if(!p.jackpotLit){ p.jackpotLit=true; p.jackpotOn=true; p.jackpotTimer=60; setInfo('頭獎已啟用',2); } // R1 燈與累積旗標分離
    else if(!p.bonusLit){ p.bonusLit=true; p.bonusOn=true; p.bonusTimer=60; setInfo('獎分已啟用',2); }
    else if(!p.bonusHeld){ p.bonusHeld=true; setInfo('獎分保留',2); }
    else addScore(5000); // 全亮雙份
    addScore(5000);
  }else if(key==='4,5,6'){
    { const _ms=p.medalStage; p.medalStage=Math.min(3,p.medalStage+1); p.medalTimer=30;
    if(p.medalStage>_ms){ const nm=(DATA.lightGroups.bumper_target_lights||[])[p.medalStage-1]; if(nm) flashLight(nm,2,true); } } // GroupResetAndTurnOn 2 (control.cpp:1932)
    if(p.medalStage===1){ addScore(10000); setInfo('一級嘉獎',2); }
    else if(p.medalStage===2){ addScore(50000); setInfo('二級嘉獎',2); }
    else { awardExtraBall(4); setInfo('三級嘉獎',2); } // Extra Ball 4s 在前 (MedalTargetControl)
  }else if(key==='7,8,9'){
    addScore(1500); p.multTimer=30;
    if(p.multLevel<4){ p.multLevel++;
      const nm=(DATA.lightGroups.top_target_lights||[])[p.multLevel-1]; if(nm) flashLight(nm,2,true); } // GroupResetAndTurnOn 2 (control.cpp:1952)
    setInfo(`場地倍率 ${MULTIPLIERS[p.multLevel]}x`,2);
  }else if(key==='10,11,12'){
    const _was0=p.fuelIdx<=0; p.fuelIdx=11; p.fuelTimer=FUEL_TIMES[11]; if(_was0) updateMissionMsg();
    setInfo('船舶重新加油',2); missionEvent('fuel');
  }else if(key==='13,14,15'){
  }else if(key==='16,17,18'){
    p.kickback.L=true; p.kickbackAtL=G.time;
    if(!p.kickInfiniteL&&!(p.kickFlashL&&G.time-p.kickFlashL<5)) p.kickFlashL=G.time; // 已閃不重錨
    p.kickInfiniteL=false; syncWorldFlags(); // lite30 ThenStayOn5+lite196閃5
    if(p.activeState===8&&p.missionStage===0){ p.wormholeColor=p.wormholeColor%3+1; p.wormholeLightsOff=false; } // 僅首次, Advance 重亮
    missionEvent('grp1618'); playSound(27);
  }else if(key==='19,20,21'){
    p.kickback.R=true; p.kickbackAtR=G.time;
    if(!p.kickInfiniteR&&!(p.kickFlashR&&G.time-p.kickFlashR<5)) p.kickFlashR=G.time;
    p.kickInfiniteR=false; syncWorldFlags();
    missionEvent('grp1921'); playSound(27);
  }
}
function kickbackKick(name,side,ball){ // P2 兩路徑統一：vx*=0.7、vy=-55
  const p=P();
  // kickback[side] 只控 gate 與消耗: easy 時不消耗、gate 永開
  // (Left/RightKickerControl timer expired && !easyMode 才 TGateEnable, control.cpp:1260-1272)
  if(!G.easyMode){ p.kickback[side]=false;
    if(G.easyGateLatch) G.easyGateLatch[side]=false; }
  if(side==='L'){p.kickFlashL=0;p.kickInfiniteL=false;} else {p.kickFlashR=0;p.kickInfiniteR=false;}
  cancelFlash(side==='L'?'lite30':'lite29'); // F13 ResetAndTurnOff
  G.gateEnableAt=G.gateEnableAt||{}; G.gateEnableAt[side]=G.time+0.1;
  G.anim[name]=G.time; playSound(29);
  ball.vx*=0.7; ball.vy=-55;
  delete G.kickTimers[name]; delete G.kickTimers[name+'ball']; delete G.kickTimers[name+'snd'];
  syncWorldFlags();
}
function handleSensor(s,ball,dt){ return withMissionPending(()=>handleSensorInner(s,ball,dt)); }
function handleSensorInner(s,ball,dt){
  const p=P(), name=s.name;
  if(s.kind==='rollover'){
    if(G.tilt) return;
    // P6: 進/出 toggle 狀態機在 update 判定 (TRollover.cpp:38-61)，無方向過濾、無冷卻
    G.anim[name]=G.time;
    objSound(s.obj,'304');
    if(name==='a_roll1'||name==='a_roll2'||name==='a_roll3'){
      if(!p.selectedState) G.trekOn=false; // ML4 頂部航道無選定停 trek
      addScore(2000); missionEvent('toplane'); missionEvent('lane');
      if(G.time<(p.topLaneFlashUntil||0)) return;
      if(p.topLaneLit.has(name)){ if(!G.ftMode) p.topLaneLit.delete(name); } else p.topLaneLit.add(name);
      if(p.topLaneLit.size>=3){
        p.topLaneLit.clear(); p.topLaneFlashUntil=G.time+5; for(const nm of ['lite8','lite9','lite10']) flashLight(nm,5,true); // 整組閃5後滅 (control.cpp:1467)
        p.attackTimer=60; if(p.attackLvl<3){ p.attackLvl++; for(let i=0;i<4;i++) playSound(26); // attack 4顆各播一次 (TBumper.cpp:38-41)
          setInfo('武器已升級',2); missionEvent('attackUpgrade'); }
      }
    }else if(name==='a_roll4'||name==='a_roll8'){
      addScore(20000);
      missionEvent('outlane'); missionEvent('lane');
      if(p.extraLights){ p.extraLights=false; awardExtraBall(); }
      else playSound(37);
      // 外道通過且 kickback 燈亮: 主燈+輔助燈無限閃 (control.cpp:1555-1562)
      // 外道 FlasherStart 無限閃: 已閃(ThenStayOn期)不重錨相位 (TLight.cpp:90-99)
      if(name==='a_roll4'&&p.kickback.L){ if(!p.kickInfiniteL&&!(p.kickFlashL&&G.time-p.kickFlashL<5)) p.kickFlashL=G.time; p.kickInfiniteL=true; }
      if(name==='a_roll8'&&p.kickback.R){ if(!p.kickInfiniteR&&!(p.kickFlashR&&G.time-p.kickFlashR<5)) p.kickFlashR=G.time; p.kickInfiniteR=true; }
    }else if(name==='a_roll5'){
      // BonusLaneRolloverControl: 先計分/墜毀獎，後燃料與使命事件 (control.cpp:1614-1632)
      if(p.lite16){ p.lite16=false; const _ba=collect(G.crashPool);
        setInfo(`獎分已頒發\n${_ba.toLocaleString()}`,2); playSound(53); }
      else { addScore(10000); setInfo('船舶重新加油',2); playSound(36); }
      { const _was0=p.fuelIdx<=0; p.fuelIdx=11; p.fuelTimer=FUEL_TIMES[11]; if(_was0) updateMissionMsg(); }
      missionEvent('lane'); missionEvent('fuel');
    }else if(name==='a_roll6'||name==='a_roll7'){
      const side=name==='a_roll6'?'L':'R';
      const pts=addScore(p.bonusLane[side]?25000:5000);
      if(p.bonusLane[side]){ p.bonusTimer=0; p.bonusLit=false; } // R1 return lane 只清 Lit 與計時，保留 On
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
        p.launchTimer=60; if(p.launchLvl<3){ p.launchLvl++; for(let i=0;i<3;i++) playSound(26); // launch 3顆各播一次
          setInfo('引擎已升級',2); missionEvent('launchUpgrade'); } }
    }else if(/^a_roll1[7-8]\d$/.test(name)){
      const idx=parseInt(name.slice(6),10)-179;
      addScore(500); missionEvent('fuel');
      if(idx===5) missionEvent('roll184');
      const floor=[1,3,5,7,9,11][idx];
      if(p.fuelIdx<=floor){ const _was0=p.fuelIdx<=0; p.fuelIdx=floor; p.fuelTimer=FUEL_TIMES[floor];
        setInfo('船舶重新加油',2); if(_was0) updateMissionMsg(); }
      else { G.anim[name]=G.time; G.literollOffUntil=G.literollOffUntil||{};
        G.literollOffUntil['literoll'+name.slice(6)]=G.time+0.05; } // TurnOffTimed 0.05
    }
    return;
  }
  if(s.kind==='trip'){
    if(G.tilt) return;
    if(G.skillArmed&&G.skillGate){
      const idx=parseInt(name.slice(6),10);
      G.skillCount|=1<<idx; playSound(27); // trip 每次播27
    }
    return;
  }
  if(s.kind==='flag'){
    const sp=clamp(len(ball.vx,ball.vy)*20,5,50000);
    // TFlagSpinner.cpp:18-21,68-76: 兩條有向邊 start->end / end->start(PrevCollider)，
    // SpinDirection=2*(PrevCollider!=edge)-1。a_flag1 下行命中 PrevCollider => dir=-1，
    // 上行 dir=+1 (與 Step108 相反)。speed/dir/frame 為 per-flag 共享單一狀態，
    // 碰撞覆寫 speed/dir 並立即 NextFrame (next=time)，同幀重複碰撞去重不疊鏈。
    const cd=ball._crossDir||[ball.vx,ball.vy];
    const cross=(s.b[0]-s.a[0])*cd[1]-(s.b[1]-s.a[1])*cd[0];
    const fs=G.flagSpin[name]||(G.flagSpin[name]={speed:0,dir:1,frame:0,next:Infinity,lastHit:-9});
    fs.speed=sp; fs.dir=cross>=0?-1:1;
    if(fs.lastHit!==G.time){ fs.next=Math.min(fs.next,G.time); fs.lastHit=G.time; }
    return;
  }
  if(s.kind==='sink'){
    if(ball.state!=='live') return;
    if(G.tilt){ ball.y=15; return; } // tilt sink 直接掉球
    objSound(s.obj,'1100');
    if(name==='v_sink7'){ // 逃生槽：kicker343 boost35, 403=5 吐出 ±5%
      ball.state='captured'; ball.captureKind='sink'; ball.captureUntil=G.time+2.0; ball.ejectSound=48;
      ball.x=s.ex; ball.y=s.ey; ball.vx=0; ball.vy=0;
      ball.eject={x:s.ex,y:s.ey,vx:0,vy:-35*(1+(Math.random()*2-1)*0.05)};
      return;
    }
    const sinkNum=parseInt(name.slice(6),10);
    const sinkMission=()=>{ missionEvent('wormhole'); missionEvent('sink'+sinkNum); };
    sinkMission(); // 入列: 裝置分/鎖球/顏色清除後才 flush (不分 FT)
    const _willLock=G.ftMode&&p.wormholeColor===sinkNum&&G.balls.filter(b=>!b.locked).length<=1;
    if(!_willLock){ const idx=(!p.wormholeColor||p.wormholeColor===sinkNum)?sinkNum-1:p.wormholeColor-1;
      G.arrowColor=idx+1;
      flashLight(['lite5','lite6','lite7'][idx],2,!!p.wormholeColor); // ThenStayOff sink TimerTime=2 (control.cpp:1807)
      flashLight(['lite4','lite2','lite3'][idx],2,!!p.wormholeColor);
      cancelFlash('lite110'); } // sink 時 lite110 ResetAndTurnOff (:1782)
    ball.state='captured'; ball.captureKind='sink'; ball.captureUntil=G.time+2.0; ball.ejectSound=48;
    ball.x=s.ex; ball.y=s.ey; ball.vx=0; ball.vy=0; ball.extraAx=0; ball.extraAy=0; ball.mask=1;
    const spd=35*(1+(Math.random()*2-1)*0.05);
    const sinkDirs={1:[1,1],2:[1,-1],3:[1,1]};
    const sd=sinkDirs[sinkNum]||[1,-1];
    const deploy={x:s.ex,y:s.ey,vx:sd[0]*spd,vy:sd[1]*spd}; // 同 sink 斜射吐出
    if(!p.wormholeColor){
      if(!G.tilt) addScore(2500);
      setInfo('蟲洞',2); ball.eject=deploy;
    }else if(p.wormholeColor===sinkNum){
      if(G.ftMode&&G.balls.filter(b=>!b.locked).length<=1){ // table_bump_ball_sink_lock 守衛 MultiballCount<=1 (control.cpp:1073)
        if(!G.tilt) addScore(10000);
        p.lockCount++;
        if(p.lockCount>=3){
          p.lockCount=0; G.multiball=true; G._mbLiteCount=3; setMusicTrack(3,true); // table_set_multiball Track3 重啟 (:1067)
          G.balls=G.balls.filter(b=>!b.locked);
          setInfo('多球',2); playSound(40);
          ball.eject=deploy;
          for(const sn of world.sensors.filter(x=>x.kind==='sink'&&x.name!=='v_sink'+sinkNum&&x.name!=='v_sink7')){
            const n2=parseInt(sn.name.slice(6),10), d2=sinkDirs[n2]||[1,-1];
            const sp2=35*(1+(Math.random()*2-1)*0.05);
            G.balls.push({x:sn.ex,y:sn.ey,vx:0,vy:0,state:'captured',captureKind:'sink',ejectSound:48,
              captureUntil:G.time+2.0,eject:{x:sn.ex,y:sn.ey,vx:d2[0]*sp2,vy:d2[1]*sp2}, // FT grand sink 音長
              px:sn.ex,py:sn.ey,mask:1,z:BALL_R}); }
        }else{
          setInfo('球已鎖定',2); playSound(49);
          ball.eject=null; ball.locked=true;
          scheduleFeed(2.0,'ftlock',0); // F4 鎖球 2s 後 spawn 滿 charge 自動發射、skill 不重置
        }
      }else if(G.ftMode){ // MultiballCount>1 對色 replay+50000 (:1787-1796)
        if(!G.tilt) addScore(50000);
        if(!G.tilt) p.replayBall=true; setInfo('獎勵重玩',4); setInfo('蟲洞',2);
        ball.eject=deploy;
      }else{ // 原版：對色永遠 replay+5000
        if(!G.tilt){ addScore(5000); p.replayBall=true; }
        setInfo('獎勵重玩',4); setInfo('蟲洞',2); // table_set_replay(4) 後 Wormhole 2
        ball.eject=deploy;
      }
    }else{
      if(!G.tilt) addScore(7500);
      setInfo('蟲洞',2);
      const target=world.sensors.find(x=>x.name==='v_sink'+p.wormholeColor);
      const dirs={1:[1,1],2:[1,-1],3:[1,1]};
      const d=dirs[p.wormholeColor];
      ball.eject={x:target?target.ex:deploy.x,y:target?target.ey:deploy.y,
                  vx:d[0]*spd,vy:d[1]*spd}; // 404 不正規化
    }
    p.wormholeColor=0; p.wormholeOpen=false; p.wormholeLightsOff=false; // sink 關閉蟲洞
    return;
  }
  if(s.kind==='kickout'||s.kind==='gravity'){
    if(ball.state!=='live') return;
    if(name==='a_kout1'&&!(G.gravityOn||p.gravityOn)) return;
    // P7: 捕捉中第二顆 pass-through、吐出後停用 0.05s (TKickout.cpp:98-169)
    G.kickoutBusy=G.kickoutBusy||{}; G.kickoutDisabledUntil=G.kickoutDisabledUntil||{};
    if(G.kickoutBusy[name]&&G.kickoutBusy[name]!==ball) return;
    if(G.time<(G.kickoutDisabledUntil[name]||0)) return;
    G.kickoutBusy[name]=ball; ball.kickoutName=name;
    ball.state='captured'; ball.captureKind='kickout';
    ball.x=s.x; ball.y=s.y; ball.vx=0; ball.vy=0; ball.extraAx=0; ball.extraAy=0; ball.mask=1;
    { const a408=(s.obj.attrs.find(a=>a[0]===408)||[]); ball._origZ=ball.z;
      if(a408.length>3) ball.z=a408[3]; } // 408 捕捉 z (a_kout2/3=0, TKickout.cpp:53-55,112)
    const spdMul=1+(Math.random()*2-1)*0.05;
    if(name==='a_kout3'){
      if(!G.tilt) playSound(57); ball.ejectSound=0; // 黑洞捕捉 soft57、kicker513 無 406 吐出無聲
      ball.captureUntil=G.time+(G.tilt?0.1:1.5);
      if(!G.tilt){ const _pts=addScore(20000); setInfo(`黑洞\n${_pts.toLocaleString()}`,2); }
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
      // 捕捉當下清 gravityOn (G+所有玩家)+lite62 熄, 不可重複刷50k
      // (control.cpp:2164-2172 ActiveFlag=0/lite62 ResetAndTurnOff); gmax/grand 可再開啟
      G.gravityOn=false; for(const pl of G.players) pl.gravityOn=false;
      cancelFlash('lite62'); p._gravAt=0;
      ball.ejectSound=57; // 重力井吐出 hard
      ball.captureUntil=G.time+(G.tilt?0.1:SOUND_DUR[23]); // gravity 音長
      if(!G.tilt){ const _pts=addScore(50000); setInfo(`重力已正常化\n${_pts.toLocaleString()}`,2); } // STRING182
      if(!G.tilt) playSound(23); // tilt 捕捉不多播23
      if(!G.tilt) missionEvent('gravity');
      // DAT 查證 kicker509: boost45, 403=5(±5%), 404=(0,-1,0), 405=1.256637。
      // throw_ball: angle=(1-2r)*405 隨機角 ±1.2566 (TBall.cpp:141-150)；
      // RotateVector 原版 bug 用更新後 X 算 Y (maths.cpp:376-388):
      // 對 (0,-1) 旋轉 θ 得 (sinθ, sin²θ-cosθ)，方向非單位向量，照此實作。
      const th=(1-Math.random()*2)*1.256637;
      const spd=45*spdMul;
      ball.eject={x:s.x,y:s.y,vx:Math.sin(th)*spd,vy:(Math.sin(th)*Math.sin(th)-Math.cos(th))*spd};
    }
    return;
  }
  if(s.kind==='kickback'){
    if(ball.state!=='live') return;
    // 迎面條件: 路徑方向 dot PerpC<0 (有向邊); 直接呼叫無 _crossDir 時以 vy>0 落入判定
    const perp=s.perp||[0,-1];
    const cd=ball._crossDir;
    const approaching=cd?(cd[0]*perp[0]+cd[1]*perp[1]<0):ball.vy>0;
    if(!approaching) return; // 踢出上行不重武裝
    const side=name==='a_kick1'?'L':'R';
    if(G.tilt){ // TKickback.cpp:38-42 tilt 接觸即踢；不消耗旗標、清 arm/hot 計時
      delete G.kickTimers[name]; delete G.kickTimers[name+'ball']; delete G.kickTimers[name+'snd'];
      ball.vx*=0.7; ball.vy=-55; G.anim[name]=G.time; playSound(29); return;
    }
    // TKickback::Collision 不查 gate/kickback 旗標: 碰撞一律 arm，hot 後一律踢；
    // kickback[side] 只控 gate 開閉與踢出時消耗 (未武裝困球亦可踢出)。
    if(!G.kickTimers[name]){ // 第一次碰撞武裝計時0.7s (TimerTime)
      G.kickTimers[name]=G.time+0.7;
      G.kickTimers[name+'ball']=ball;
      return;
    }
    // 0.7s 後 hot (Threshold=0) 持續到踢出，不重跑 0.7s (TKickback.cpp:56-72)
    if(G.time>=G.kickTimers[name]) kickbackKick(name,side,ball);
    return;
  }
}
const SOUND_DUR={23:2.39,32:0.77,33:0.82,40:0.93,43:1.76,44:3.06,46:1.17,47:2.55,53:1.08};
function hyperspaceKickout(){
  const p=P(), lvl=p.hyperLevel;
  const grand=p.grandArmed||(p.activeState===18&&p.missionStage===7);
  const reflex=p.reflex25Until>G.time;
  const tw2=p.activeState===17&&p.missionStage===1; // lite26 TimeWarp2
  const someFlag=(reflex?1:0)|(tw2?2:0)|(grand?4:0); // R15 (control.cpp:2507-2589)
  const lvlSound=grand?0:(someFlag===1?33:(someFlag>=2?32:0)); // flag1 soundwave21, flag2/3 soundwave40=32
  let dur=SOUND_DUR[lvlSound]||0;
  if(lvl===0){ const _pts=addScore(10000); setInfo(`超空間獎分\n${_pts.toLocaleString()}`,2); if(!grand)playSound(lvlSound||43); dur=dur||SOUND_DUR[43]; }
  else if(lvl===1){
    if(G.ftMode){ p.jackpotPool=Math.min(10000000,p.jackpotPool*2);
      setInfo('頭獎加倍',2); if(!grand)playSound(lvlSound||44); dur=dur||SOUND_DUR[44]; } // FT 無金額
    else { const _pts=collect(p.jackpotPool);
      setInfo(`頭獎已頒發\n${_pts.toLocaleString()}`,2); if(!grand)playSound(lvlSound||44); dur=dur||SOUND_DUR[44];
      p.jackpotPool=20000; } } // 旗標續存
  else if(lvl===2){ const _pts=addScore(20000); p.centerPostOn=true; p.centerPostTimer=60;
    syncWorldFlags(); setInfo(`中央柱\n${_pts.toLocaleString()}`,2); if(!grand)playSound(lvlSound||43); dur=dur||SOUND_DUR[43]; }
  else if(lvl===3){ const _pts=addScore(50000); p.extraLights=true; p.extraLightTimer=60;
    setInfo(`加分球可用\n${_pts.toLocaleString()}`,2); if(!grand)playSound(lvlSound||46); dur=dur||SOUND_DUR[46]; }
  else { const _pts=addScore(150000); p.gravityOn=true; G.gravityOn=true;
    setInfo(`重力井\n${_pts.toLocaleString()}`,2); if(!grand)playSound(lvlSound||47); dur=dur||SOUND_DUR[47]; }
  if(reflex){ const _pts=collect(25000); setInfo(`反射射擊獎分\n${_pts.toLocaleString()}`,2); }
  if(grand){ p.grandArmed=false;
    p.multLevel=4; p.multTimer=30; p.medalStage=3; // 大獎 medal 直接滿級
    p.jackpotOn=true; p.jackpotLit=true; p.jackpotTimer=60; p.bonusOn=true; p.bonusLit=true; p.bonusTimer=60; // R1
    p.flagUp=true; p.flagScoreOff=false; p.flagTimer=60; p.bonusHeld=true;
    p.bonusLane.L=true; p.bonusLane.R=true;
    p.extraLights=true; p.extraLightTimer=60;
    p.centerPostOn=true; p.centerPostTimer=60; p.gravityOn=true; G.gravityOn=true;
    p.jackpotPool=Math.max(p.jackpotPool,100000);
    G.crashPool=Math.max(G.crashPool,100000);
    syncWorldFlags();
    // 大獎六則逐則 2s (control.cpp:2521-2541): 倍率10x/頭獎/獎分/旗幟/獎分保留/重力井
    setInfo('場地倍率 10x',2); setInfo('頭獎已啟用',2); setInfo('獎分已啟用',2);
    setInfo('旗幟已升級',2); setInfo('獎分保留',2);
    if(G.ftMode&&G.balls.filter(b=>!b.locked).length<=1) setInfo('多球',2); // table_set_multiball 守衛 count<=1 才訊息 (:1057-1066)
    setInfo('重力井',2);
    playSound(40); playSound(44); playSound(53); dur=0.7+SOUND_DUR[53]; // grand 只三聲
    if(G.ftMode) playSound(40); // FT grand soundwave41 恆播, 已多球亦補 (:2534)
    if(G.ftMode&&G.balls.filter(b=>!b.locked).length<=1){ G.multiball=true; G._mbLiteCount=3; setMusicTrack(3,true); // table_set_multiball (:1055-1069)
      const dirs2={1:[1,1],2:[1,-1],3:[1,1]};
      for(const sn of world.sensors.filter(x=>x.kind==='sink'&&x.name!=='v_sink7')){
        const n2=parseInt(sn.name.slice(6),10), d2=dirs2[n2]||[1,-1];
        const sp2=35*(1+(Math.random()*2-1)*0.05);
        G.balls.push({x:sn.ex,y:sn.ey,vx:0,vy:0,state:'captured',captureKind:'sink',ejectSound:48,
          captureUntil:G.time+0.93,eject:{x:sn.ex,y:sn.ey,vx:d2[0]*sp2,vy:d2[1]*sp2},
          px:sn.ex,py:sn.ey,mask:1,z:BALL_R}); } }
  }
  p.reflex25At=G.time; p.reflex25Until=G.time+(grand?dur+5:5); // R15 一般碰撞時刻+5，僅 grand duration+5
  p.hyperLevel=lvl>=4?0:lvl+1; p.hyperTimer=60;
  if(lvl<4){ const nm=(DATA.lightGroups.hyperspace_lights||[])[lvl]; if(nm) flashLight(nm,2,true); } // GroupResetAndTurnOn 2 只閃新亮那顆 (control.cpp:1750)
  return dur;
}
function rampControl(){ // 1303 觸發線（上層出口）
  const p=P();
  if(G.time-(G.lastRampAt??-9)<0.5) return; G.lastRampAt=G.time;
  if(G.tilt) return;
  const wasSelected=!!p.selectedState, wasActive=!!p.activeState;
  const wasTimeWarp2=p.activeState===17&&p.missionStage===1; // lite55
  // LaunchRampControl flag: lite54 reflex=1, lite55 TW2=2, lite56 selected=4 (control.cpp:1377-1408)
  const flag=(p.reflex54Until>G.time?1:0)|(wasTimeWarp2?2:0)|(wasSelected?4:0);
  const rampSound=flag===1?33:(flag===2||flag===3?31:(flag>=4?35:41));
  const scoreRamp=()=>{
    if(flag&1){ const _pts=collect(25000); setInfo(`反射射擊獎分\n${_pts.toLocaleString()}`,2); }
    if(!flag) addScore(5000); // 無 flag 才坡道分, 無訊息
    playSound(rampSound);
  };
  scoreRamp(); // LaunchRampControl 裝置分先 (control.cpp:1369-1410), 不分 FT
  // MissionControl 只 dispatch 當下狀態一個 controller: active 計 ramp,
  // selected 接受使命; accept 的這次 ramp 不計入新接受的 Launch 使命
  // (SelectMissionController 接受後不重 dispatch, control.cpp:4172-4193)。
  // 故不可把 ramp 入列到 accept 之後 flush。
  if(wasActive) missionEvent('ramp');
  else if(wasSelected) acceptMission();
}

/* ---------- 球掉落 / 換人（drain handler 0x10126ba 順序） ---------- */
function onDrain(){
  const p=P();
  if(G.demo){ // 排水重置 demoFlip/demoChargeAt: 放下擋板、釋放蓄力 (TDemo.cpp:75-84 Reset)
    if(G.demoFlip) for(const side of ['L','R']){ const st=G.demoFlip[side];
      st.at=0; st.off=0;
      if(st.flag){ st.flag=false; G._demoInput=true; pressFlipper(side,false,'demo'); G._demoInput=false; } }
    G.demoChargeAt=0; if(G.charging) releaseCharge(true); }
  if(G.tilt) setMusicTrack(1,false); // TILT 排水時切 Track1，非 tilt 當下 (control.cpp:2742-2746)
  const finish=(msg,secs)=>{
    if(msg) setInfo(msg,secs===undefined?2:secs);
    G.state='between'; G.betweenUntil=G.time+1.82; // drain 407
  };
  if(G.infiniteBalls){ // R9: 不清除、不進 between/crash，sink3 位置立即補球 (control.cpp:2735-2739)
    const sn=world.sensors.find(x=>x.name==='v_sink3');
    G.balls.push({x:sn?sn.ex:-5,y:sn?sn.ey:3,vx:35,vy:35,state:'live',px:sn?sn.ex:-5,py:sn?sn.ey:3,mask:1,z:BALL_R,noCaptureUntil:G.time+0.5});
    G.state='playing'; playSound(48); return; // 無限球無訊息
  }
  G.trekOn=false; // ML4 drain 停 trek
  if(!G.tilt&&G.redeployArmed&&(G.redeployUntil===Infinity||G.time<G.redeployUntil)){
    playSound(38); playSound(58); // 同幀
    G.pendingNext='redeploy'; finish('重新部署',-1); return; // STRING197 永久
  }
  if(!G.tilt&&p.replayBall){
    playSound(38); playSound(58); // 同幀
    p.replayBall=false; // replay 排水不切 Track1 (control.cpp:2753-2762 無 play_track)
    G.pendingNext='redeploy'; finish('重玩球',2); return; // STRING196 2s
  }
  G.multiball=false; G._mbLiteCount=0; if(G.tilt) p.replayBall=false;
  setMusicTrack(1,false); // 一般 drain: lite198=0/32 後 Complete -> Waiting/Gameover 切 Track1
  // (control.cpp:2887-2891,4595,3285); redeploy/replay 上方已 return 不切, FT 使命 Track2 在此回 Track1
  clearMission(); G.awaitingDeploy=true; // 一般 drain 清 mission 框、回 Waiting
  if(!G.tilt){
    const _cb=collect(G.crashPool);
    finish(`墜毀獎分\n${_cb.toLocaleString()}`,2);
    if(p.bonusHeld){ p.bonusHeld=false; } else G.crashPool=25000;
  }else{
    finish(null); // TILT! 永久訊息已於 tilt 時顯示, 無獎分取消訊息
    if(!p.bonusHeld) G.crashPool=25000;
    p.bonusHeld=false;
  }
  resetBallState(p);
  G.balls=G.balls.filter(b=>!b.locked); if(!G.ftMode) p.lockCount=0; // FT locked 計數跨球保留
  if(p.extraBalls>0){ p.extraBalls--; playSound(58); // tilt+extra 只播58, 非tilt亦只58 (無38)
    setInfo(`玩家 ${G.cur+1} 再次射球`,-1); G.pendingNext='extra'; return; }
  playSound(38); // 無 extra 才 soundwave27
  const isLast=G.cur===G.players.length-1;
  if(isLast&&p.ball>=3){ G.pendingNext='gameover';
    const _hs=loadHighScores();
    // drain 只存資格旗標；HIGH SCORE 於 gameOver clearMission 後顯示+播音，只擋 demo 不擋作弊
    // (control.cpp:2716-2726 chk_highscore, pb.cpp:735-744)
    G.highScoreQual=!G.demo&&G.players.some(pl=>pl.score>0&&(_hs.length<5||pl.score>_hs[_hs.length-1].score));
    return; }
  G.pendingNext=isLast?'nextRound':'nextPlayer';
}
function doPendingNext(){
  const kind=G.pendingNext; G.pendingNext=null;
  if(kind==='gameover'){ gameOver(); return; }
  if((kind==='nextRound'||kind==='nextPlayer')&&G.players.length>1){
    P().jackpotOn=false; P().bonusOn=false; // R1 多人真換人清出局玩家 On (TPinballTable.cpp:551-552)
  }
  if(kind==='nextRound'){ G.players.forEach(pl=>pl.ball++); G.cur=0; }
  else if(kind==='nextPlayer'){ G.cur++; }
  if((kind==='nextRound'||kind==='nextPlayer')&&G.players.length>1) G._playerChangedPending=true; // SwitchToNextPlayer 才 PlayerChanged
  if(kind!=='extra'&&kind!=='redeploy')
    setInfo(G.demo?`演示\n玩家 ${G.cur+1}`:`玩家 ${G.cur+1}`,-1); // STRING127-134 永久
  scheduleFeed(0,kind==='redeploy'?'redeploy':true); // F3 drain 後 1.82(between)+0.96(feed)
}
function loadHighScores(){
  try{
    const v=JSON.parse(localStorage.getItem('pinball_highscores')||'[]');
    if(!Array.isArray(v)) return [];
    return v.filter(s=>s&&typeof s.score==='number'&&isFinite(s.score))
            .map(s=>({name:String(s.name===undefined?'CADET':s.name).slice(0,31),score:s.score}))
            .sort((a,b)=>b.score-a.score).slice(0,5);
  }catch(e){ return []; }
}
function escHtml(s){ return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function gameOver(){
  G.state='gameover'; G.gameOver=true; G.gameOverAt=G.time; G.balls=[]; G.trekOn=false;
  G.creditsActive=false; G.quoteActive=false; G.idleTime=0;
  G.endGameDone=false; // EndGame 前 3 秒仍 InGame (TPinballTable.cpp:557-562,687-692)
  playSound(19);
  clearMission(); setInfo('遊戲結束',-1); // STRING135 永久, mission 清空
  if(G.highScoreQual){ playSound(20); setMission('高分',-1); } // clearMission 後才顯示 HIGH SCORE
  G.carouselStep=null;
  G.gameOverCarouselAt=G.time+3;
  setMusicTrack(1,false);
  if(G.demo){ G.gameOverScoresAt=0; return; }
  G.gameOverScoresAt=G.time+3; G.gameOverGen=G.gen;
}
function gameOverCarousel(){ // GameoverController 狀態機逐步即時讀表 (control.cpp:3274-3360)
  if(G.state!=='gameover'){ G.gameOverCarouselAt=0; return; }
  setInfo('按 F2 開始新局',-1);
  const st=G.carouselStep||(G.carouselStep={phase:'title',idx:0});
  clearMission();
  if(st.phase==='player'&&st.idx<G.players.length){
    setMission(`玩家 ${st.idx+1} 的分數\n${G.players[st.idx].score.toLocaleString()}`,3);
    st.idx++; if(st.idx>=G.players.length){ st.phase='high'; st.idx=0; }
    G.gameOverCarouselAt=G.time+3; return;
  }
  if(st.phase==='high'){
    const hs=loadHighScores(); // 每步即時讀表
    if(st.idx<5&&hs[st.idx]&&hs[st.idx].score>0){
      setMission(`高分 ${st.idx+1}\n${hs[st.idx].score.toLocaleString()}`,3);
      st.idx++; G.gameOverCarouselAt=G.time+3; return;
    }
    st.phase='title'; st.idx=0;
  }
  setMission('3D 彈珠台\n太空軍校生',10);
  st.phase='player'; st.idx=0; G.gameOverCarouselAt=G.time+10;
}
function gameOverScores(){
  const scores=loadHighScores();
  if(G.cheatUsed) return; // 作弊不強制彈表 (pb.cpp:695-721)
  const order=G.players.map((pl,i)=>i).sort((a,b)=>G.players[b].score-G.players[a].score);
  const winners=order.filter(i=>{ const sc=G.players[i].score;
    return sc>0&&(scores.length<5||sc>scores[scores.length-1].score); });
  if(!winners.length) return; // 無人入榜不強制彈表
  // 高分音20 已於 drain 時播 (soundwave3)
  let wi=0;
  const askNext=()=>{
    // 低項: 每人問名前以當前表重算資格
    while(wi<winners.length){
      const sc0=G.players[winners[wi]].score;
      const table=scores.slice().sort((a,b)=>b.score-a.score);
      if(sc0>0&&(table.length<5||sc0>table[table.length-1].score)) break;
      wi++;
    }
    if(wi>=winners.length){
      scores.sort((a,b)=>b.score-a.score); scores.length=Math.min(scores.length,5);
      try{ localStorage.setItem('pinball_highscores',JSON.stringify(scores)); }catch(e){}
      overlayOnClose=null; showHighScores(); return;
    }
    const i=winners[wi], sc=G.players[i].score;
    showOverlay(`<h2>新高分！</h2><p>玩家 ${i+1}　${sc.toLocaleString()} 分</p>
      <p><input id="hsName" type="text" maxlength="31" value="Player ${i+1}"
        style="font-size:18px;padding:8px;width:80%;max-width:300px"></p>
      <p><button id="btnHsOk" type="button" style="font-size:16px;padding:8px 24px">確定</button>
      <button id="btnHsSkip" type="button" style="font-size:16px;padding:8px 24px">跳過</button></p>`);
    const inp=document.getElementById('hsName');
    const done=save=>{
      if(save) scores.push({name:String(inp?inp.value:'').slice(0,31),score:sc}); // 空名可存
      wi++; overlayOnClose=null; askNext();
    };
    overlayOnClose=()=>{ wi++; overlayOnClose=null; askNext(); }; // F10/低項 關閉等同跳過續跑，不孤兒化
    const ok=document.getElementById('btnHsOk'), sk=document.getElementById('btnHsSkip');
    if(ok) ok.onclick=()=>done(true);
    if(sk) sk.onclick=()=>done(false);
    if(inp){ inp.focus(); inp.select();
      inp.onkeydown=e=>{ if(e.key==='Enter') done(true); else if(e.key==='Escape') done(false); e.stopPropagation(); }; } // Esc=跳過不保存
  };
  askNext();
}
function showHighScores(){
  const scores=loadHighScores();
  let rows='';
  for(let i=0;i<5;i++){ const s=scores[i]; // 永遠 5 列 (high_score.cpp:145-190)
    rows+=`<tr><td>${i+1}</td><td>${s?escHtml(s.name):''}</td><td>${s?s.score.toLocaleString():''}</td></tr>`; }
  showOverlay(`<h2>高分表</h2><table><tr><th>名次</th><th>姓名</th><th>得分</th></tr>${rows}</table>
    <p>玩家分數：${G.players.map((p,i)=>`玩家${i+1} ${p.score.toLocaleString()}`).join('　')}</p>
    <p>按 F2 或「新局」再玩一場。</p>
    <p><button id="btnClearScores" type="button">清除高分紀錄</button></p>`);
  if(G.pendingNewGame!=null){ const n=G.pendingNewGame; G.pendingNewGame=null;
    overlayOnClose=()=>newGame(n); }
  if(G.pendingDemo){ G.pendingDemo=false; const prev=overlayOnClose;
    overlayOnClose=()=>{ if(prev)prev(); startDemo(); }; }
  const bc=document.getElementById('btnClearScores');
  if(bc) bc.onclick=()=>{ // 清除加確認 (high_score.cpp:210-224 Confirm)
    bc.outerHTML='<span>確定清除高分？<button id="btnClearYes" type="button">確定</button> <button id="btnClearNo" type="button">取消</button></span>';
    const yes=document.getElementById('btnClearYes'), no=document.getElementById('btnClearNo');
    if(yes) yes.onclick=()=>{ const f=overlayOnClose;
      try{localStorage.removeItem('pinball_highscores');}catch(e){}
      showHighScores(); overlayOnClose=f; };
    if(no) no.onclick=()=>{ const f=overlayOnClose; showHighScores(); overlayOnClose=f; }; };
}
let overlayOnClose=null;
function overlayOpen(){ const ov=document.getElementById('overlay'); return !!(ov&&!ov.hidden); } // F9
function showOverlay(html,onClose){
  const ov=document.getElementById('overlay');
  if(typeof remapHandler!=='undefined'&&remapHandler){ document.removeEventListener('keydown',remapHandler,true); remapHandler=null; } // F10 取代時清除
  const prev=overlayOnClose; // F10 onClose 不被取代遺失：串接
  overlayOnClose=(prev||onClose)?()=>{ if(prev)prev(); if(onClose)onClose(); }:null;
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
  for(const f of flippers){
    if(f._recoil&&f.omega){
      // TFlipper::FlipperCollision (TFlipper.cpp:170-182): 碰撞子步
      // CurrentAngle -= deltaAngle/(|MoveSpeed|*5), AngleRemainder += |advance|
      // (不前進該子步); 其餘子步正常前進。子步數 GetFlipperStepAngle
      // (TFlipper.cpp:130-144): ceil(DistanceDiv*|delta|*InvT1Radius) 上限3。
      const distDiv=f.length+BALL_R+f.r1, invT1=1.5/(BALL_R+f.r1);
      const steps=Math.min(3,Math.max(1,Math.ceil(distDiv*Math.abs(f.omega*dt)*invT1)));
      f.angle+=f.omega*dt*(steps-1)/steps-Math.sign(f.omega)*dt/(5*steps);
      f._recoil=false;
    }else f.angle=flipperAngleAt(f,dt);
  }
}
function launchBall(){
  const ball=G.balls.find(b=>b.state==='plunger');
  if(!ball) return;
  // EXE 0x101875f：boost = charge*(1+rand*0.1)，charge 0-100，無最低初速
  const charge=Math.max(G.ftMode?0.78125:1,G.plungerCharge); // 按下立即+increment: 非FT 1 / FT 50/64=0.78125 (TPlunger.cpp:35)
  ball.state='live';
  ball.vx=0; ball.vy=-charge*(1+Math.random()*0.1); // boost可達110，積分後才截60
  G.state='playing'; G.launchTime=G.time; G.launchedOnce=true;
  playSound(34);
  G.plungerCharge=0; G.charging=false;
  Music.start();
}
/* 撞桌（EXE 0x1014dcf/0x1015072）：衝量 (±2,+1)/(0,+1)（nudge.cpp），
   0.4s 後或放開按鍵時反向衝量（桌面位移模型）；tilt meter 按住+4/s、
   放開-1/s，>0.5 警告、>1.0 TILT、結束重置-2（0x1014c62）。左右鍵對應推定。 */
function nudgeStart(key,dx,dy,source){ if(G.paused||G.demo) return; noteInput();
  // pb InputDown: InGame 即可撞桌 (between/feedwait/gameover 前3秒仍 InGame)，EndGame 後不可；tilt 不可
  if(G.tilt||(G.state==='gameover'&&G.endGameDone)) return;
  source=source||'api';
  const ex=G.nudges[key];
  if(ex){ ex.sources.add(source); return; } // ML1 來源 refcount
  for(const k of Object.keys(G.nudges)) G.nudges[k].until=Infinity; // 共用計時：舊方向自動反衝取消
  G.nudges[key]={dx,dy,until:G.time+0.4,sources:new Set([source])};
  // nudge.cpp:38-62,82 render::shift(floor(dx+0.5),floor(0.5-dy)):
  // 左撞桌(+2,-1) 右撞桌(-2,-1) 底(0,-1) px，事件式 offset，保持至反衝瞬間回正
  G.shakeX=(G.shakeX||0)+Math.floor(dx+0.5); G.shakeY=(G.shakeY||0)+Math.floor(0.5-dy);
  for(const b of G.balls) if(b.state==='live'){ b.vx+=dx*0.5; b.vy+=dy*0.5; } // _nudge乘0.5 (nudge.cpp:64)
}
function nudgeEnd(key,source,force){
  const n=G.nudges[key]; if(!n) return;
  if(!force&&source){ n.sources.delete(source); if(n.sources.size) return; } // ML1
  delete G.nudges[key];
  G.shakeX=(G.shakeX||0)-Math.floor(n.dx+0.5); G.shakeY=(G.shakeY||0)-Math.floor(0.5-n.dy); // 瞬間回正
  for(const b of G.balls) if(b.state==='live'){ b.vx-=n.dx*0.5; b.vy-=n.dy*0.5; }
}
function nudge(dx,dy){ nudgeStart('api',dx,dy); }
function plungerCanCharge(){
  // TPlunger.cpp:69-70 Pressed: 非FT隨時可蓄；FT 限 MultiballCount>0 && !Tilt。
  // MultiballCount=場上未鎖定球數 (feed++ / drain-- / lock--)，非 multiball 旗標。
  if(G.state==='ready') return true;
  return !!(G.ftMode&&!G.tilt&&G.balls.some(b=>!b.locked));
}
function update(dt){
  if(!G||G.paused) return;
  G.time+=dt;
  if(G.rollState) for(const _rk in G.rollState){ const st=G.rollState[_rk];
    if(st.inside&&st.inside.size) for(const b of st.inside) if(!G.balls.includes(b)) st.inside.delete(b); } // Step119 免 Object.values/spread
  world.now=G.time;
  for(const b of G.balls) b.collisionDisabled=false; // pb.cpp:377
  world.tilt=G.tilt;
  world.maxPullback=G.ftMode?50:100;
  // F3 feed 排程：feed 音在 feed-wait 開始播，feedAt 才 spawn
  if(G.state==='feedwait'){
    if(!G.playerMsgShown&&G.time>=(G.playerMsgAt||0)){ G.playerMsgShown=true;
      setInfo(G.demo?'演示\n玩家 1':'玩家 1',-1); }
    if(!G.feedSoundPlayed&&G.time>=(G.feedPhaseAt||0)){ G.feedSoundPlayed=true; playSound(21);
      if(G.clearBmaxAtFeed){ G.infiniteBalls=false; G.clearBmaxAtFeed=false; } } // feed timer 時刻清 bmax
    if(G.time>=(G.feedAt||0)){
      const kind=G.pendingSpawn; G.pendingSpawn=null;
      if(kind==='ftlock'){ // F4: 2s 後 spawn 並滿 charge 自動發射、skill 不重置
        G.balls=G.balls.filter(b=>b.locked);
        G.balls.push({x:-7.021,y:11.675,vx:0,vy:0,state:'plunger',px:-7.021,py:11.675,mask:1,z:BALL_R});
        G.state='ready'; G.plungerCharge=50; G.charging=false; G.tiltMeter=-2;
        launchBall();
      }else spawnBallInPlunger(kind);
    }
  }
  // F6 GameOver 3s 遊戲時間排程（世代檢查防 demo 切換誤跳）
  if(G.state==='gameover'&&!G.demo&&G.gameOverScoresAt&&G.gameOverGen===G.gen&&G.time>=G.gameOverScoresAt){
    G.gameOverScoresAt=0; gameOverScores();
  }
  if(G.state==='gameover'&&!G.endGameDone&&G.time>=(G.gameOverAt||0)+3){
    G.endGameDone=true; // mode GameOver: 擋板/撞針/作弊門控以此為界
    for(const f of flippers){ f.pressed=false; f.sources=new Set(); } }
  if(G.state==='gameover'&&G.gameOverCarouselAt&&G.time>=G.gameOverCarouselAt) gameOverCarousel();
  for(const f of flippers) updateFlipper(f,dt);
  // 撞針蓄力：+1/25ms = 40/s，2.5 秒蓄滿（EXE 0x1017314）
  // P1: FT multiball 非 tilt 亦可蓄力 (TPlunger.cpp:69-76)
  if(G.charging && plungerCanCharge()){
    // FT: MaxPullback=50, increment 50/64 per 0.025s (TPlunger.cpp)
    G.plungerCharge=clamp(G.plungerCharge+(G.ftMode?31.25:40)*dt,0,G.ftMode?50:100);
  }
  // 撞桌反向衝量到期
  for(const key of Object.keys(G.nudges)){
    if(G.time>=G.nudges[key].until) nudgeEnd(key,null,true);
  }
  // tilt meter（EXE 0x1014c62）
  if(!G.tilt){
    if(Object.keys(G.nudges).length) G.tiltMeter+=4*dt;
    else { G.tiltMeter-=1*dt; if(G.tiltMeter<=0) G.tiltMeter=0; } // pb.cpp:317-320
    if(G.tiltMeter>0.5) setInfo('小心...',2); // 每幀 Display 持續刷新
    G.tiltWarned=G.tiltMeter>0.5;
    if(G.tiltMeter>1.0&&G.state!=='between'&&G.state!=='gameover'&&G.state!=='feedwait'){
      G.tilt=true; G._blockerSilent=true; P().fuelIdx=0; P().fuelTimer=Infinity; P().fuelExpired=true; G.tiltAt=G.time; G.infiniteBalls=false; // R14/R9; 燃料 SetTiltLock Reset 殺計時 (TLightBargraph.cpp:64-66)
      // TKickback SetTiltLock: kill timer, KickActive=0, Threshold=inf (TKickback.cpp:22-33)
      for(const k of Object.keys(G.kickTimers)) if(k.startsWith('a_kick')) delete G.kickTimers[k];
      clearInfo(); clearMission(); setInfo('TILT!',-1); playSound(62); // 雙框 Clear+TILT!永久；Track1 排水時才切
      // P3: ready 狀態觸發 tilt 時球在撞針自動全力彈出 (TPlunger.cpp:49-55)
      const pb=G.balls.find(b=>b.state==='plunger');
      if(pb&&G.state==='ready'){ pb.state='live'; pb.vx=0;
        pb.vy=-(G.ftMode?50:100)*(1+Math.random()*0.1);
        G.state='playing'; G.charging=false; G.plungerCharge=0; }
    }
  }
  // 燃料 bargraph 段計時（904表，滿格約72秒；0格到期才放棄）
  const p=P();
  if(G.state==='playing'||G.state==='ready'||G.state==='between'||G.state==='feedwait'){ // R10 (TLightBargraph.cpp:36-52)
    p.fuelTimer-=dt;
    if(p.fuelTimer<=0){
      if(p.fuelIdx>0){
        p.fuelIdx--; p.fuelTimer=FUEL_TIMES[p.fuelIdx];
        if(p.fuelIdx===1&&!G.awaitingDeploy) setMission('警告 -- 燃料不足',4); // 非 Waiting(lite198Msg!=0) 就顯示 (control.cpp:2323-2327)
      }else{
        p.fuelTimer=Infinity; p.fuelExpired=true; // index0 到期 CountdownEnded 後無新計時, 不每3秒重觸發 (TLightBargraph.cpp:105-118)
        if(p.activeState&&!G.tilt){
          // 燃料中止不歸零 bumper: lite198 先改 1 才 Complete (control.cpp:2316-2317),
          // Alien/BlackHole 的 SetBmpIndex(0) handler 不被 dispatch
          p.wormholeLightsOff=true; // SpaceRadiation 等中止熄蟲洞箭頭/洞燈, wormholeColor 保留 (Select Complete :4318-4319)
          p.activeState=0; p.selectedState=0; p.missionProgress={};
          p.missionStage=0; p.stageCount=0;
          for(let n=13;n<=15;n++) p.litTargets.delete(n);
          delete p.soloClearAt[13]; cancelFlash('lite56');
          for(const nm of (DATA.lightGroups.ramp_tgt_lights||[])) cancelFlash(nm);
          delete p._goalKey; delete p._selKey;
          G.trekOn=false; setMusicTrack(1,false); // R17/F13/ML4/F14
          p.missionBits=0; // R5 燃料放棄經 ControlMissionComplete 清 lite101 bits (control.cpp:2309-2317->4312)
          setMission('使命已中止',4); updateMissionMsg();
        }else if(!G.awaitingDeploy) updateMissionMsg(); // 耗盡非 active 切 Re-Fuel 指示
      }
    }
  }
  // 衰減/限時機制
  const decay=(timer,fn)=>{ if(p[timer]>0){ p[timer]-=dt; if(p[timer]<=0) fn(); } }; // 原版牆鐘計時
  decay('multTimer',()=>{ if(p.multLevel>0){ p.multLevel--; if(p.multLevel>0)p.multTimer=30; } });
  decay('attackTimer',()=>{ if(p.attackLvl>0){p.attackLvl--; for(let i=0;i<4;i++) playSound(26); if(p.attackLvl>0)p.attackTimer=60;} }); // attack 4顆各播
  decay('launchTimer',()=>{ if(p.launchLvl>0){p.launchLvl--; if(p.launchLvl===0&&p.activeState===7&&p.missionStage===1){p.missionStage=0;updateMissionMsg();} for(let i=0;i<3;i++) playSound(26); if(p.launchLvl>0)p.launchTimer=60;} }); // launch 3顆各播
  decay('hyperTimer',()=>{ if(p.hyperLevel>0){ p.hyperLevel--; if(p.hyperLevel>0)p.hyperTimer=60; } });
  decay('extraLightTimer',()=>{ p.extraLights=false; });
  decay('flagTimer',()=>{ p.flagUp=false; });
  decay('jackpotTimer',()=>{ p.jackpotOn=false; p.jackpotLit=false; }); // R1 到期兩者 false
  decay('bonusTimer',()=>{ p.bonusOn=false; p.bonusLit=false; });
  decay('medalTimer',()=>{ if(p.medalStage>0){ p.medalStage--; if(p.medalStage>0)p.medalTimer=30; } });
  decay('centerPostTimer',()=>{ p.centerPostOn=false; syncWorldFlags(); });
  // 目標 re-enable 計時
  for(const n in G.kickTimers){ const until=G.kickTimers[n]; // Step119 for-in 免 entries 配置
    // kickback hot 只由感測器碰撞踢出 (TKickback Collision)，不做區域判定:
    // 區域判定過寬會踢到外道/排水附近未接觸 kickback 邊的球。
    if(typeof until==='number'&&G.time>=until&&/^a_kick[12]$/.test(n)&&G.time>=(G.kickTimers[n+'snd']||0)){
      G.kickTimers[n+'snd']=G.time+0.1; playSound(29); G.anim[n]=G.time; } // TKickback hot: 每0.1s 重播音+SpriteSet(1) 直到踢出 (TKickback.cpp:56-72)
    if(typeof until==='number'&&G.time>=until&&n.startsWith('a_targ')){
      world.disabledNames.delete(n); if(n==='a_targ4')playSound(53); if(n==='a_targ7')playSound(30); delete G.kickTimers[n];
    }
  }
  for(const g0 in (p.soloClearAt||{})){ const until=p.soloClearAt[g0];
    if(G.time>=until){ for(let n=+g0;n<+g0+3;n++) p.litTargets.delete(n);
      delete p.soloClearAt[g0]; } }
  // 旗幟旋轉: per-flag 共享 speed/dir/frame，間隔=衰減後 1/speed (TFlagSpinner.cpp:68-112)
  for(const n in G.flagSpin){ const fs=G.flagSpin[n];
    let guard=0;
    while(fs.speed>=5&&G.time>=fs.next&&guard++<1000){
      fs.frame=(fs.frame+(fs.dir||1)+8)%8;
      G.anim[n]=G.time-fs.frame*0.01;
      // 僅 playing 計分/計使命: between/gameover 旗幟照轉但不計分不計使命
      const scoring=!G.tilt&&G.state==='playing';
      if(scoring){ addScore(((p.flagUp&&!p.flagScoreOff)||p.flagLights)?2500:500); missionEvent('flag'); }
      if(!G.tilt) objSound(byName[n],'304'); // NextFrame 每幀播，tilt 不播
      if(fs.frame===0&&scoring&&p.wormholeColor&&p.activeState!==16){ p.wormholeColor=p.wormholeColor%3+1; p.wormholeLightsOff=false; }
      fs.speed*=0.65; // 先衰減 (SpeedDecrement 0.65)
      if(fs.speed>=5) fs.next+=1/fs.speed; else fs.next=Infinity;
    }
    if(fs.speed<5){ G.flagFrame=G.flagFrame||{}; G.flagFrame[n]=fs.frame%8; delete G.flagSpin[n]; } // 停轉幀保留
  }
  // P2: kickback hot 不過期（原 +0.1 窗口刪除已移除，TKickback.cpp:56-72）
  syncWorldFlags();
  for(const b of G.balls) if(b.state==='plunger'&&b.y<11.675){ // 餵球落下動畫
    b.vy=(b.vy||0)+GRAV*gravScale*dt; b.y=Math.min(11.675,b.y+b.vy*dt);
    if(b.y>=11.675) b.vy=0; }
  // between 換人排程（遊戲時間，暫停/新局不污染）
  if(G.state==='between'&&G.time>=G.betweenUntil&&G.pendingNext) doPendingNext();
  if(G.demo){
    if(G.state==='gameover'&&G.time-(G.gameOverAt||0)>8){ // EndGame 3s+TDemo 5s，跳燈光秀約0.96s餵球
      const n=G.players.length; newGame(n); G.demo=true;
      G.lightShowUntil=G.time; G.feedPhaseAt=G.time; G.feedAt=G.time+0.96; G.playerMsgAt=G.time;
      setInfo('演示\n玩家 1',-1); G.playerMsgShown=true; }
    // TDemo 五邊有向橫越 (TDemo.cpp:43-56,96-136; DAT demo 1400-1404, 407 計時)
    G.demoFlip=G.demoFlip||{L:{},R:{}};
    const demoEdges=[
      {id:1400,segs:[[[2.0339,10.793],[2.5983,11.5627]]]},
      {id:1401,segs:[[[0.6776,12.8055],[0.2564,11.7231]],[[0.2564,11.7231],[2.0595,10.7673]],[[2.0595,10.7673],[0.6776,12.8055]]]},
      {id:1402,segs:[[[-2.6211,11.6403],[-2.0738,10.8193]]]},
      {id:1403,segs:[[[-2.0537,10.8522],[-0.1338,11.7166]],[[-0.1338,11.7166],[-0.6094,12.8264]],[[-0.6094,12.8264],[-2.0537,10.8522]]]},
      {id:1404,segs:[[[-7.9463,10.8699],[-6.3813,10.8699]]]}]; // 1404 offset -0.3
    const flipNow=side=>{ const st=G.demoFlip[side];
      if(!st.flag){ st.at=0; st.flag=true; G._demoInput=true; pressFlipper(side,true,'demo'); G._demoInput=false;
        st.off=G.time+0.6-Math.random()*0.4; } }; // UnFlip 0.4+0.2-rand*0.4
    // FT 多球撞針蓄力: 有球在撞針/發射道且 plungerCanCharge() 即可，不綁 state==='ready'
    // (TDemo.cpp:124-132 1404 只查 PlungerFlag; TPlunger.cpp:69-76 Pressed 門控)
    const demoLaneBall=()=>G.balls.some(b=>b.state==='plunger'||(b.state==='live'&&b.x<-6.4&&b.y>10));
    const demoSettledLaneBall=()=>G.balls.some(b=>(b.state==='plunger'&&b.y>=11.6)||
      (b.state==='live'&&b.x<-6.4&&b.y>11.2&&b.vy>=-1));
    for(const b of G.balls){
      if(b.state!=='live'&&b.state!=='plunger') continue;
      if((b.mask||1)!==1) continue; // demo 邊 CollisionGroup=1，mask1 才觸發
      const path=(b.state==='live'&&b.path&&b.path.length>1)?b.path
        :[[b.px!==undefined?b.px:b.x,b.py!==undefined?b.py:b.y],[b.x,b.y]];
      for(let i=0;i<path.length-1;i++){
        const p0=path[i], p1=path[i+1];
        if(p0[0]===p1[0]&&p0[1]===p1[1]) continue;
        for(const e of demoEdges) for(const [ea,eb] of e.segs){
          if(!segCross(p0,p1,ea,eb)) continue;
          const dx=eb[0]-ea[0], dy=eb[1]-ea[1], L=len(dx,dy)||1;
          if((p1[0]-p0[0])*(dy/L)+(p1[1]-p0[1])*(-dx/L)>=0) continue; // 有向：dir·PerpC<0
          if(e.id===1400){ const st=G.demoFlip.L; if(!st.at&&!st.flag) st.at=G.time+0.3-Math.random()*0.2; }
          else if(e.id===1401) flipNow('L');
          else if(e.id===1402){ const st=G.demoFlip.R; if(!st.at&&!st.flag) st.at=G.time+0.3-Math.random()*0.2; }
          else if(e.id===1403) flipNow('R');
          else if(e.id===1404&&!G.charging&&demoLaneBall()&&plungerCanCharge()){
            G.charging=true; G.plungerCharge=0; playSound(59); G.demoChargeAt=G.time+2+Math.random(); }
        }
      }
    }
    if(!G.charging&&demoSettledLaneBall()&&plungerCanCharge()){
      G.charging=true; G.plungerCharge=0; playSound(59); G.demoChargeAt=G.time+2+Math.random(); } // 起蓄力音59
    if(G.charging&&G.demoChargeAt&&G.time>=G.demoChargeAt){ G.demoChargeAt=0; releaseCharge(true); }
    for(const side of ['L','R']){ const st=G.demoFlip[side];
      if(st.at&&G.time>=st.at) flipNow(side);
      if(st.off&&G.time>=st.off){ st.off=0; st.flag=false;
        G._demoInput=true; pressFlipper(side,false,'demo'); G._demoInput=false; } }
  }
  // FT 非 demo 閒置 60s 自動 credits (pb.cpp:292-297)
  // pb.cpp:292-297 門控僅 FT+!demo+!CreditsActive, 無 game_mode 門控: gameover idle 亦觸發 credits
  if(G.ftMode&&!G.demo&&!G.creditsActive){ G.idleTime=(G.idleTime||0)+dt;
    if(G.idleTime>=60){ G.idleTime=0; showCredits(); } }
  // 力場（kickout/gravity/hole/ramp）步進前設定 extraAx/Ay（步進前設定 extraAx/Ay）
  for(const ball of G.balls){
    ball.extraAx=0; ball.extraAy=0;
    if(ball.state!=='live') continue;
    // 坡道面片場力（mask2）+ 總阻力0.4
    if(ball.mask===2){
      // facet 力: TRamp plane 碰撞時記 RampFieldForce/CollisionOffset 並持續
      // (TRamp.cpp:118-149)，非每幀重選最近面片。球在某面片內才更新 lastFacet，
      // 面片外沿用 lastFacet；無紀錄 (剛入坡) 才以最近重心初始化。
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
      if(inF) ball.lastFacet={ramp:rampObj.name,facet:inF};
      const useF=inF||(ball.lastFacet&&ball.lastFacet.ramp===rampObj.name?ball.lastFacet.facet:bestF);
      const fb=rampObj.fieldBox; // TRamp Field box (Sic) 經 edges_insert_square grid 量化:
      // field 插入與 rect 重疊的 box, 球所在 box 有 field 才作用 (FieldEffects)
      const inFieldRect=!fb||(boxX(ball.x)>=boxX(fb.xMin)&&boxX(ball.x)<=boxX(fb.xMax)&&
        boxY(ball.y)>=boxY(fb.yMin)&&boxY(ball.y)<=boxY(fb.yMax));
      if(useF&&inFieldRect){
        ball.z=useF.plane[0]*ball.x+useF.plane[1]*ball.y+BALL_R+useF.plane[2];
        ball.extraAx+=useF.force[0]-ball.vx*0.2;
        ball.extraAy+=useF.force[1]-ball.vy*0.2;
      }
    }else if(ball.mask!==4) ball.z=BALL_R; // mask4 保留坡道出口 z，不重置 0.3 (TRamp.cpp:165-173 BallZOffsetFlag=0 時 z 不變)
    // kickout/gravity/hole 力場 F=305*u - v
    for(const sn of world.sensors){
      if(sn.kind!=='kickout'&&sn.kind!=='gravity'&&sn.kind!=='hole') continue;
      if(!(sn.mask&(ball.mask||1))) continue;
      if(sn.name==='a_kout1'&&!(G.gravityOn||p.gravityOn)) continue;
      if(G.kickoutBusy&&G.kickoutBusy[sn.name]) continue; // P7 捕捉中無力場
      if(sn.kind==='hole'&&G.balls.some(o=>o.state==='captured'&&o.captureKind==='hole')) continue; // THole 捕捉中 FieldEffect=0
      if(G.kickoutDisabledUntil&&G.time<(G.kickoutDisabledUntil[sn.name]||0)) continue;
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
      if(ball.captureKind==='hole'&&G.time>=ball.captureUntil){
        // THole 第二階段: 0.5s(FT 0)後漸落至 ZSetValue 0.3258 才釋放, 不還原捕捉前 z
        // Direction.Z -= 25*dt*0.2; Position.Z += Direction.Z (THole.cpp:103-122)
        ball._holeZVel=(ball._holeZVel||0)-25*dt*0.2; ball.z+=ball._holeZVel;
        if(ball.z>0.3258) continue;
        ball.z=0.3258; ball._holeZVel=0;
      }
      if(G.time>=ball.captureUntil && ball.eject &&
         (ball.captureKind==='sink'||(!ball.captureKind&&ball.ejectSound===48)) &&
         G.balls.some(o=>o!==ball&&o.state==='live'&&
           Math.abs(o.x-ball.eject.x)<=0.6&&Math.abs(o.y-ball.eject.y)<=0.6)){
        ball.captureUntil=G.time+0.5; continue; // 僅 sink 矩形佔據延0.5s: BallCountInRect margin=0.3*2 (TSink.cpp:77); kickout/hole 不延
      }
      if(G.time>=ball.captureUntil && ball.eject){
        ball.x=ball.eject.x; ball.y=ball.eject.y;
        if(ball._origZ!==undefined){ ball.z=ball._origZ; ball._origZ=undefined; }
        ball.vx=ball.eject.vx; ball.vy=ball.eject.vy;
        ball.state='live'; ball.eject=null; ball.captureKind=null; ball.mask=1; ball.collisionDisabled=true; ball.noCaptureUntil=G.time+0.05; // TSink/TKickout AddBall CollisionDisabledFlag + 免疫 0.05s
        if(ball.kickoutName){ // P7 吐出後停用 0.05s
          G.kickoutDisabledUntil=G.kickoutDisabledUntil||{};
          G.kickoutDisabledUntil[ball.kickoutName]=G.time+0.05;
          if(G.kickoutBusy&&G.kickoutBusy[ball.kickoutName]===ball) delete G.kickoutBusy[ball.kickoutName];
          ball.kickoutName=null; }
        if(ball.ejectSound){ playSound(ball.ejectSound); ball.ejectSound=0; }
        if(ball.fromRampHole) P().reflex54Until=G.time+5;
        ball.fromRampHole=false; ball.fromHyperspace=false;
      }
      continue;
    }
    if(ball.state!=='live') continue;
    const prevMask=ball.mask||1;
    ball._sensorHit=new Set();
    world.captureActive=sn=>{ // TKickout/THole ActiveFlag 語意
      if(G.time<=(ball.noCaptureUntil||0)) return false;
      if(sn.name==='a_kout1'&&!(G.gravityOn||p.gravityOn)) return false;
      if(sn.kind==='hole'&&G.balls.some(o=>o!==ball&&o.state==='captured'&&o.fromRampHole!==undefined&&o.x===sn.x&&o.y===sn.y)) return false; // 佔據: DefaultCollision 反彈路徑見事件處理
      if(G.kickoutBusy&&G.kickoutBusy[sn.name]&&G.kickoutBusy[sn.name]!==ball) return false;
      if(G.kickoutDisabledUntil&&G.time<(G.kickoutDisabledUntil[sn.name]||0)) return false;
      return true; };
    stepBall(ball,world,flippers,events,dt,G.balls); // 物理必需: 球-球 TOI 需其他球
    const path=ball.path&&ball.path.length>1?ball.path:[[ball.px,ball.py],[ball.x,ball.y]];
    // portal/facet 邊已在 stepBall 以有向邊 TOI 處理 (TRamp.cpp:79-176),
    // 不再 post-step segCross 切換 mask。
    // 1303 trigger Line1 已在 stepBall 實體邊處理 (ramptrigger 事件)
    // oneway 觸發：s_onewy1 gate1、s_onewy4 技能計分、s_onewy10 取消
    if(!world._onewaySegs) world._onewaySegs=world.segs.filter(sg=>sg.kind==='oneway'&&
      (sg.name==='s_onewy1'||sg.name==='s_onewy4'||sg.name==='s_onewy9'||sg.name==='s_onewy10')); // Step119 預篩
    for(const sg of world._onewaySegs){
      if(!(sg.mask&prevMask)) continue;
      // TOneway 觸發邊 Line(pt1->pt2) Offset(-0.8*BALL_R): 以 poly 方向計
      // 觸發線沿 passDir 偏移 +0.24 (TOneway.cpp:18-36)；牆邊 offset 已在 stepBall。
      const oa=[sg.a[0]+sg.passDir[0]*0.24,sg.a[1]+sg.passDir[1]*0.24];
      const ob=[sg.b[0]+sg.passDir[0]*0.24,sg.b[1]+sg.passDir[1]*0.24];
      for(let i=0;i<path.length-1;i++){
        if(segCross(path[i],path[i+1],oa,ob)){
          const dirx=path[i+1][0]-path[i][0], diry=path[i+1][1]-path[i][1];
          if(dirx*sg.passDir[0]+diry*sg.passDir[1]<=0) break; // 阻擋側音效走碰撞事件，不在此播
          if(sg.name==='s_onewy1'){
            // R2: gate1 先擋 tilt，非 tilt 一律 redeployUntil=time+10；
            // 燃料/reflex/技能重置才依 lite67 (skillGate) (control.cpp:2198-2213,2748-2762)
            if(!G.tilt){ G.redeployArmed=true;
              // lite200: TurnOnTimed5 + ShootAgain 閃爍5 (control.cpp:2202,2276-2287)。
              // 閃爍期 (最後5s) 重觸發只給 +5s (MessageField=1 時 timer 到期直接熄)，
              // 常亮期/已過期/Infinity 重觸發給完整 5+5=10s。
              const inFlash=isFinite(G.redeployUntil)&&G.time<G.redeployUntil&&G.time>=G.redeployUntil-5;
              G.redeployUntil=G.time+(inFlash?5:10); }
            if(!G.tilt&&G.skillArmed){
              G.skillGate=true; playSound(27); // skill gate 每次播27
              { const _was0=p.fuelIdx<=0; p.fuelIdx=11; p.fuelTimer=FUEL_TIMES[11]; if(_was0) updateMissionMsg(); }
              p.reflex54Until=G.time+5; p.reflex25At=G.time; p.reflex25Until=G.time+5;
            }
          }else if(sg.name==='s_onewy4'){
            if(G.tilt){ /* TOneway tilt 通過不 dispatch control: 無 skill/Waiting 副作用 */ }
            else { G.trekOn=false; if(G.awaitingDeploy){ G.awaitingDeploy=false; setMusicTrack(1,false); updateMissionMsg(); } // 離開 Waiting 切 Track1 (control.cpp:4595)
            if(!G.skillArmed){ /* 技能已取消，只離開 Waiting */ }
            else {
            { const lit=['lite67']; const tl={1:'lite68',2:'lite69',3:'lite131',4:'lite132',5:'lite133'};
              for(let k=1;k<=5;k++) if(G.skillCount&(1<<k)) lit.push(tl[k]);
              for(const nm of lit) flashLight(nm,1,false); } // FlashWhenOn 1s 後滅 (control.cpp:1324)
            G.skillArmed=false;
            const cnt=[1,2,3,4,5].filter(k=>G.skillCount&(1<<k)).length;
            if(!G.tilt&&G.skillGate){ // count=1+trip數，0trip得15000 (control.cpp:1306)
              const pts=addScore(SKILL_SCORES[cnt]);
              setInfo(`技能發射\n${pts.toLocaleString()}`,2); playSound(20);
            } } }
          }else if(sg.name==='s_onewy10'){
            if(!G.tilt){ G.skillArmed=false; G.skillCount=0;
            if(G.awaitingDeploy){ G.awaitingDeploy=false; updateMissionMsg(); } }
          }
          break;
        }
      }
    }
    for(const sn of world.sensors){
      if(!(sn.mask&(ball.mask||1))) continue;
      if(sn.kind==='rollover'){
        // TRollover.cpp:38-61: per-sensor 單一 RolloverFlag，只由邊橫越驅動。
        // 600 邊 (poly 順序, ActiveFlag) 為進入邊、603 反序 (RolloverFlag) 為離開邊；
        // flag=0 時進入橫越 (dir·PerpC<0) 計分並 toggle=1，
        // flag=1 時離開橫越 (dir·PerpC>0) toggle=0 並停用 0.1s 後重新武裝。
        // 區內停留/傳送入區不觸發；多球共享同一 flag。
        G.rollState=G.rollState||{};
        const st=G.rollState[sn.name]||(G.rollState[sn.name]={flag:0,rearmAt:0});
        if(!G.tilt&&G.time>=st.rearmAt){
          for(let i=0;i<path.length-1;i++){
            const dirx=path[i+1][0]-path[i][0], diry=path[i+1][1]-path[i][1];
            if(dirx===0&&diry===0) continue;
            for(let j=0;j<sn.poly.length-1;j++){
              const ea=sn.poly[j], eb=sn.poly[j+1];
              if(!segCross(path[i],path[i+1],ea,eb)) continue;
              const edx=eb[0]-ea[0], edy=eb[1]-ea[1], eL=len(edx,edy)||1;
              const dot=dirx*(edy/eL)+diry*(-edx/eL); // dir·PerpC(600邊)
              if(dot<0&&st.flag===0){ st.flag=1; st.inside=st.inside||new Set(); st.inside.add(ball);
                handleSensor(sn,ball,dt); }
              else if(dot>0&&st.flag===1){ st.flag=0; st.rearmAt=G.time+0.1;
                if(st.inside) st.inside.delete(ball); st.exitAt=G.time;
                // a_roll9 出區延遲熄: Timer 已在跑不重設, 再入不取消, 舊 timer 到期即熄
                // (TLightRollover.cpp:38-61 delay_expired SpriteSet(-1))
                if(sn.name==='a_roll9'&&!(st.spriteOffAt>G.time)) st.spriteOffAt=G.time+0.15; }
              if(ball.state!=='live') break;
            }
            if(ball.state!=='live'||G.time<st.rearmAt) break;
          }
        }
      }else if(sn.kind==='trip'||sn.kind==='flag'||sn.kind==='sink'||sn.kind==='kickback'){
        // trip/sink/kickback 感應線為 install_wall offset 後的 a2-b2 (PerpC*0.3)，
        // 只迎面橫越 (dir·PerpC<0)；flag 兩條有向邊無 offset，雙向皆觸發。
        const sa=sn.a2||sn.a, sb=sn.b2||sn.b;
        if(ball._sensorHit&&ball._sensorHit.has(sn.name)) continue; // already_hit: 同邊每步一次
        for(let i=0;i<path.length-1;i++){
          const dirx=path[i+1][0]-path[i][0], diry=path[i+1][1]-path[i][1];
          if(segCross(path[i],path[i+1],sa,sb)){
            ball._crossDir=[dirx,diry];
            if(sn.perp&&dirx*sn.perp[0]+diry*sn.perp[1]>=0) break; // 背面橫越不觸發
            if(sn.kind==='sink'&&G.time<=(ball.noCaptureUntil||0)) break;
            (ball._sensorHit=ball._sensorHit||new Set()).add(sn.name);
            handleSensor(sn,ball,dt); break; }
        }
      }
      if(ball.state!=='live') break;
    }
  }
  advanceFlippers(dt);
  for(const ev of events){
    if(ev.type==='ramptrigger'){
      if(ev.name==='ramp') rampControl();
      else if(!G.tilt) objSound(byName[ev.name],'304'); // s_ramp9 SoftHit only, 無 handler
      continue;
    }
    if(ev.type==='capture'){
      const b=ev.ball, sn=ev.sensor;
      if(b.state==='live'){
        if(sn.kind==='hole'){
          if(G.balls.some(o=>o!==b&&o.state==='captured'&&o.x===sn.x&&o.y===sn.y)){
            // THole 佔據 DefaultCollision 反彈 (THole.cpp:96-99)
            const dx=b.x-sn.x, dy=b.y-sn.y, d=len(dx,dy)||1;
            applyCollision(b,dx/d,dy/d,0.6,0.95,Infinity,0,G.tilt,false);
          }else{
            b.state='captured'; b.captureKind='hole'; b.captureUntil=G.time+(G.ftMode?0:0.5); b.fromRampHole=!G.tilt;
            b.x=sn.x; b.y=sn.y; b.vx=0; b.vy=0; b._holeZVel=0; delete b._origZ; // THole 捕捉不改 z, 0.5s後漸落0.3258釋放不還原
            b.eject={x:sn.x,y:sn.y,vx:0,vy:0};
          }
        }else handleSensor(sn,b,dt);
      }
      continue;
    }
    if(ev.type==='kickbackContact'){
      const b=ev.ball;
      if(b.state==='live'&&!(b._sensorHit&&b._sensorHit.has(ev.name))){
        (b._sensorHit=b._sensorHit||new Set()).add(ev.name); // already_hit 同步一次
        b._crossDir=[ev.dirx,ev.diry];
        const sn=world.sensors.find(x=>x.name===ev.name);
        if(sn) handleSensor(sn,b,dt);
      }
      continue;
    }
    let best=G.balls[0],bd=1e9;
    for(const b of G.balls){ const d=len(b.x-(ev.x||0),b.y-(ev.y||0)); if(d<bd){bd=d;best=b;} }
    if(best) handleHit(ev,best);
  }
  if(G.tilt&&G.tiltAt!=null&&G.time-G.tiltAt>30){ for(const b of G.balls) if(b.state==='live') b.y=15; }
  if(G.state==='ready'){ // ready 中活球 (hidden b) 排水結算, 不進 onDrain
    const _before=G.balls.length;
    G.balls=G.balls.filter(b=>!(b.state==='live'&&b.y>14.14));
    if(G.balls.length<_before) G.multiball=G.balls.filter(b=>!b.locked).length>1;
  }
  if(G.state==='playing'){
    // 弱發射落回撞針：重新待發（不耗球）
    const b0=G.balls.find(b=>b.state==='live');
    if(!G.tilt&&G.balls.filter(b=>!b.locked).length===1&&b0&&b0.x<-6.4&&b0.y>11.2&&len(b0.vx,b0.vy)<4){
      b0.state='plunger'; b0.x=-7.021; b0.y=11.675; b0.vx=0; b0.vy=0; b0.mask=1;
      G.state='ready'; G.plungerCharge=0; // 弱發射不重置 skill/redeploy（TPlunger）
    }
    const before=G.balls.length;
    G.balls=G.balls.filter(b=>!(b.state==='live'&&b.y>14.14));
    const drained=before-G.balls.length;
    if(drained>0){
      const active=G.balls.filter(b=>!b.locked);
      if(G.infiniteBalls){ // R9 每顆 sink3 立即補、不清除
        for(let k=0;k<drained;k++) onDrain();
      }else if(active.length>0){
        // FT 多球 per-ball drain (TDrain.cpp:31-41 只在 count<=0 設 timer;
        // control.cpp:2748-2776 ControlCollision 每顆跑): 不立即補球。
        // redeploy 只刷新 armed; replay 只清 replayBall 設 redeploy armed,
        // 不 spawn/不切軌/不熄 lite38-40; 最後一顆才走 onDrain feed。
        for(let k=0;k<drained;k++){
          if(G.tilt){ // TiltLock: lite200/199 熄 + Track1 (:2742-2746)
            G.redeployArmed=false; G.redeployUntil=0; P().replayBall=false;
            setMusicTrack(1,false);
            if(active.length===1){ G.multiball=false; G._mbLiteCount=0; }
            else if(active.length===2) G._mbLiteCount=2;
          }else if(G.redeployArmed&&(G.redeployUntil===Infinity||G.time<G.redeployUntil)){
            playSound(38); playSound(58); setInfo('重新部署',-1);
            G.redeployArmed=true; G.redeployUntil=Infinity; // ResetAndTurnOn 刷新
          }else if(P().replayBall){
            P().replayBall=false; G.redeployArmed=true; G.redeployUntil=Infinity;
            playSound(38); playSound(58); setInfo('重玩球',2); // 不切軌
          }else if(active.length===1){ // lite38/39 熄 + Track1 (:2766-2771)
            G.multiball=false; G._mbLiteCount=0; setMusicTrack(1,false);
          }else if(active.length===2){ G._mbLiteCount=2; } // lite40 熄 (:2772-2775)
        }
        if(active.length>1) G.multiball=true;
      }
      else onDrain();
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
      if(live.posStuckCount>0&&live.lastPosRescue&&
         (len(live.x-live.lastPosRescue.x,live.y-live.lastPosRescue.y)>2.5||
          G.time-live.lastPosRescue.t>15)) live.posStuckCount=0;
    }
    // 救援重 feed: 多球時 live 自動射出且不切全域 ready (UnstuckBall
    // Disable+MultiballCount--+PlungerRelaunchBall, control.cpp:1113-1131)；
    // 唯一球才切 ready 待玩家發射。
    const rescueRefeed=live=>{
      playSound(21); // PlungerRelaunchBall feed 音
      const others=G.balls.some(b=>b!==live&&!b.locked&&b.state!=='plunger');
      live.x=-7.021; live.y=11.675; live.mask=1; live.lastFacet=null;
      if(others||G.multiball){
        live.state='live'; live.vx=0;
        live.vy=-(G.ftMode?50:100)*(1+Math.random()*0.1);
      }else{
        live.state='plunger'; live.vx=0; live.vy=0; G.state='ready'; G.plungerCharge=0;
      }
    };
    for(const live of G.balls){
      if(live.state!=='live'||len(live.vx,live.vy)>=0.8||(live.x<-6.4&&live.y>10)){ live.stuckT=0; continue; }
      if(onFlipper(live)){ live.stuckT=0; continue; }
      live.stuckT=(live.stuckT||0)+dt;
      if(live.stuckT>0.5){
        live.stuckCount=(live.stuckCount||0)+1;
        live.lastRescue={x:live.x,y:live.y,t:G.time};
        if(live.stuckCount>20){ live.stuckCount=0; rescueRefeed(live); }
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
        // 位置救援與 speed rescue 分開計數 (posStuckCount)
        live.posStuckCount=(live.posStuckCount||0)+1;
        live.lastPosRescue={x:live.x,y:live.y,t:G.time};
        if(live.posStuckCount>6){ live.posStuckCount=0; rescueRefeed(live); }
        else { // 衝量朝上 (UnstuckBall throwDir=(0,-1))，不無條件重置 mask
          const ang=(Math.random()*2-1)*Math.PI/2;
          live.vx=Math.sin(ang)*7; live.vy=-Math.cos(ang)*7;
        }
      }
    }
  }
}

/* ---------- 繪製 ---------- */
/* z-map 方案A (Step111): DAT 300 張 Bitmap16bit (497/498 零表頭除外) 翻列後
   delta(prev=0xFFFF,zigzag)+plane-split+deflate 內嵌 assets_data.js。
   非同步解壓, 就緒前球不遮擋直接畫; 解壓失敗 fallback 無 z 遮擋。 */
let _zStream=null; const drawnSprites=[];
const _zIndex=(typeof window!=='undefined'&&window.PINBALL_ZMAP_INDEX)||{};
const _zReady=(async()=>{ try{
  const b64=window.PINBALL_ZMAPS; if(!b64||typeof DecompressionStream==='undefined') return false;
  const bin=atob(b64), bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
  const ds=new DecompressionStream('deflate-raw');
  const raw=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer());
  const n=raw.length>>1, stream=new Uint16Array(n);
  for(let i=0;i<n;i++){ const zz=raw[i]|(raw[n+i]<<8); stream[i]=zz; }
  // delta 解碼需依各 map 列寬逐列還原 (prev 每列重置 0xFFFF)
  for(const g of Object.keys(_zIndex)){ const [w,h,off]=_zIndex[g];
    for(let y=0;y<h;y++){ let prev=0xFFFF;
      for(let x=0;x<w;x++){ const i=off+y*w+x, zz=stream[i];
        const d=(zz>>1)^-(zz&1); const v=(prev+d)&0xFFFF; stream[i]=v; prev=v; } } }
  _zStream=stream; return true;
}catch(e){ _zStream=null; return false; } })();
function drawSprite(bmp){ // 只記錄本幀 sprite 清單, 實際繪製由 _paintScene 決定路徑
  if(bmp) drawnSprites.push(bmp);
}
/* z-map 方案B (Step112): 全場景逐像素 z 合成 (zdrv::paint, zdrv.cpp:46-80)。
   scene 以 table 圖像素 + table z (g107) 預填, 本幀 sprite 依繪製順序逐像素
   dstZ>=srcZ 才覆寫 (後畫贏平手), 球以 paint_flat 規則 sceneZ>ballDepth 才畫
   (zdrv.cpp:82-105), 最後 putImageData 到離屏/主畫布。
   sprite 像素 lazy 快取: 只讀 drawnSprites 出現過的 g (含球圖), 快取不透明
   像素的相對偏移/z/RGBA32。file:// 外部 PNG 會污染 canvas 使 getImageData
   丟例外 -> 停用方案B, fallback 方案A painter 順序 + 球近鄰 z 遮擋
   (單檔 data URI / http 同源則方案B 生效)。 */
const _SCENE_W=365,_SCENE_H=470;
const _spritePixCache=new Map(); // g -> {w,h,rel:Int32Array,z:Uint16Array|null,rgba:Uint32Array}
let _sceneBDisabled=false,_tablePix=null,_sceneImg=null,_scene32=null;
let _sceneCv=null,_sceneCvCtx=null,_panelCv=null,_panelCvCtx=null; // Step113 離屏呈現/面板快取
let _ballCv=null,_ballCvCtx=null,_ballImg=null,_ballImgW=0,_ballImgH=0; // Step119 base 場景快取
const _sceneZ=new Uint16Array(_SCENE_W*_SCENE_H);
let _pixCv=null;
function _readImagePixels(im){ // 丟例外 = canvas 被污染 (file:// 外部圖)
  if(!_pixCv){ _pixCv=document.createElement('canvas'); }
  _pixCv.width=im.naturalWidth; _pixCv.height=im.naturalHeight;
  const c=_pixCv.getContext('2d',{willReadFrequently:true});
  c.clearRect(0,0,_pixCv.width,_pixCv.height);
  c.drawImage(im,0,0);
  return c.getImageData(0,0,_pixCv.width,_pixCv.height);
}
function _spritePixels(g){ // lazy: 未載入回 null 下幀再試; 污染回 null 並停用方案B
  let e=_spritePixCache.get(g);
  if(e) return e;
  const im=spriteImgs[g];
  if(!im||!im.complete||!im.naturalWidth) return null;
  let img;
  try{ img=_readImagePixels(im); }
  catch(err){ _sceneBDisabled=true; return null; }
  const w=img.width,h=img.height,data=img.data;
  const src32=new Uint32Array(data.buffer,data.byteOffset,w*h);
  const zi=_zIndex[g];
  const rel=[],zs=[],rgba=[];
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const i=y*w+x;
    if(!data[i*4+3]) continue; // alpha 二值 (全 sprite 無半透明像素)
    rel.push(y*_SCENE_W+x); rgba.push(src32[i]);
    if(zi) zs.push(_zStream?_zStream[zi[2]+y*zi[0]+x]:0xFFFF);
  }
  e={w,h,rel:Int32Array.from(rel),rgba:Uint32Array.from(rgba),
     z:zi?Uint16Array.from(zs):null};
  // z 串流未就緒時不快取 (z 全 FFFF 會誤判), 就緒後重建
  if(zi&&!_zStream) return e;
  _spritePixCache.set(g,e);
  return e;
}
function _sceneBReady(){
  if(_sceneBDisabled||!_zStream) return false;
  if(!_tablePix){
    const im=images.table;
    if(!im||!im.complete||!im.naturalWidth) return false;
    try{ const img=_readImagePixels(im);
      if(img.width!==_SCENE_W||img.height!==_SCENE_H){ _sceneBDisabled=true; return false; }
      _tablePix=img.data;
    }catch(err){ _sceneBDisabled=true; return false; }
  }
  if(!_sceneImg){
    try{ _sceneImg=(typeof ImageData!=='undefined')
      ? new ImageData(_SCENE_W,_SCENE_H) : ctx.createImageData(_SCENE_W,_SCENE_H); }
    catch(err){ _sceneBDisabled=true; return false; }
    _scene32=new Uint32Array(_sceneImg.data.buffer,_sceneImg.data.byteOffset,_SCENE_W*_SCENE_H);
  }
  return true;
}
function _compositeSceneB(balls){ const _pt=performance.now(); const _r=_compositeSceneBInner(balls); _perf.comp+=performance.now()-_pt; _perf.compFrames++; return _r; }
function _compositeSceneBInner(balls){ // 成功回 true; 任一 sprite 像素讀取污染回 false 走 fallback
  const tIdx=_zIndex[107]; if(!tIdx) return false;
  _sceneImg.data.set(_tablePix); // table 預填 scene
  _sceneZ.set(_zStream.subarray(tIdx[2],tIdx[2]+_SCENE_W*_SCENE_H)); // table 預填 sceneZ
  for(const sp of drawnSprites){
    const pix=_spritePixels(sp.g);
    if(!pix||!pix.z) { if(_sceneBDisabled) return false; continue; } // 未載入跳過 (同舊 drawImage)
    const ox=sp.x-137, oy=sp.y-2, base=oy*_SCENE_W+ox;
    const {rel,z,rgba}=pix;
    if(ox>=0&&oy>=0&&ox+pix.w<=_SCENE_W&&oy+pix.h<=_SCENE_H){
      for(let i=0;i<rel.length;i++){ const d=base+rel[i];
        if(_sceneZ[d]>=z[i]){ _sceneZ[d]=z[i]; _scene32[d]=rgba[i]; } }
    }else{
      for(let i=0;i<rel.length;i++){
        const dx=rel[i]%_SCENE_W, dy=(rel[i]/_SCENE_W)|0;
        const X=ox+dx, Y=oy+dy;
        if(X<0||X>=_SCENE_W||Y<0||Y>=_SCENE_H) continue;
        const d=Y*_SCENE_W+X;
        if(_sceneZ[d]>=z[i]){ _sceneZ[d]=z[i]; _scene32[d]=rgba[i]; } }
    }
  }
  for(const b of (balls||[])){ // paint_flat: sceneZ>ballDepth 才畫, 不更新 sceneZ (Step119 base 合成傳 null)
    if(!b.pix) continue;
    const {rel,rgba}=b.pix;
    for(let i=0;i<rel.length;i++){
      const dx=rel[i]%_SCENE_W, dy=(rel[i]/_SCENE_W)|0;
      const X=b.bx+dx, Y=b.by+dy;
      if(X<0||X>=_SCENE_W||Y<0||Y>=_SCENE_H) continue;
      const d=Y*_SCENE_W+X;
      if(_sceneZ[d]>b.ballDepth) _scene32[d]=rgba[i];
    }
  }
  return true;
}
function _ensureSceneCv(){
  if(!_sceneCv){ _sceneCv=document.createElement('canvas');
    _sceneCv.width=_SCENE_W; _sceneCv.height=_SCENE_H;
    _sceneCvCtx=_sceneCv.getContext('2d'); _sceneCvCtx.imageSmoothingEnabled=false; } }
function _dirtyRect(){ // Step119 與上一幀 sprite 清單 diff, 回髒區或 null=全幅
  if(!_prevSprites) return null;
  if(_prevSprites.length===drawnSprites.length){ // 快路徑: 順序穩定逐項比, 免 Map 配置
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,changed=0;
    const add=(g,x,y)=>{ const im=spriteImgs[g];
      if(!im||!im.complete||!im.naturalWidth) return false;
      const ox=x-137,oy=y-2; changed++;
      if(ox<x0)x0=ox; if(oy<y0)y0=oy;
      if(ox+im.naturalWidth>x1)x1=ox+im.naturalWidth;
      if(oy+im.naturalHeight>y1)y1=oy+im.naturalHeight; return true; };
    for(let i=0;i<drawnSprites.length;i++){ const a=_prevSprites[i],b=drawnSprites[i];
      if(a[0]!==b.g||a[1]!==b.x||a[2]!==b.y){
        if(!add(a[0],a[1],a[2])||!add(b.g,b.x,b.y)) return null; } }
    if(!changed) return null;
    x0=Math.max(0,x0); y0=Math.max(0,y0);
    x1=Math.min(_SCENE_W,x1); y1=Math.min(_SCENE_H,y1);
    if(x1<=x0||y1<=y0) return null;
    if((x1-x0)*(y1-y0)>_SCENE_W*_SCENE_H*0.6) return null;
    return [x0,y0,x1-x0,y1-y0]; }
  const prev=new Map(), cur=new Map();
  for(const [g,x,y] of _prevSprites){ const k=g+'@'+x+','+y; prev.set(k,(prev.get(k)||0)+1); }
  for(const sp of drawnSprites){ const k=sp.g+'@'+sp.x+','+sp.y; cur.set(k,(cur.get(k)||0)+1); }
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,changed=0;
  const add=(g,x,y)=>{ const im=spriteImgs[g];
    if(!im||!im.complete||!im.naturalWidth) return false;
    const ox=x-137,oy=y-2; changed++;
    if(ox<x0)x0=ox; if(oy<y0)y0=oy;
    if(ox+im.naturalWidth>x1)x1=ox+im.naturalWidth;
    if(oy+im.naturalHeight>y1)y1=oy+im.naturalHeight; return true; };
  for(const [k,c] of prev){ const d=c-(cur.get(k)||0);
    if(d>0){ const [g,xy]=k.split('@'); const [x,y]=xy.split(',').map(Number);
      if(!add(+g,x,y)) return null; } }
  for(const [k,c] of cur){ const d=c-(prev.get(k)||0);
    if(d>0){ const [g,xy]=k.split('@'); const [x,y]=xy.split(',').map(Number);
      if(!add(+g,x,y)) return null; } }
  if(!changed) return null;
  x0=Math.max(0,x0); y0=Math.max(0,y0);
  x1=Math.min(_SCENE_W,x1); y1=Math.min(_SCENE_H,y1);
  if(x1<=x0||y1<=y0) return null;
  if((x1-x0)*(y1-y0)>_SCENE_W*_SCENE_H*0.6) return null; // 髒區過大走全幅
  return [x0,y0,x1-x0,y1-y0]; }
function _compositeRegion(r){ // Step119 只重合成髒區 (table 預填+sprite z, 結果同全幅)
  const tIdx=_zIndex[107]; if(!tIdx) return false;
  const [rx,ry,rw,rh]=r;
  for(let y=ry;y<ry+rh;y++){ const off=y*_SCENE_W+rx;
    _sceneImg.data.set(_tablePix.subarray(off*4,(off+rw)*4),off*4);
    _sceneZ.set(_zStream.subarray(tIdx[2]+off,tIdx[2]+off+rw),off); }
  for(const sp of drawnSprites){
    const pix=_spritePixels(sp.g);
    if(!pix||!pix.z){ if(_sceneBDisabled) return false; continue; }
    const ox=sp.x-137, oy=sp.y-2;
    if(ox+pix.w<=rx||ox>=rx+rw||oy+pix.h<=ry||oy>=ry+rh) continue;
    const {rel,z,rgba}=pix;
    for(let i=0;i<rel.length;i++){
      const dx=rel[i]%_SCENE_W, dy=(rel[i]/_SCENE_W)|0;
      const X=ox+dx, Y=oy+dy;
      if(X<rx||X>=rx+rw||Y<ry||Y>=ry+rh) continue;
      const d=Y*_SCENE_W+X;
      if(_sceneZ[d]>=z[i]){ _sceneZ[d]=z[i]; _scene32[d]=rgba[i]; } }
  }
  return true; }
function _uploadBase(rect){ // Step119 base 合成結果上傳離屏 (髒區只上傳髒區)
  _ensureSceneCv();
  const _pt=performance.now();
  if(rect) _sceneCvCtx.putImageData(_sceneImg,0,0,rect[0],rect[1],rect[2],rect[3]);
  else _sceneCvCtx.putImageData(_sceneImg,0,0);
  _perf.present+=performance.now()-_pt; }
function _presentBase(balls,shakeX,shakeY){ // Step119 每幀只 blit base + 球小圖 overlay
  _ensureSceneCv();
  const _pt=performance.now();
  ctx.drawImage(_sceneCv,shakeX,shakeY);
  for(const b of balls){
    if(!b.ready){ ctx.fillStyle='#ddd'; ctx.beginPath();
      ctx.arc(b.sx+shakeX,b.sy+shakeY,6,0,7); ctx.fill(); continue; }
    if(!b.pix){ ctx.drawImage(b.im,b.bx+shakeX,b.by+shakeY); continue; }
    const w=b.pix.w,h=b.pix.h;
    if(!_ballCv){ _ballCv=document.createElement('canvas');
      _ballCvCtx=_ballCv.getContext('2d'); }
    if(_ballImgW!==w||_ballImgH!==h){ _ballCv.width=w; _ballCv.height=h;
      _ballImg=_ballCvCtx.createImageData(w,h); _ballImgW=w; _ballImgH=h; }
    const dst32=new Uint32Array(_ballImg.data.buffer,_ballImg.data.byteOffset,w*h);
    dst32.fill(0);
    const {rel,rgba}=b.pix;
    for(let i=0;i<rel.length;i++){
      const dx=rel[i]%_SCENE_W, dy=(rel[i]/_SCENE_W)|0;
      const X=b.bx+dx, Y=b.by+dy;
      if(X<0||X>=_SCENE_W||Y<0||Y>=_SCENE_H) continue;
      if(_sceneZ[Y*_SCENE_W+X]>b.ballDepth) dst32[dy*w+dx]=rgba[i]; }
    _ballCvCtx.putImageData(_ballImg,0,0);
    ctx.drawImage(_ballCv,b.bx+shakeX,b.by+shakeY);
  }
  _perf.present+=performance.now()-_pt; }
const LIGHT_DELAY={};
for(const o of DATA.objects) if(o.name&&o.name.startsWith('lite')){
  const a=Object.fromEntries(o.attrs); LIGHT_DELAY[o.name]=[a[900]||0.1,a[901]||0.1]; }
function blinkPhase(name,elapsed,wasOn){ const d=LIGHT_DELAY[name]||[0.1,0.1];
  const ph=((elapsed%(d[0]+d[1]))+(d[0]+d[1]))%(d[0]+d[1]);
  return wasOn? ph>=d[0] : ph<d[1]; } // TLight flasher 先翻轉: 底層亮先滅900, 底層滅先亮901 (TLight.cpp:319-338)
function blinkOn(name,t){ return blinkPhase(name,t,false); }
const _showLights=[...DATA.lights,{name:'lite192'}]; // 燈光秀清單預建, 不逐幀配置
  const _GOAL_LIGHTS={2:[[308,311]],3:[[317]],4:[[307]],5:[[303,309,315]],
    6:[[306],[304]],7:[[316],[314]],8:[[313],[]],9:[[306,308,310,313,319]],
    10:[[307],[308,311]],11:[[303],[304]],12:[[308]],13:[[301,302,307,316,320,321]],
    14:[[301,320]],15:[[305,312],[310]],16:[[],[],[]],17:[[300,322],[55,26,304,317]],
    18:[[303,309,315],[306,308,310,313,319],[301,302,307,316,320,321],[318],[317],[305,312],[],[304]]};
const _GROUP_LIGHT_ENTRIES=[[10,'top_circle_tgt_lights'],[13,'ramp_tgt_lights'],[16,'lchute_tgt_lights'],[19,'bpr_solotgt_lights']];
function computeLights(){
  if(G.tilt) return new Set(blinkPhase('lite77',t0(),false)?['lite77']:[]); function t0(){return G.time-(G.tiltAt||0);} // tilt 時刻先亮0.8 // TILT 全燈熄滅
  const lit=new Set(), p=P(), t=G.time;
  if(G.lightOverride&&t<G.lightOverride.until){ if(G.lightOverride.on){ for(const l of DATA.lights) lit.add(l.name); lit.add('lite192'); } return lit; }
  if(t<(G.lightShowUntil||0)||G.state==='gameover'){
    // 燈光秀 (TLightGroup.cpp:145-174): 每0.2s約30%燈 TurnOnTimed(0.1-0.7s) 重疊熄滅, 其餘保留;
    // GameOver 每1.4s 每燈30%機率 toggle
    const go=G.state==='gameover', step=go?1.4:0.2, seed=Math.floor(t/step);
    if(!G._showState||G._showState.go!==go) G._showState={go,seed:-1,until:{},on:{}};
    const st=G._showState;
    if(st.seed!==seed){ // 只在跨步時擲一次, computeLights 多次呼叫不重擲
      for(let sd=Math.max(st.seed+1,seed-2);sd<=seed;sd++){
        let h=(sd*2654435761)>>>0;
        for(const l of _showLights){ h=(h*1103515245+12345)>>>0;
          if(go) st.on[l.name]=h%100>70; // ML3 每步直接設 29% 亮而非 toggle (TLightGroup.cpp:145-160)
          else if(h%100>70){ h=(h*1103515245+12345)>>>0; st.until[l.name]=sd*step+0.1+(h%1000)/1000*0.6; } }
      }
      st.seed=seed;
    }
    if(go){ for(const n in st.on) if(st.on[n]) lit.add(n); return lit; }
    for(const n in st.until) if(t<st.until[n]) lit.add(n);
    return lit; // 燈光秀分支不疊加常亮燈
  }
  if(G.state==='between'){ // drain 後多數燈熄, feed 前不提早亮; lite200 不熄
    if(G.pendingNext==='redeploy'||G.pendingNext==='extra') lit.add('lite200');
    if(p.bonusHeld) lit.add('lite58');
    for(const [n,v] of Object.entries(G.flashLights)){ const [st2,until,wasOn]=Array.isArray(v)?v:[0,v,false];
      if(t>=until) delete G.flashLights[n]; else if(t<st2?wasOn:blinkPhase(n,t-st2,wasOn)) lit.add(n); else lit.delete(n); }
    return lit;
  }
  const grp=n=>DATA.lightGroups[n]||[];
  // 燃料條 0-11 -> 6格
  if(p._fuelSeen!==p.fuelIdx){ p._fuelSeen=p.fuelIdx; p._fuelAt=t; if(p.fuelIdx>0)p.fuelExpired=false; }
  grp('fuel_bargraph').forEach((n,i)=>{
    if(G.literollOffUntil&&t<(G.literollOffUntil[n]||0)) return; // TurnOffTimed 0.05
    if(!G.skillGate){ lit.add(n); return; } // ML4 gate1 前維持全亮
    if(p.fuelExpired) return; // 到期全組熄, 改 lite318 閃
    const top=Math.floor(p.fuelIdx/2);
    if(p.fuelIdx>0&&(i<top||(i===top&&(p.fuelIdx%2===1||blinkPhase(n,t-(p._fuelAt||0),true))))) lit.add(n); // 偶數頂格先滅錨定事件
    if(p.fuelIdx===0&&i===0&&blinkPhase(n,t-(p._fuelAt||0),true)) lit.add(n); // index0 先滅錨定
  });
  // 技能發射燈（control.cpp:2203-2275,2606-2608）：
  // 待發 AnimationBackward 0.25s 單燈輪轉；過 gate1 後 lite67 常亮，
  // trip1-5 各點亮對應 lite68/69/131/132/133（非依序累亮）
  if(G.skillArmed){
    const names=grp('skill_shot_lights');
    if(!G.skillGate){
      if(!G._skillAnim){ G._skillAnim=true; G._skillAt=t; }
      const idx=(1+Math.floor((t-(G._skillAt||0))/0.25))%names.length; // AnimationBackward 錨定 feed
      if(names[idx]) lit.add(names[idx]);
    }else{
      lit.add('lite67');
      const tripLamp={1:'lite68',2:'lite69',3:'lite131',4:'lite132',5:'lite133'};
      for(let k=1;k<=5;k++) if(G.skillCount&(1<<k)) lit.add(tripLamp[k]);
    }
  }
  if(!G.skillArmed||G.skillGate) G._skillAnim=false;
  // 蟲洞：目標色箭頭+洞燈
  if(p.wormholeColor&&!p.wormholeLightsOff){ // 中止/完成後箭頭熄但色保留, Advance 才重亮
    for(const a of grp('bsink_arrow_lights')) lit.add(a);
    for(const w of grp('worm_hole_lights')) lit.add(w);
  }
  if(p.wormholeOpen) lit.add('lite110');
  // 超空間等級 0-4 -> 亮 level 顆
  grp('hyperspace_lights').forEach((n,i)=>{ if(i<p.hyperLevel) lit.add(n); });
  // 目標組燈（正確映射）
  grp('bumper_target_lights').forEach((n,i)=>{ if(i<p.medalStage) lit.add(n); }); // medal 等級燈
  for(const [start,lg] of _GROUP_LIGHT_ENTRIES){ // Step119 預建 entries
    const names=grp(lg);
    const flashing=p.soloClearAt[start]&&t<p.soloClearAt[start];
    for(let i=0;i<3;i++) if(p.litTargets.has(+start+i)&&names[i]&&(!flashing||blinkPhase(names[i],t-(p.soloClearAt[start]-2),true))) lit.add(names[i]); // 組滿 ThenStayOff 2 先滅
  }
  if(p.flagUp) lit.add('lite61');
  if((p.flagUp&&!p.flagScoreOff)||p.flagLights){ lit.add('lite19'); lit.add('lite20'); }
  if(p.jackpotLit) lit.add('lite60'); // R1 燈看 Lit
  if(p.bonusLit) lit.add('lite59');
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
  if(p.progress>=13){ if(!p._midAnim){p._midAnim=true;p._midAt=t;}
    const mid=grp('middle_circle'), sh=Math.floor((t-(p._midAt||0))/0.08)%9;
    for(let i=0;i<=p.rank;i++) if(mid[(i-sh+9)%9]) lit.add(mid[(i-sh+9)%9]); } // AnimationForward 0.08 圖案旋轉 (control.cpp:1198)
  else { p._midAnim=false; grp('middle_circle').forEach((n,i)=>{ if(i<=p.rank) lit.add(n); }); }
  if(p.activeState){ if(p._outerKey!==p.activeState){p._outerKey=p.activeState;p._outerAt=t;}
    const outer=grp('outer_circle'), sh=Math.floor((t-(p._outerAt||0))/0.08)%18;
    for(let i=0;i<p.progress;i++) if(outer[(i+sh)%18]) lit.add(outer[(i+sh)%18]); } // 接受使命 AnimationBackward 0.08 (control.cpp:4179)
  else { p._outerKey=0; grp('outer_circle').forEach((n,i)=>{ if(i<p.progress) lit.add(n); }); }
  // trek 燈（control.cpp:2609-2614）：feed 時 OffsetAnimationForward+
  // AnimationBackward 0.2s 追逐，遊戲中熄滅（非全程跑馬）
  if(G.trekOn){ // ML4 狀態旗標（feed 啟動，oneway4/頂部航道無選定/燃料耗盡/使命結束/drain 停止）
    const li=Math.floor((t-(G.trekAt||0))/0.2)%5;
    const ln=grp('l_trek_lights')[li], rn=grp('r_trek_lights')[li];
    if(ln)lit.add(ln); if(rn)lit.add(rn);
  }
  // goal 燈依 (state,stage) 查表, FlasherStartTimed 0 無限閃 0.1/0.1 (control.cpp 各 controller)
  const GOAL_LIGHTS=_GOAL_LIGHTS; // Step119 預建不逐幀配置
  if(p.activeState){ const stages=GOAL_LIGHTS[p.activeState]||[[]];
    const arr=stages[Math.min(p.missionStage,stages.length-1)]||[];
    const _gk=p.activeState+'/'+p.missionStage;
    if(p._goalKey!==_gk){ p._goalKey=_gk; p._goalAt=t; } // FlasherStartTimed 於階段進入時錨定相位
    for(const n of arr) if(blinkPhase('lite'+n,t-(p._goalAt||0),false)) lit.add('lite'+n);
    if(p.activeState===8&&p.missionStage>=1) for(const a of grp('bsink_arrow_lights'))
      if(blinkPhase(a,t-(p._goalAt||0),false)) lit.add(a); // 箭頭無限閃錨定階段進入
    if(p.activeState===16){ const pair=[['lite3','lite7'],['lite4','lite5'],['lite2','lite6']][Math.min(p.missionStage,2)];
      lit.add(pair[1]); // 洞燈常亮
      if(blinkPhase(pair[0],t-(p._goalAt||0),true)) lit.add(pair[0]); } } // 箭頭先滅閃
  if(p.activeState) delete p._selKey; else delete p._goalKey;
  if(!p.activeState){ const nm=(p.fuelIdx===0)?'lite318':(p.selectedState?'lite317':'lite319');
    if(p._selKey!==nm){ p._selKey=nm; p._selAt=t; }
    if(blinkPhase(nm,t-(p._selAt||0),false)) lit.add(nm); } // 選定指示三選一無限閃, 相位錨定切換時刻 (control.cpp:4339-4363)
  if(p.lite16) lit.add('lite16');
  if(p.reflex54Until>t&&blinkPhase('lite54',t-(p.reflex54Until-5),false)) lit.add('lite54');
  if(p.reflex25Until>t&&blinkPhase('lite25',t-(p.reflex25At||p.reflex25Until-5),false)) lit.add('lite25');
  if(p.grandArmed) lit.add('lite130');
  // lane / kickback / 特殊燈
  if(p.extraLights&&(p.extraLightTimer>5||blinkPhase('lite17',5-p.extraLightTimer,false))) lit.add('lite17'); // 低項 最後5秒先亮
  if(p.extraLights&&(p.extraLightTimer>5||blinkPhase('lite18',5-p.extraLightTimer,false))) lit.add('lite18');
  if(p.bonusLane.L) lit.add('lite27');
  if(p.bonusLane.R) lit.add('lite28');
  const kickFlashing=(inf,at)=>inf||(at&&t-at<5);
  if((p.kickback.L||G.easyMode)&&(!kickFlashing(p.kickInfiniteL,p.kickFlashL)||blinkPhase('lite30',t-p.kickFlashL,true))) lit.add('lite30');
  if((p.kickback.R||G.easyMode)&&(!kickFlashing(p.kickInfiniteR,p.kickFlashR)||blinkPhase('lite29',t-p.kickFlashR,true))) lit.add('lite29');
  if(G.gravityOn||p.gravityOn){ if(!p._gravAt)p._gravAt=t; if(blinkPhase('lite62',t-p._gravAt,false)) lit.add('lite62'); } else p._gravAt=0; // FlasherStart 無限閃 0.2/0.2 (control.cpp:2187)
  const _blkExt=(G.blockerExtendUntil||0)-G.time;
  if(G.easyMode||(p.centerPostOn&&(p.centerPostTimer>5||blinkPhase('lite1',5-p.centerPostTimer,false)))||
     (_blkExt>0&&blinkPhase('lite1',5-_blkExt,false))) lit.add('lite1'); // easy常亮；延長期/最後5秒閃
  if(G.redeployArmed&&(G.state==='playing'||G.state==='ready'||G.state==='feedwait')&&(G.redeployUntil===Infinity||G.time<G.redeployUntil-5||blinkPhase('lite200',t-(G.redeployUntil-5),true))) lit.add('lite200'); // ML4 ready 亦亮
  if(p.replayBall) lit.add('lite199');
  if(p.activeState) lit.add('lite198');
  else if(p.selectedState){ if(p._lite198Key!==p.selectedState){p._lite198Key=p.selectedState;p._lite198At=t;}
    if(blinkPhase('lite198',t-(p._lite198At||0),false)) lit.add('lite198'); }
  else p._lite198Key=0;
  if(p.kickback.L&&kickFlashing(p.kickInfiniteL,p.kickFlashL)&&blinkPhase('lite196',t-p.kickFlashL,false)) lit.add('lite196');
  if(p.kickback.R&&kickFlashing(p.kickInfiniteR,p.kickFlashR)&&blinkPhase('lite195',t-p.kickFlashR,false)) lit.add('lite195');
  if(p.selectedState&&!p.activeState) lit.add('lite56'); // 已選定使命
  { const _mbCount=G._mbLiteCount!==undefined?G._mbLiteCount:G.balls.filter(b=>!b.locked).length;
    if(G.multiball&&_mbCount>=2){ if(!G._mbAt)G._mbAt=t;
      for(const nm of (_mbCount>=3?['lite38','lite39','lite40']:['lite38','lite39']))
        if(blinkPhase(nm,t-G._mbAt,false)) lit.add(nm); } // _mbLiteCount 只在一般 drain 分支遞減, redeploy/replay 不熄
    else G._mbAt=0; }
  if(G.timedOn) for(const n in G.timedOn){ if(t<G.timedOn[n]) lit.add(n); else delete G.timedOn[n]; }
  for(const [n,v] of Object.entries(G.flashLights)){ const [st,until,wasOn]=Array.isArray(v)?v:[0,v,false]; if(t>=until) delete G.flashLights[n]; else if(t<st?wasOn:blinkPhase(n,t-st,wasOn)) lit.add(n); else lit.delete(n); }
  return lit;
}
const _wrapCache=new Map(); // font|maxW|maxLines|text -> lines[] (measureText 逐字量測快取)
function _layoutText(text,maxW,maxLines){
  const key=ctx.font+'|'+maxW+'|'+(maxLines||0)+'|'+text;
  let lines=_wrapCache.get(key);
  if(lines) return lines;
  lines=[];
  outer:
  for(const para of String(text).split('\n')){
    let line='';
    for(const ch of para){
      if(ctx.measureText(line+ch).width>maxW && line){
        if(maxLines&&lines.length>=maxLines) break outer;
        lines.push(line); line=ch; }
      else line+=ch;
    }
    if(maxLines&&lines.length>=maxLines) break;
    lines.push(line);
  }
  if(_wrapCache.size>=256) _wrapCache.clear();
  _wrapCache.set(key,lines);
  return lines;
}
function wrapText(text,x,y,maxW,lineH,align,maxLines,boxH){
  ctx.textAlign=align||'left';
  const lines=_layoutText(text,maxW,maxLines);
  // FT 文字框垂直置中 (TTextBox.cpp Draw: offY=OffsetY+(Height-textHeight)/2);
  // y 為框頂, boxH 為可見框高, 首行 baseline = 框頂+(框高-行數*行高)/2+14
  let yy=boxH? y+(boxH-lines.length*lineH)/2+14 : y;
  for(const line of lines){ ctx.fillText(line,x,yy); yy+=lineH; }
  return yy;
}
let _btnPlungerEl=null,_btnPlungerShow=null,_mobileInfoEl=null;
function render(){
  _checkMobile();
  ctx=_canvasCtx; ctx.imageSmoothingEnabled=false;
  if(_mobileLayout){
    renderScene(true); // 手機跳過面板渲染, 場景直接畫 365 寬畫布 (免離屏 blit)
    // 只顯示桌面，右側面板隱藏
    if(!_mobileInfoEl) _mobileInfoEl=document.getElementById('mobileInfo');
    const mi=_mobileInfoEl;
    if(mi){ const p=P(), info=currentInfo(), miss=currentMission();
      const _mk=G.cur+'|'+p.ball+'|'+p.score+'|'+info+'|'+miss;
      if(mi._lastKey!==_mk){ mi._lastKey=_mk;
      const html=`Step120　玩家 <span class="led">${G.cur+1}</span>　球 <span class="led">${p.ball}</span>　分數 <span class="led">${((G._shownScore&&G._shownScore[G.cur]!==undefined)?G._shownScore[G.cur]:Math.min(p.score,1000000000)).toLocaleString()}</span><br>${escHtml(info||'').replace(/\n/g,'<br>')}${miss?'<br><span style="color:#ffffff">'+escHtml(miss).replace(/\n/g,'<br>')+'</span>':''}`;
      mi.innerHTML=html; } } // Step119 原始值未變不建 html/不重寫 DOM
    drawDebugOverlay(); return; }
  renderScene(false); drawDebugOverlay();
}
function renderScene(skipPanel){
  if(!_btnPlungerEl) _btnPlungerEl=document.getElementById('btnPlunger');
  const bp=_btnPlungerEl;
  if(bp){ const show=G.state==='ready'||(G.ftMode&&G.balls.some(b=>!b.locked));
    if(show!==_btnPlungerShow){ _btnPlungerShow=show; // DOM 只在狀態變化時寫
      bp.style.display=show?'':'none'; bp.style.visibility='visible'; bp.style.opacity='1'; } }
  // 發射後隱藏(display:none 剩餘按鈕平均寬度)；力道不夠球回撞針持續顯示
  const shakeX=Math.round(G.shakeX||0), shakeY=Math.round(G.shakeY||0); // 事件式 offset，無衰減
  drawnSprites.length=0;
  const lit=computeLights();
  // 燈號 (原版無 shadowBlur 光暈, 燈 sprite 本身即亮態圖)
  for(const l of DATA.lights){
    if(!lit.has(l.name)) continue;
    const lo=byName[l.name];
    const _perLight={lite4:1,lite5:1,lite2:2,lite6:2,lite3:3,lite7:3}[l.name];
    const arrowCol=(P().activeState===16?_perLight:0)||P().wormholeColor||G.arrowColor; // per-light 僅機密使命(16)，其餘整組同色
    if(lo&&lo.states&&lo.states.length>1&&arrowCol)
      drawSprite(lo.states[3-arrowCol]||l.bmp);
    else drawSprite(l.bmp);
  }
  const lite192=lit.has('lite192'); // DAT 缺 bitmap，以光點補齊 trek 跑馬燈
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
    G._bumpLvl=G._bumpLvl||{};
    const _bk=n<=4?'attack':'launch';
    if(G._bumpLvl[_bk]!==undefined&&G._bumpLvl[_bk]!==lvl&&n%4===1)
      for(let k=0;k<4;k++) G.anim['a_bump'+((n<=4?1:5)+k)]=G.time; // 升降級 Fire 閃幀
    if(n%4===1||n===5) G._bumpLvl[_bk]=lvl;
    const at=G.anim['a_bump'+n];
    let idx=Math.min(states.length-1,2*lvl+((at&&G.time-at<0.1)?1:0));
    drawSprite(states[idx]||o.bmp);
  }
  // 旗幟、門、踢回器、彈回橡皮、中央柱、rollover
  for(const name of ['a_flag1','a_flag2','v_gate1','v_gate2','a_kick1','a_kick2','v_rebo1','v_rebo2','v_rebo3','v_rebo4','v_bloc1']){
    const o=byName[name]; if(!o) continue;
    const _ge=G.gateEnableAt||{};
    if(name==='v_gate1'&&(world.gateArmed.L||G.time<(_ge.L||0))) continue; // gate 開含 gateEnableAt
    if(name==='v_gate2'&&(world.gateArmed.R||G.time<(_ge.R||0))) continue;
    if(name==='v_bloc1'&&!world.blockerOn) continue; // 柱體圖不閃，只閃lite1 (TBlocker.cpp)
    const states=o.states||[]; let idx=0;
    const at=G.anim[name];
    if(name.startsWith('v_rebo')&&!(at&&G.time-at<0.1)) continue;
    if(name.startsWith('a_flag')){ G.flagFrame=G.flagFrame||{};
      if(G.flagSpin[name]){ const ch=G.flagSpin[name];
        const last=Array.isArray(ch)?ch[ch.length-1]:ch;
        if(last) G.flagFrame[name]=last.frame%Math.max(1,states.length); }
      idx=G.flagFrame[name]||0; } // 停轉保留最後幀
    else if(name.startsWith('a_kick')){
      // 踢出幀: G.anim 錨定 (kickbackKick/tilt 踢/ hot 音效時刻) 0.1s 顯示 states[1]
      // (TKickback TimerTime2=0.1, SpriteSet(1) 後回 0)
      idx=(at&&G.time-at<0.1&&states.length>1)?1:0;
    }
    drawSprite(states[idx]||o.bmp);
  }
  // TRollover: 區外顯示 sprite、區內隱藏; TLightRollover(a_roll9) 區內顯示+出區0.15s
  for(const name of ['a_roll1','a_roll2','a_roll3','a_roll4','a_roll5','a_roll6','a_roll7','a_roll8',
                     'a_roll110','a_roll111','a_roll112','a_roll9']){
    const o=byName[name]; if(!o) continue;
    const st=(G.rollState||{})[name];
    const inside=!!(st&&st.inside&&st.inside.size);
    const show=name==='a_roll9'?((inside||(st&&st.exitAt&&G.time-st.exitAt<0.15))&&!(st&&st.spriteOffAt&&G.time>=st.spriteOffAt)):!inside; // 舊延遲 timer 到期即熄, 再入亦然
    if(show) drawSprite(o.bmp);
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
  let chargeBar=null;
  {
    const o=byName['plunger'], states=o.states||[];
    const idx=Math.floor(G.plungerCharge/(G.ftMode?50:100)*(states.length-1)); // TPlunger floor
    drawSprite(states[idx]||o.bmp);
    if(G.state==='ready' && G.plungerCharge>0){
      const [bx,by]=proj(-7.02,11.62);
      chargeBar={bx,by,frac:G.plungerCharge/(G.ftMode?50:100)};
    }
  }
  // 球 (locked/sink 捕捉球不繪: TSink Disable 後 AddBall 才現身; kickout/hole 可見)
  const balls=[];
  for(const ball of [...G.balls].filter(b=>!b.locked&&b.captureKind!=='sink'&&!(b.state==='captured'&&!b.captureKind&&b.ejectSound===48)).sort((a,b)=>projDepth(a.x,a.y,a.z)-projDepth(b.x,b.y,b.z))){
    const pressY=ball.state==='plunger'?G.plungerCharge/(G.ftMode?50:100)*0.55:0;
    const [sx,sy]=proj(ball.x,ball.y+pressY,ball.z);
    const depth=projDepth(ball.x,ball.y,ball.z);
    const sizeIdx=[34.02,25.56,24.55,21.55,20.92,20.72,20.70].findIndex(t=>depth>=t);
    const g=ballSprites[clamp(sizeIdx<0?6:sizeIdx,0,6)];
    const im=spriteImgs[g];
    const ready=!!(im&&im.complete&&im.naturalWidth);
    balls.push({g,im,ready,sx,sy,
      bx:ready?Math.round(sx-im.width/2):0, by:ready?Math.round(sy-im.height/2):0,
      ballDepth:clamp(Math.trunc((depth-19.5013065)*4303.9697),0,0xFFFF),
      pix:ready?_spritePixels(g):null}); // 球圖像素 lazy 快取 (方案B/ fallback 共用)
  }
  // 場景簽名: sprite 清單+載入位、球位置/深度、shake、lite192、蓄力條、z/table 就緒
  // 未變則跳過合成與 putImageData/drawImage (面板仍照常更新)
  // Step119 base hash (sprite 清單) 與全幀 sig 分開: base 未變只 blit+球 overlay,
  // 不再逐幀全幅 table 複製+z 合成+putImageData 上傳 (手機卡頓主因)
  let _bh=2166136261>>>0;
  const _mix=v=>{ _bh^=(v|0)+0x9e3779b9; _bh=Math.imul(_bh,16777619)>>>0; };
  _mix(_zStream?1:0); _mix(_sceneBDisabled?1:0);
  _mix((images.table.complete&&images.table.naturalWidth)?1:0);
  for(const sp of drawnSprites){ const im=spriteImgs[sp.g];
    _mix(sp.g); _mix(sp.x); _mix(sp.y); _mix((im&&im.complete&&im.naturalWidth)?1:0); }
  const baseHash=_bh;
  let _sh=baseHash;
  const _mix2=v=>{ _sh^=(v|0)+0x9e3779b9; _sh=Math.imul(_sh,16777619)>>>0; };
  _mix2(shakeX); _mix2(shakeY); _mix2(lite192?1:0);
  _mix2(chargeBar?Math.round(60*chargeBar.frac):-1);
  for(const b of balls){ _mix2(b.g); _mix2(b.bx); _mix2(b.by);
    _mix2(b.ballDepth); _mix2(b.ready?1:0); _mix2(b.pix?1:0); }
  const sig=_sh+((dbg.fps||dbg.gr||dbg.palette||dbg.port||dbg.single)?'/'+performance.now():'');
  const scenePainted=_sceneSigCache.get(ctx.canvas)!==sig;
  if(scenePainted){
    _sceneSigCache.set(ctx.canvas,sig);
    ctx.fillStyle='#000'; ctx.fillRect(0,0,365,470); // Step113 只清場景區; 面板區由面板快取 blit 覆蓋 (桌面) / 不存在 (手機 365 寬)
    let paintedB=false;
    if(_sceneBReady()){
      if(_baseHash===baseHash){ _perf.baseHits++; _presentBase(balls,shakeX,shakeY); paintedB=true; }
      else { const _dr=_dirtyRect(); const _pt=performance.now();
        const _ok=_dr?_compositeRegion(_dr):_compositeSceneB(null);
        if(_dr){ _perf.comp+=performance.now()-_pt; _perf.compFrames++; }
        if(_ok){ _baseHash=baseHash; _perf.baseMiss++;
          if(!_prevSprites||_prevSprites.length!==drawnSprites.length)
            _prevSprites=drawnSprites.map(sp=>[sp.g,sp.x,sp.y]);
          else for(let i=0;i<drawnSprites.length;i++){ const a=_prevSprites[i],b=drawnSprites[i];
            a[0]=b.g; a[1]=b.x; a[2]=b.y; } // Step119 重用陣列
          _uploadBase(_dr); _presentBase(balls,shakeX,shakeY); paintedB=true; }
        else { _baseHash=null; _prevSprites=null; } }
    }
    if(!paintedB){
      // fallback 方案A: painter 順序 drawImage + 球近鄰 sprite z 遮擋
      ctx.save(); ctx.translate(shakeX,shakeY);
      if(images.table.complete&&images.table.naturalWidth) ctx.drawImage(images.table,0,0);
      for(const sp of drawnSprites){ const im=spriteImgs[sp.g];
        if(im&&im.complete&&im.naturalWidth) ctx.drawImage(im,sp.x-137,sp.y-2); }
      for(const b of balls){
        if(!b.ready){ ctx.fillStyle='#ddd'; ctx.beginPath(); ctx.arc(b.sx,b.sy,6,0,7); ctx.fill(); continue; }
        if(_zStream&&b.pix){
          if(!render._ballCv){ render._ballCv=document.createElement('canvas');
            render._ballCv.width=40; render._ballCv.height=40; }
          const bc=render._ballCv, bctx=bc.getContext('2d');
          const img=bctx.createImageData(b.pix.w,b.pix.h);
          const dst32=new Uint32Array(img.data.buffer,img.data.byteOffset,b.pix.w*b.pix.h);
          const tIdx=_zIndex[107], tOff=tIdx?tIdx[2]:-1;
          const near=[];
          for(const sp of drawnSprites){ const zi=_zIndex[sp.g]; if(!zi) continue;
            const ox=sp.x-137, oy=sp.y-2;
            if(ox<b.bx+b.pix.w&&ox+zi[0]>b.bx&&oy<b.by+b.pix.h&&oy+zi[1]>b.by)
              near.push([zi,ox,oy]); }
          const {rel,rgba}=b.pix;
          for(let i=0;i<rel.length;i++){
            const dx=rel[i]%_SCENE_W, dy=(rel[i]/_SCENE_W)|0;
            const X=b.bx+dx, Y=b.by+dy;
            let z=0xFFFF;
            if(tOff>=0&&X>=0&&X<365&&Y>=0&&Y<470) z=_zStream[tOff+Y*365+X];
            for(const [zi,ox,oy] of near){
              const lx=X-ox, ly=Y-oy;
              if(lx>=0&&lx<zi[0]&&ly>=0&&ly<zi[1]){
                const zv=_zStream[zi[2]+ly*zi[0]+lx];
                if(zv<z) z=zv;
              }
            }
            if(z>b.ballDepth) dst32[dy*b.pix.w+dx]=rgba[i]; // sceneZ<=ballDepth 全隱, 無半透明幽靈球
          }
          bctx.putImageData(img,0,0);
          ctx.drawImage(bc,0,0,b.pix.w,b.pix.h,b.bx,b.by,b.pix.w,b.pix.h);
        }else ctx.drawImage(b.im,b.bx,b.by);
      }
      ctx.restore();
    }
    if(lite192){
      const gx=244-137+shakeX, gy=39-2+shakeY;
      const grad=ctx.createRadialGradient(gx,gy,0,gx,gy,9);
      grad.addColorStop(0,'rgba(255,240,180,0.95)');
      grad.addColorStop(1,'rgba(255,200,60,0)');
      ctx.fillStyle=grad; ctx.beginPath(); ctx.arc(gx,gy,9,0,7); ctx.fill();
    }
    if(chargeBar){
      const bx=chargeBar.bx+shakeX, by=chargeBar.by+shakeY;
      ctx.fillStyle='#222'; ctx.fillRect(bx+10,by-60,6,60);
      ctx.fillStyle=chargeBar.frac>0.85?'#f33':'#fd3';
      ctx.fillRect(bx+10,by-60*chargeBar.frac,6,60*chargeBar.frac);
    }
  }
  if(skipPanel) return scenePainted; // 手機: 面板不渲染 (mobileInfo DOM 顯示分數/訊息)
  // 右側面板 (Step113 未變快取 blit: 背景/數字/文字只在 panelSig 變時重繪進離屏, 其餘幀單次 drawImage)
  const py=38;
  const p=P();
  if(p.score<=1000000000){ G._shownScore=G._shownScore||{}; G._shownScore[G.cur]=p.score; }
  const scoreStr=String((G._shownScore&&G._shownScore[G.cur]!==undefined)?G._shownScore[G.cur]:Math.min(p.score,1000000000)); // >1e9 凍結顯示不回繞 (score.cpp:126)
  const info=currentInfo(), mission=currentMission();
  const panelSig=[(images.background.complete&&images.background.naturalWidth)?1:0,
    p.ball,G.cur,scoreStr,info,mission,G.ftMode?1:0,
    digitSprites.map(g=>{const im=spriteImgs[g];return (im&&im.complete&&im.naturalWidth)?1:0;}).join('')].join('|');
  if(renderScene._panelSig===panelSig&&_panelCv){
    if(!scenePainted&&renderScene._panelCanvas===ctx.canvas)
      return scenePainted; // 場景+面板皆未變: 整幀跳過
    ctx.drawImage(_panelCv,365,0); return scenePainted; // 場景重繪但面板未變: 只 blit 203x470 快取
  }
  if(!_panelCv){ _panelCv=document.createElement('canvas'); _panelCv.width=568-365; _panelCv.height=470;
    _panelCvCtx=_panelCv.getContext('2d'); }
  renderScene._panelSig=panelSig; renderScene._panelCanvas=ctx.canvas;
  const _mainCtx=ctx; ctx=_panelCvCtx; ctx.imageSmoothingEnabled=false; // 面板繪進離屏 (px 以 0 為原點, wrapText/drawDigits 共用 ctx)
  ctx.fillStyle='#000'; ctx.fillRect(0,0,203,470);
  const px=0;
  if(images.background.complete&&images.background.naturalWidth) ctx.drawImage(images.background,px,py);
  const drawDigits=(str,x,y)=>{ for(const ch of String(str)){ const g=digitSprites[ch.charCodeAt(0)-48];
    const im=spriteImgs[g]; if(im&&im.complete&&im.naturalWidth) ctx.drawImage(im,x,y); x+=15; } };
  drawDigits(p.ball,px+182-String(p.ball).length*15,py+140); // ball 數右對齊
  drawDigits(G.cur+1,px+17,py+185);            // player_number1 框
  drawDigits(scoreStr,px+32+(10-scoreStr.length)*15,py+185);
  ctx.textAlign='left'; ctx.font='14px "Microsoft JhengHei",sans-serif'; ctx.fillStyle='#ffffff'; // TextBoxColor 白
  const tbDims=n=>{ const o=byName[n]; const a=o&&(o.iattrs||[]).find(x=>x[0]===1500);
    return a?{x:a[1],y:a[2],w:a[3],h:a[4]}:{w:165,h:44}; }; // DAT 1500: info 165x44, mission 165x88
  const infoTb=tbDims('info_text_box'), missTb=tbDims('mission_text_box');
  // 可見框 (background.png): info 框頂 py+222 高54, mission 框頂 py+286 高98;
  // 非FT 首行 baseline py+245/py+309 (=框頂+23), FT 水平+垂直置中
  if(G.ftMode) wrapText(info,px+19+infoTb.w/2,py+222,infoTb.w,18,'center',Math.max(1,Math.floor(infoTb.h/18)),54);
  else wrapText(info,px+19,py+245,infoTb.w,18,null,Math.max(1,Math.floor(infoTb.h/18)));
  ctx.fillStyle='#ffffff'; ctx.font='13.5px "Microsoft JhengHei",sans-serif';
  if(G.ftMode) wrapText(mission,px+19+missTb.w/2,py+286,missTb.w,18,'center',Math.max(1,Math.floor(missTb.h/18)),98);
  else wrapText(mission,px+19,py+309,missTb.w,18,null,Math.max(1,Math.floor(missTb.h/18)));
  // 暫停/TILT 照原版僅 info 框顯示，不雙重疊加畫布大字
  ctx=_mainCtx; ctx.drawImage(_panelCv,365,0); // Step113 快取完成 blit 上主畫布
  return scenePainted;
}
/* ---------- 輸入 ---------- */
function pressFlipper(side,down,source){ if(G.demo&&!G._demoInput) return; if(G.paused&&down) return;
  if(down&&G.state==='gameover'&&G.endGameDone) return; // EndGame 後擋板不動/不播音/不 lane change (pb.cpp:572-578)
  if(down) noteInput();
  const f=flippers[side==='L'?0:1];
  f.sources=f.sources||new Set();
  source=source||(G._demoInput?'demo':'api');
  const wasPressed=f.pressed;
  if(down) f.sources.add(source); else f.sources.delete(source); // ML1 來源 Set 計
  const nowPressed=f.sources.size>0;
  if(nowPressed && !wasPressed){ if(!G.tilt) playSound(60);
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
  if(!nowPressed && wasPressed){ if(!G.tilt&&!G.paused) playSound(61); }
  f.pressed=nowPressed;
  ensureAudio();
}
function startCharge(source){ if(G.paused) return;
  ensureAudio(); noteInput();
  if(G.demo) return;
  if(G.state==='gameover') return; // Space/中鍵/手把A/觸控不重開 (pb.cpp:572-578)
  if(G.state==='feedwait') return; // F3 等待期間擋蓄力
  // 撞針輸入來源 refcount: 多來源 (鍵盤/觸控/滑鼠/手把) 任一按住即 held，
  // 全部放開才 release；重複來源不重觸發。
  source=source||'key';
  G._plungerSources=G._plungerSources||new Set();
  if(G._plungerSources.has(source)) return;
  if(G._plungerSources.size>0){ G._plungerSources.add(source); G._plungerHeld=true; return; }
  // 原版非FT隨時可按播59 (TPlunger.cpp:68-76); FT限場上有未鎖定球且非tilt
  if(G.ftMode&&G.tilt) return;
  if(G.ftMode&&!plungerCanCharge()) return;
  G._plungerSources.add(source); G._plungerHeld=true; playSound(59);
  if(plungerCanCharge()&&!G.charging){ G.charging=true; G.plungerCharge=0; } // Pressed Boost=0，殘留清零
}
let KEYMAP={left:'KeyZ',right:'Slash',plunger:'Space',nudgeL:'KeyX',nudgeR:'Period',nudgeB:'ArrowUp'};
try{ const saved=JSON.parse(localStorage.getItem('pinball_keys')||'null');
  if(saved) for(const k of Object.keys(KEYMAP))
    if(typeof saved[k]==='string'&&/^[A-Za-z0-9]+$/.test(saved[k])&&
       !['F1','F2','F3','F4','F5','F6','F8','F9','F11','Tab','Escape','KeyM','KeyS'].includes(saved[k])) KEYMAP[k]=saved[k];
  const vals=Object.values(KEYMAP);
  if(new Set(vals).size!==vals.length) // 低項 載入查重複綁定回預設
    KEYMAP={left:'KeyZ',right:'Slash',plunger:'Space',nudgeL:'KeyX',nudgeR:'Period',nudgeB:'ArrowUp'};
}catch(e){}
function keyName(code){ return ({Space:'Space',Slash:'/',Period:'.',Comma:',',ArrowUp:'↑',ArrowDown:'↓',
  ArrowLeft:'←',ArrowRight:'→',ShiftLeft:'Shift',ShiftRight:'Shift',ControlLeft:'Ctrl',ControlRight:'Ctrl',
  AltLeft:'Alt',AltRight:'Alt',Enter:'Enter',Tab:'Tab',Escape:'Esc'}[code])||
  code.replace(/^Key/,'').replace(/^Digit/,'').replace(/^Numpad/,'Num'); }
function updateHint(){ const h=document.getElementById('hint'); if(!h) return;
  const _ht=(typeof G!=='undefined'&&G&&G.hiddenTest);
  const _bc=document.getElementById('btnCheat'); if(_bc) _bc.textContent=_ht?'密技 ●拖球中':'密技 ▾'; // 手機 hint 隱藏時上方按鈕指示
  const cheatTag=_ht?'<b style="color:#ffd75e">【hidden test 開啟：左鍵/觸控按住台面拖曳即可拖球（含撞針球），再打 hidden test 或選單關閉】</b>　':'';
  h.innerHTML=cheatTag+`左擋板 <b>${escHtml(keyName(KEYMAP.left))}</b>　右擋板 <b>${escHtml(keyName(KEYMAP.right))}</b>　撞針 <b>${escHtml(keyName(KEYMAP.plunger))}</b>（按住蓄力）　撞桌 <b>${escHtml(keyName(KEYMAP.nudgeL))}</b> / <b>${escHtml(keyName(KEYMAP.nudgeR))}</b> / <b>${escHtml(keyName(KEYMAP.nudgeB))}</b>　手機：點左右半邊打擋板、按住右下按鈕蓄力`; }
let remapHandler=null;
let remapPausedGame=false;
let _remapSnapshot=null;
function remapKeys(){
  if(!_remapSnapshot) _remapSnapshot={...KEYMAP}; // Cancel 快照: 本次改鍵 session 起點
  if(!G.paused){ togglePause(); remapPausedGame=true; }
  const labels={left:'左擋板',right:'右擋板',plunger:'撞針',nudgeL:'左撞桌',nudgeR:'右撞桌',nudgeB:'底撞桌'};
  showOverlay('<h2>玩家控制（F8）</h2><p>點選項目後按新按鍵，Esc 取消。</p><p id="remapMsg"></p>'+
    Object.keys(labels).map(k=>`<p><button data-remap="${k}">${labels[k]}：${escHtml(keyName(KEYMAP[k]))}</button></p>`).join('')+
    '<p><button id="btnRemapDefault" type="button">還原預設按鍵</button> '+
    '<button id="btnRemapCancel" type="button">取消 (Cancel)</button></p>',
    ()=>{ _remapSnapshot=null; if(remapPausedGame&&G.paused) togglePause(); remapPausedGame=false; });
  document.querySelectorAll('[data-remap]').forEach(btn=>{
    btn.onclick=()=>{
      btn.textContent='請按新按鍵…';
      if(remapHandler) document.removeEventListener('keydown',remapHandler,true);
      const RESERVED=['F1','F2','F3','F4','F5','F6','F8','F9','F11','Tab','Escape','KeyM','KeyS']; // M/S/F11 保留不可綁
      remapHandler=e=>{ e.preventDefault(); e.stopPropagation();
        document.removeEventListener('keydown',remapHandler,true); remapHandler=null;
        if(e.code==='Escape'){ remapKeys(); const m0=document.getElementById('remapMsg');
          if(m0)m0.textContent='已取消等待按鍵'; return; } // Esc 只取消等待, 不關 overlay
        if(RESERVED.includes(e.code)){ remapKeys();
          const m2=document.getElementById('remapMsg'); if(m2)m2.textContent='該鍵為系統功能鍵，不可綁定'; return; }
        if(Object.entries(KEYMAP).some(([k,v])=>k!==btn.dataset.remap&&v===e.code)){
          remapKeys(); const m2=document.getElementById('remapMsg');
          if(m2)m2.textContent='該鍵已被其他動作使用'; return; }
        KEYMAP[btn.dataset.remap]=e.code;
        try{localStorage.setItem('pinball_keys',JSON.stringify(KEYMAP));}catch(err){}
        updateHint(); remapKeys(); };
      document.addEventListener('keydown',remapHandler,true);
    };
  });
  const bcancel=document.getElementById('btnRemapCancel');
  if(bcancel) bcancel.onclick=()=>{ if(_remapSnapshot) KEYMAP={..._remapSnapshot}; // Cancel 還原快照
    try{localStorage.setItem('pinball_keys',JSON.stringify(KEYMAP));}catch(err){}
    updateHint(); const c=document.getElementById('btnOverlayClose'); if(c)c.onclick&&c.onclick(); };
  const bd=document.getElementById('btnRemapDefault');
  if(bd) bd.onclick=()=>{ KEYMAP={left:'KeyZ',right:'Slash',plunger:'Space',nudgeL:'KeyX',nudgeR:'Period',nudgeB:'ArrowUp'};
    try{localStorage.setItem('pinball_keys',JSON.stringify(KEYMAP));}catch(err){}
    updateHint(); remapKeys(); };
}
function onBlur(){ hasFocus=false; // winmain.cpp:1007-1015 FOCUS_LOST: 凍結 update、暫停音效/停音樂、退全螢幕
  for(const f of flippers){ f.pressed=false; f.sources=new Set(); }
  G.charging=false; G.plungerCharge=0; G._plungerHeld=false;
  if(G._plungerSources) G._plungerSources.clear(); keysDown.clear();
  for(const k of Object.keys(G.nudges||{})) nudgeEnd(k,null,true); // 清 nudges 反衝+回正
  // Step113 Sound::Deactivate=Mix_Pause(-1) (Sound.cpp:33-36): suspend 凍結音效不殺,
  // 已播/pending 聲道 focus 後 resume 續播; 音樂照原版 music_stop, focus 時 music_play 重啟。
  // 暫停中 blur 亦同 (ctx 已 suspend, 絕不 stopAllSounds 殺聲道)。
  if(audioCtx&&audioCtx.suspend) audioCtx.suspend().catch(()=>{});
  Music.stop();
  if(document.fullscreenElement&&document.exitFullscreen) document.exitFullscreen().catch(()=>{}); }
function onFocusGain(){ hasFocus=true; _acc=0; lastTs=performance.now();
  // Step113 Sound::Activate=Mix_Resume(-1): 未暫停才 resume 音效; 暫停中 focus 不解凍 (等解除暫停)
  if(!(G&&G.paused)&&audioCtx&&audioCtx.resume) audioCtx.resume().catch(()=>{});
  if(musicOn&&!G.paused) Music.start(); } // 統一 musicOn&&!paused (winmain.cpp:325,1007-1015)
window.addEventListener('blur',onBlur);
window.addEventListener('focus',onFocusGain);
document.addEventListener('visibilitychange',()=>{ if(document.hidden) onBlur(); else onFocusGain(); });
function releaseCharge(fromDemo,source){
  if(G.demo&&!fromDemo) return; // F2 demo 擋玩家路徑 (pb.cpp:533,578)
  G._plungerSources=G._plungerSources||new Set();
  if(G.paused){ G.charging=false; G._plungerHeld=false; G._plungerSources.clear();
    G.plungerCharge=0; return; } // 低項 暫停放開清 charge
  if(!fromDemo){
    G._plungerSources.delete(source||'key');
    if(G._plungerSources.size>0) return; // 仍有來源按住，不 release
  }else G._plungerSources.clear();
  const held=G._plungerHeld; G._plungerHeld=false;
  if(G.charging && G.state==='ready') launchBall(); // launchBall 播34
  else if(G.charging&&G.ftMode&&!G.tilt&&G.balls.some(b=>!b.locked)){
    // 發射道活球限 y>11.2 且下落/靜止 (vy>=-1 容許壓針微彈)，
    // 上行球不覆寫 vy；boost 以減法疊加不覆寫原 vy (TPlunger.cpp:124-137)
    const lane=G.balls.find(b=>b.state==='live'&&b.x<-6.4&&b.y>11.2&&b.vy>=-1);
    if(lane){ lane.vy-=Math.max(0.78125,G.plungerCharge)*(1+Math.random()*0.1); playSound(34); }
    else if(held) playSound(34);
  }
  else if(held&&!G.demo) playSound(34); // 原版放開播 SoundIndexP2 (TPlunger.cpp:124-134)
  G.charging=false; G.plungerCharge=0; // charge 殘留一律清零 (ReleasedTimer Boost=0)
}
const keysDown=new Set();
document.addEventListener('keydown',e=>{
  if(e.target&&(e.target.tagName==='SELECT'||e.target.tagName==='INPUT')) return; // 低項 聚焦檢查移最前
  audioUnlocked=true; ensureAudio();
  keysDown.add(e.code);
  if(document.getElementById('hsName')&&['F1','F2','F8'].includes(e.code)){ e.preventDefault(); return; }
  if(e.code==='Tab') e.preventDefault(); // hidden<Tab>test 不移焦點
  if(e.repeat){ if([KEYMAP.plunger,'ArrowUp','Space','Tab'].includes(e.code)) e.preventDefault(); return; } // repeat 不觸發 Escape/noteInput，Space 防捲動保留
  noteInput(); // 任何 InputDown 清 low + 重置閒置
  const ovEl=document.getElementById('overlay');
  if(e.code==='Escape'&&(!ovEl||ovEl.hidden)){ e.preventDefault();
    const _cm=document.getElementById('cheatMenu');
    if(_cm&&!_cm.hidden){ closeCheatMenu(); focusCanvas(); return; } // 密技選單開著 Esc 只關選單
    showExitConfirm(); return; } // demo Esc 有效，與手把 Back 一致
  if(!G.paused&&!G.demo&&!dbg.single&&!(G.state==='gameover'&&G.endGameDone)&&e.key&&(!ovEl||ovEl.hidden||G.hiddenTest)){ // Step115: overlay 開啟時僅 hiddenTest 開著才餵 buffer, 否則 h 子鍵開高分 overlay 後後續字被擋, hidden test 永遠關不掉、左鍵卡在拖球
    const _ck=(e.code==='Digit1'||e.code==='Numpad1')?'1':(e.key==='Tab'?'\t':e.key.length===1?e.key.toLowerCase():'\0'); // Shift+1/數字鍵盤皆 '1'
    G.cheatBuf=(G.cheatBuf+_ck).slice(-11); // 每鍵移入 (control.cpp:902-906)
    const p=(G.state==='between'&&G.pendingNext==='nextPlayer')?G.players[Math.min(G.cur+1,G.players.length-1)]
      :(G.state==='between'&&G.pendingNext==='nextRound')?G.players[0]:P(); // between 作弊歸屬下一位玩家
    const cheat=(name,fn)=>{ if(G.cheatBuf.endsWith(name)){ G.cheatUsed=true; fn(); } }; // Step114 命中不清 buffer, 對齊 decomp 尾綴比對 (control.cpp:902-990)
    const _toggleHidden=()=>{ G.hiddenTest=!G.hiddenTest; if(!G.hiddenTest){ _clearDbg(); dragBall.active=false; dragBall.id=null; if(canvas._mouseSides&&canvas._mouseSides[0]==='drag') delete canvas._mouseSides[0]; if(G._hsCheatOverlay){ G._hsCheatOverlay=false; const _bc=document.getElementById('btnOverlayClose'); if(_bc&&_bc.onclick)_bc.onclick(); focusCanvas(); } } updateHint(); }; cheat('hidden\ttest',_toggleHidden); cheat('hidden test',_toggleHidden); // 作弊無回饋訊息 (hint 指示為 HTML 額外)
    cheat('gmax',()=>{ G.gravityOn=true; for(const pl of G.players) pl.gravityOn=true; setInfo('重力井',2); }); // 全域, 僅一般 drain 清
    cheat('1max',()=>{ if(p!==P()){ p.extraBalls++; setInfo('加分球',2); playSound(39); } else awardExtraBall(); });
    cheat('bmax',()=>{ G.infiniteBalls=!G.infiniteBalls; });
    cheat('rmax',()=>cheatBumpRank(p));
    cheat('easy mode',()=>{ G.easyMode=!G.easyMode;
      if(G.easyMode){ G.blockerExtendUntil=0; G.easyGateLatch={L:false,R:false};
        flashLight('lite196',5,false); flashLight('lite195',5,false); } // gate disable -> lite196/195 flash5s (control.cpp:1282,1296)
      else { // 關 easy: blocker ExtendedDuration=5 延長期 (control.cpp:1353-1365)；
             // gate 原版不立即 Enable，維持 Disable 直到 kickback timer 到期
             // (control.cpp:1000-1011 只在開啟時 Disable，關閉只走 blocker 延長期)
        G.blockerExtendUntil=G.time+5; G.easyGateLatch={L:true,R:true}; }
      syncWorldFlags(); });
    if(G.ftMode&&G.cheatBuf.endsWith('quote')){ showQuote(); }
    if(G.ftMode&&G.cheatBuf.endsWith('credits')){ showCredits(); }
  }
  if(ovEl&&!ovEl.hidden){
    if(e.code==='Escape'){ e.preventDefault();
      const bc=document.getElementById('btnOverlayClose'); if(bc)bc.onclick&&bc.onclick(); else ovEl.hidden=true; return; }
    if(!['F1','F2','F3','F8'].includes(e.code)) return;
  }
  // F8 prefix guard 不吞 hidden 子鍵第一下、不吞改綁到作弊字首的動作鍵
  const hiddenSub=G.hiddenTest&&['KeyB','KeyH','KeyI','KeyJ','KeyR','KeyS','KeyY','KeyG','KeyO'].includes(e.code);
  // winmain cheat 鍵 (winmain.cpp:907-947): InputDown 後處理, 不受 single_step/demo 門控
  // Step118: y/g/o/F10 只在 hiddenTest 開啟且非字串密技輸入中觸發 (打 gmax 的 g 不開圖表; 選單子鍵走 _cheatSubDispatch 可開關)
  if(G.hiddenTest&&!e.repeat&&!_inCheatStringInput()){
    if(e.code==='KeyY'){ dbg.fps=!dbg.fps; if(!dbg.fps)document.title='3D 彈珠台 — 太空軍校生'; }
    else if(e.code==='KeyG') dbg.gr=!dbg.gr;
    else if(e.code==='KeyO') dbg.palette=!dbg.palette;
    else if(e.code==='F10'){ e.preventDefault(); dbg.single=!dbg.single; _acc=0; return; }
  }
  const actionKey=Object.values(KEYMAP).includes(e.code);
  if(G.cheatBuf&&['hidden test','easy mode','gmax','1max','bmax','rmax','quote','credits'].some(c=>c.startsWith(G.cheatBuf))&&
     e.key&&/[a-z]/i.test(e.key)&&!hiddenSub&&!actionKey) return;
  if(G.hiddenTest&&!G.paused&&!G.demo&&!dbg.single&&!(G.state==='gameover'&&G.endGameDone)){ // 子鍵: gameover前3秒/between/feedwait 可用; single_step 擋 (pb.cpp:578)
    const p=(G.state==='between'&&G.pendingNext==='nextPlayer')?G.players[Math.min(G.cur+1,G.players.length-1)]
      :(G.state==='between'&&G.pendingNext==='nextRound')?G.players[0]:P();
    if(e.code==='KeyB'){ if(G.state!=='playing'&&G.state!=='ready') return; // b 限合理狀態
      if(G.balls.length<20&&!G.balls.some(b=>b.state==='live'&&Math.abs(b.x-6)<0.36&&Math.abs(b.y-7)<0.36)){ G.balls.push({x:6,y:7,vx:0,vy:0,state:'live',mask:1,z:BALL_R}); G.multiball=G.balls.filter(b=>!b.locked).length>1; } return; } // 上限20球, 需無球佔據 (pb.cpp:618)
    if(e.code==='KeyH'){ // 插入 Player 1 / 10億 第2名, 繞 cheatUsed (pb.cpp:627-633)
      const hs=loadHighScores(); hs.splice(1,0,{name:'Player 1',score:1000000000}); hs.length=Math.min(hs.length,5);
      try{ localStorage.setItem('pinball_highscores',JSON.stringify(hs)); }catch(err){}
      showHighScores(); G._hsCheatOverlay=true; return; } // Step115 標記: 打 hidden test 關閉時自動關此 overlay, 不擋滑鼠
    if(e.code==='KeyI'){ G.lightOverride={on:true,until:G.time+1}; return; } // TLightFtTmpOverrideOn 1s
    if(e.code==='KeyJ'){ G.lightOverride={on:false,until:G.time+1}; return; }
    if(e.code==='KeyR'){ cheatBumpRank(p); return; }
    if(e.code==='F12'){ e.preventDefault(); if(!_inCheatStringInput()) dbg.port=!dbg.port; return; } // port_draw (pb.cpp:642-644); Step118 字串輸入中不觸發
    if(e.code==='KeyS'){ const _pts=Math.floor(Math.random()*1000000); if(p!==P()) p.score+=_pts*MULTIPLIERS[p.multLevel]; else addScore(_pts); return; } // AddScore乘倍率, between 歸下一位
  }
  if(dbg.single&&[KEYMAP.left,KEYMAP.right,KEYMAP.plunger,KEYMAP.nudgeL,KEYMAP.nudgeR,KEYMAP.nudgeB].includes(e.code)) return; // single_step 擋動作鍵 (pb.cpp:578)
  if(e.code===KEYMAP.left) pressFlipper('L',true,'key');
  else if(e.code===KEYMAP.right){ pressFlipper('R',true,'key'); e.preventDefault(); }
  else if(e.code===KEYMAP.plunger){ if(!/hidden $|easy $/.test(G.cheatBuf||'')) startCharge(); e.preventDefault(); }
  else if(e.code===KEYMAP.nudgeL) nudgeStart('left',2,1,'key');
  else if(e.code===KEYMAP.nudgeR) nudgeStart('right',-2,1,'key');
  else if(e.code===KEYMAP.nudgeB){ nudgeStart('bottom',0,1,'key'); e.preventDefault(); }
  else switch(e.code){
    case 'F2': e.preventDefault(); savedPlayers=parseInt(document.getElementById('selPlayers').value,10)||savedPlayers; saveSettings(); requestNewGame(savedPlayers); break;
    case 'F3': e.preventDefault(); if(!(overlayOpen()&&G.paused)) togglePause(); break; // overlay 不解除暫停
    case 'F4': e.preventDefault(); toggleFull(); break;
    case 'F8': e.preventDefault(); remapKeys(); break;
    case 'F9': e.preventDefault(); savedShowMenu=!savedShowMenu; applyShowMenu(); saveSettings(); break;
    case 'F1': e.preventDefault();
      if(G.hiddenTest){ const was=G.paused; G.paused=false; update(0.01); G.paused=was; } // cheat_mode F1=pb::frame(10) 單步, 優先於說明 (winmain.cpp:938-940)
      else { const was=G.paused; if(!was) togglePause(); showHelp(()=>{ if(!was&&G.paused) togglePause(); }); } break;
    case 'F5': e.preventDefault(); toggleSound(); break;
    case 'F6': e.preventDefault(); toggleMusic(); break;
    case 'KeyM': if(!/(bm|gm|rm|1m)$/.test(G.cheatBuf||'')) toggleMusic(); break; // 作弊序列後綴不誤觸
    case 'KeyS': if(!/eas$/.test(G.cheatBuf||'')) toggleSound(); break; // easy mode 的 s 不誤觸
  }
});
document.addEventListener('keyup',e=>{
  if(e.code==='Space'||e.code===KEYMAP.plunger) e.preventDefault(); // 防工具列 Space 誤觸
  keysDown.delete(e.code);
  if(e.code===KEYMAP.left) pressFlipper('L',false,'key');
  else if(e.code===KEYMAP.right) pressFlipper('R',false,'key');
  else if(e.code===KEYMAP.plunger) releaseCharge();
  else if(e.code===KEYMAP.nudgeL) nudgeEnd('left','key');
  else if(e.code===KEYMAP.nudgeR) nudgeEnd('right','key');
  else if(e.code===KEYMAP.nudgeB) nudgeEnd('bottom','key');
});
function bindTouch(el,down,up,opts){
  if(!el) return;
  const active=new Set(); // Step117: pointer+touch 雙路徑, 各自 key 計數防重複觸發/提前釋放
  const press=key=>{ if(active.size===0) down(); active.add(key); };
  const release=key=>{ active.delete(key); if(active.size===0) up(); };
  el.addEventListener('pointerdown',e=>{
    if(opts&&opts.noMouse&&e.pointerType==='mouse') return; // ML2 touchZone 不吃滑鼠
    if(overlayOpen()) return; // F9 overlay 擋觸控列
    e.preventDefault();
    if(opts&&opts.drag&&G.hiddenTest&&!G.demo&&!dragBall.active){ // cheat_mode 台面觸控拖球不打擋板 (HTML 對應滑鼠拖球)
      dragBall.active=true; dragBall.id=e.pointerId;
      dragBall.lastX=dragBall.x=e.clientX; dragBall.lastY=dragBall.y=e.clientY;
      try{el.setPointerCapture(e.pointerId);}catch(err){}
      const mv=ev=>{ if(ev.pointerId===dragBall.id){ dragBall.x=ev.clientX; dragBall.y=ev.clientY; } };
      const en=ev=>{ if(ev.pointerId!==dragBall.id) return;
        dragBall.active=false; dragBall.id=null;
        el.removeEventListener('pointermove',mv); el.removeEventListener('pointerup',en);
        el.removeEventListener('pointercancel',en); };
      el.addEventListener('pointermove',mv); el.addEventListener('pointerup',en);
      el.addEventListener('pointercancel',en); return; }
    try{el.setPointerCapture(e.pointerId);}catch(err){}
    press('p'+e.pointerId); });
  const end=e=>{ if(opts&&opts.noMouse&&e.pointerType==='mouse') return;
    e.preventDefault(); release('p'+e.pointerId); };
  el.addEventListener('pointerup',end);
  el.addEventListener('pointercancel',end);
  // Step117 touch 雙路徑: 部分 Android/WebView pointer 事件遲到或被取消時 touch 仍感應;
  // 與 pointer 同一指各計一 key, down 只觸發一次, 兩路都放開才 up, 多點各自 identifier。
  el.addEventListener('touchstart',e=>{
    if(overlayOpen()) return;
    e.preventDefault();
    if(opts&&opts.drag&&G.hiddenTest&&!G.demo) return; // 拖球走 pointer 路徑
    for(const t of e.changedTouches) press('t'+t.identifier);
  },{passive:false});
  const touchEnd=e=>{ e.preventDefault();
    for(const t of e.changedTouches) release('t'+t.identifier); };
  el.addEventListener('touchend',touchEnd,{passive:false});
  el.addEventListener('touchcancel',touchEnd,{passive:false});
}
bindTouch(document.getElementById('touchLeft'),()=>pressFlipper('L',true,'touchLeft'),()=>pressFlipper('L',false,'touchLeft'),{noMouse:true,drag:true});
bindTouch(document.getElementById('touchRight'),()=>pressFlipper('R',true,'touchRight'),()=>pressFlipper('R',false,'touchRight'),{noMouse:true,drag:true});
bindTouch(document.getElementById('btnPlunger'),()=>startCharge('touch'),()=>releaseCharge(false,'touch'));
bindTouch(document.getElementById('btnFlipL'),()=>pressFlipper('L',true,'btnFlipL'),()=>pressFlipper('L',false,'btnFlipL'));
bindTouch(document.getElementById('btnFlipR'),()=>pressFlipper('R',true,'btnFlipR'),()=>pressFlipper('R',false,'btnFlipR'));
bindTouch(document.getElementById('btnNudgeL'),()=>nudgeStart('left',2,1,'btnNudgeL'),()=>nudgeEnd('left','btnNudgeL'));
bindTouch(document.getElementById('btnNudgeR'),()=>nudgeStart('right',-2,1,'btnNudgeR'),()=>nudgeEnd('right','btnNudgeR'));
bindTouch(document.getElementById('btnNudgeB'),()=>nudgeStart('bottom',0,1,'btnNudgeB'),()=>nudgeEnd('bottom','btnNudgeB'));
document.addEventListener('contextmenu',e=>e.preventDefault()); // 鎖定右鍵選單
/* 手機解鎖音訊：Android Chrome 的觸控要在 pointerup/touchend/click 才算「使用者手勢」，
   pointerdown 不算；且擋板/撞針按鈕有 preventDefault，不會走到 canvas 或 btnNew，
   所以 audioUnlocked 永遠是 false → 完全沒聲音。改成全域捕捉任何一次手勢來解鎖。 */
['pointerdown','pointerup','touchstart','touchend','click','keydown'].forEach(ev=>
  window.addEventListener(ev,()=>unlockAudio(),{capture:true,passive:true})); // Step118 任一手勢解鎖+補啟音樂
window.addEventListener('pointerdown',e=>{ syncMouseButtons(e); // 先校正殘留來源再登記新鍵
  // 滑鼠 window 有效 (含 coarse touchZone 上 mouse 轉發，不吃掉)
  if(overlayOpen()) return; // overlay 擋滑鼠入口
  if(e.target&&e.target.closest&&e.target.closest('#toolbar,#overlay,button,select,input')) return;
  audioUnlocked=true; ensureAudio();
  if(e.pointerType==='touch') return; // 觸控走 touchZone
  e.preventDefault();
  canvas._mouseSides=canvas._mouseSides||{};
  if(e.button===0&&G.hiddenTest&&!G.demo){ // cheat_mode 左鍵拖球, 不打擋板 (winmain.cpp:954-962 noInput)
    dragBall.active=true; dragBall.id=e.pointerId;
    dragBall.lastX=dragBall.x=e.clientX; dragBall.lastY=dragBall.y=e.clientY;
    canvas._mouseSides[0]='drag'; return; }
  // 滑鼠左鍵=左擋板、右鍵=右擋板
  if(e.button===1){ startCharge('mouse'); canvas._mouseSides[1]='plunger'; return; } // 中鍵撞針
  if(e.button===3){ canvas._mouseSides[3]='nudgeL'; nudgeStart('left',2,1,'mouse3'); return; } // P9 側鍵登記
  if(e.button===4){ canvas._mouseSides[4]='nudgeR'; nudgeStart('right',-2,1,'mouse4'); return; }
  const side=e.button===2?'R':(e.button===0?'L':null);
  if(!side) return;
  canvas._mouseSides[e.button]=side; pressFlipper(side,true,'mouse'+e.button);
});
function mouseRelease(button){
  const sides=canvas._mouseSides||{}; const v=sides[button]; if(!v) return;
  delete sides[button];
  if(v==='drag'){ dragBall.active=false; dragBall.id=null; } // 放開恢復 (winmain mouse_down=0)
  else if(v==='plunger') releaseCharge(false,'mouse'); // P9 中鍵 releaseCharge
  else if(v==='nudgeL') nudgeEnd('left','mouse3');
  else if(v==='nudgeR') nudgeEnd('right','mouse4');
  else pressFlipper(v,false,'mouse'+button);
}
for(const ev of ['pointerup','pointercancel'])
  window.addEventListener(ev,e=>{ if(e.pointerType==='touch') return; // Step117: 觸控放開不誤釋放滑鼠來源
    mouseRelease(e.button); syncMouseButtons(e); }); // window 放開; iframe 外放開靠 buttons 校正
// Step113 滑鼠擋板卡住修正: pointerup 在 iframe 外放開收不到 -> 以 e.buttons bitmask 校正
const MOUSE_BIT={0:1,1:4,2:2,3:8,4:16};
function syncMouseButtons(e){
  if(!e||e.pointerType==='touch'||typeof e.buttons!=='number') return;
  for(const btn of Object.keys(canvas._mouseSides||{}))
    if(!(e.buttons&(MOUSE_BIT[btn]||0))) mouseRelease(+btn); // bit 清除即釋放該鍵 (buttons=0 全釋放)
  // chord: 左鍵按住時按右鍵 Chromium 只送 contextmenu 不送 pointerdown (實測),
  // 以 buttons bit 補登記缺失的左右擋板 (工具列/overlay 上不登記)
  if(overlayOpen()) return;
  if(e.target&&e.target.closest&&e.target.closest('#toolbar,#overlay,button,select,input')) return;
  canvas._mouseSides=canvas._mouseSides||{};
  for(const [btn,side] of [[0,'L'],[2,'R']])
    if((e.buttons&MOUSE_BIT[btn])&&!canvas._mouseSides[btn]&&e.type!=='pointerdown'&&!(btn===0&&G.hiddenTest)){ // cheat 拖球中不補登記左擋板
      canvas._mouseSides[btn]=side; pressFlipper(side,true,'mouse'+btn); }
}
function releaseAllMouse(){ for(const btn of Object.keys(canvas._mouseSides||{})) mouseRelease(+btn); }
window.addEventListener('pointermove',e=>{ syncMouseButtons(e);
  if(dragBall.active&&e.pointerId===dragBall.id){ dragBall.x=e.clientX; dragBall.y=e.clientY; } },{passive:true});
window.addEventListener('blur',()=>{ releaseAllMouse(); dragBall.active=false; dragBall.id=null; });
document.addEventListener('contextmenu',e=>{ if(e.target&&e.target.closest&&e.target.closest('.touchZone,#touchBar')) return; // Step117: 手機長按台面不釋放
  // 右鍵選單: buttons 校正+chord 補登記, 全清才全釋放
  if(typeof e.buttons==='number'&&e.buttons) syncMouseButtons(e); else releaseAllMouse(); });

/* ---------- Step115 密技選單 (HTML 額外功能): 點選走同鍵盤路徑 ---------- */
function sendCheatKeys(str,sub){ // 逐字 dispatch keydown/keyup, 同說明頁密技按鈕; sub=子鍵派送 (可觸發 y/g/o)
  if(sub)_cheatSubDispatch++; else _cheatStringDispatch++;
  try{ for(const ch of str){ const code=ch===' '?'Space':ch==='1'?'Digit1':'Key'+ch.toUpperCase();
    document.dispatchEvent(new KeyboardEvent('keydown',{code,key:ch,bubbles:true}));
    document.dispatchEvent(new KeyboardEvent('keyup',{code,key:ch,bubbles:true})); } }
  finally{ if(sub)_cheatSubDispatch--; else _cheatStringDispatch--; } }
function sendCheatKey(code){ _cheatSubDispatch++; // F12/F10 子鍵派送
  try{ document.dispatchEvent(new KeyboardEvent('keydown',{code,key:code,bubbles:true}));
    document.dispatchEvent(new KeyboardEvent('keyup',{code,key:code,bubbles:true})); }
  finally{ _cheatSubDispatch--; } }
const CHEAT_MENU_ITEMS=[
  {head:'字串密技'},
  {label:'hidden test（拖球）',send:'hidden test',state:()=>G.hiddenTest},
  {label:'gmax（重力井）',send:'gmax',state:()=>G.gravityOn},
  {label:'1max（加一球）',send:'1max'},
  {label:'bmax（無限球）',send:'bmax',state:()=>G.infiniteBalls},
  {label:'rmax（晉升一階）',send:'rmax'},
  {label:'easy mode（簡單模式）',send:'easy mode',state:()=>G.easyMode},
  {label:'quote（語錄）',send:'quote',note:()=>G.ftMode?'':'FT 限定'},
  {label:'credits（製作名單）',send:'credits',note:()=>G.ftMode?'':'FT 限定'},
  {head:'hidden test 子鍵（需先開啟）'},
  {label:'b（加一顆球）',send:'b',sub:true},
  {label:'h（高分 10 億）',send:'h',sub:true},
  {label:'r（晉升一階）',send:'r',sub:true},
  {label:'s（隨機加分）',send:'s',sub:true},
  {label:'i（燈全亮 1 秒）',send:'i',sub:true},
  {label:'j（燈全滅 1 秒）',send:'j',sub:true},
  {label:'y（FPS 顯示）',send:'y',sub:true,state:()=>dbg.fps},
  {label:'g（frame time 圖表）',send:'g',sub:true,state:()=>dbg.gr},
  {label:'o（調色盤）',send:'o',sub:true,state:()=>dbg.palette},
  {label:'F12（碰撞邊）',key:'F12',sub:true,state:()=>dbg.port},
  {label:'F10（single_step）',key:'F10',sub:true,state:()=>dbg.single},
];
function closeCheatMenu(){ const m=document.getElementById('cheatMenu');
  if(m) m.hidden=true;
  const b=document.getElementById('btnCheat'); if(b) b.setAttribute('aria-expanded','false'); }
function buildCheatMenu(){ const m=document.getElementById('cheatMenu'); if(!m) return;
  m.innerHTML='';
  for(const it of CHEAT_MENU_ITEMS){
    if(it.head){ const d=document.createElement('div'); d.className='cheatHead'; d.textContent=it.head; m.appendChild(d); continue; }
    const b=document.createElement('button'); b.type='button';
    const st=it.state?(it.state()?'● 開':'○ 關'):(it.note?it.note():'');
    if(it.sub&&!G.hiddenTest) b.className='off';
    b.innerHTML=`<span>${escHtml(it.label)}</span><span class="st${it.state&&it.state()?' on':''}">${escHtml(st)}</span>`;
    b.onclick=()=>{ if(it.sub&&!G.hiddenTest){ const msg=m.querySelector('.cheatMsg');
        if(msg) msg.textContent='先開啟 hidden test'; return; }
      closeCheatMenu();
      if(it.key) sendCheatKey(it.key); else sendCheatKeys(it.send,!!it.sub);
      focusCanvas(); };
    m.appendChild(b);
  }
  const msg=document.createElement('div'); msg.className='cheatMsg'; m.appendChild(msg);
}
{ const bc=document.getElementById('btnCheat');
  if(bc) bc.onclick=e=>{ e.stopPropagation();
    const m=document.getElementById('cheatMenu'); if(!m) return;
    if(m.hidden){ buildCheatMenu(); m.hidden=false; bc.setAttribute('aria-expanded','true'); }
    else closeCheatMenu(); };
  document.addEventListener('pointerdown',e=>{ const w=document.getElementById('cheatWrap');
    if(w&&e.target&&!w.contains(e.target)) closeCheatMenu(); },true);
}

/* ---------- 工具列 ---------- */
function rebuildHeldSources(){ // 按住輸入跨狀態重建 sources
  if(!G||G.paused||G.demo) return;
  if(keysDown.has(KEYMAP.left)) pressFlipper('L',true,'key');
  if(keysDown.has(KEYMAP.right)) pressFlipper('R',true,'key');
  if(keysDown.has(KEYMAP.plunger)) startCharge();
  if(keysDown.has(KEYMAP.nudgeL)) nudgeStart('left',2,1,'key');
  if(keysDown.has(KEYMAP.nudgeR)) nudgeStart('right',-2,1,'key');
  if(keysDown.has(KEYMAP.nudgeB)) nudgeStart('bottom',0,1,'key');
}
function showExitConfirm(){ // Exit (Esc/手把 Back) 確認 (options.cpp Exit binding)
  const was=G.paused; if(!was) togglePause();
  showOverlay('<h2>離開遊戲？</h2><p>確定要結束目前遊戲嗎？</p>'+
    '<p><button id="btnExitYes" type="button">確定離開</button> '+
    '<button id="btnExitNo" type="button">取消</button></p>',
    ()=>{ if(!was&&G.paused) togglePause(); });
  const yes=document.getElementById('btnExitYes'), no=document.getElementById('btnExitNo');
  if(yes) yes.onclick=()=>{ const ov=document.getElementById('overlay'); if(ov)ov.hidden=true;
    overlayOnClose=null; G.demo=false; G.state='gameover'; G.endGameDone=true; G.balls=[];
    G.gameOverCarouselAt=0; G.gameOverScoresAt=0; clearMission(); setInfo('按 F2 開始新局',-1); };
  if(no) no.onclick=()=>{ const bc=document.getElementById('btnOverlayClose'); if(bc&&bc.onclick)bc.onclick(); };
}
function syncPauseBtns(){ const t=G.paused?'繼續':'暫停';
  const bp=document.getElementById('btnPause'); if(bp) bp.textContent=t+' (F3)';
  const bm=document.getElementById('btnPauseM'); if(bm) bm.textContent=t; } // Step120 手機上排暫停狀態同步
function togglePause(){
  if(!G) return;
  if(dbg.single){ dbg.single=false; _acc=0; if(!G.paused) return; } // F3 解 single_step (winmain pause->pause_continue)
  G.paused=!G.paused;
  if(G.paused){ clearInfo(); clearMission(); setInfo('遊戲暫停\n按 F3 繼續',-1); } // pb.cpp:494-495
  else { clearInfo(); clearMission();
    if(!G.demo) setInfo(G.state==='gameover'?'按 F2 開始新局':'繼續遊戲',G.state==='gameover'?-1:5);
    if(G.state==='gameover'){ G.gameOverCarouselAt=G.time; } // 恢復前進一項
    else if(G.state!=='feedwait'&&G.state!=='between') updateMissionMsg(); } // feedwait/between 不誤顯 Re-Fuel
  if(_master) _master.gain.value=G.paused?0:soundVol; // Sound::Deactivate
  if(audioCtx){ if(G.paused&&audioCtx.suspend) audioCtx.suspend().catch(()=>{});
    else if(!G.paused&&hasFocus&&audioCtx.resume) audioCtx.resume().catch(()=>{}); } // Step113 失焦中解除暫停不 resume, 等 focus (onFocusGain)
  if(G.paused) Music.stop();
  else { if(musicOn&&hasFocus) Music.start(); // Step113 失焦中不啟動音樂, onFocusGain 補啟
    // 暫停中按住的鍵恢復後補觸發
    rebuildHeldSources(); }
  syncPauseBtns();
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
  // Step113 暫停中開音樂立即生效 (options.cpp Toggle Music -> midi::music_play, 不看 single_step):
  // 立即 Music.start(); ctx 暫停 suspend 中排程凍結在曲首, 解除暫停即出聲且 togglePause 不重啟
  // (start 已 playing 直接返回)。關閉立即 stop。
  if(musicOn) Music.start(); else Music.stop();
}
function showHelp(onClose){
  const k=c=>escHtml(keyName(KEYMAP[c]));
  showOverlay(`<h2>3D 彈珠台 — 太空軍校生</h2>
  <table>
  <tr><td>左擋板</td><td><b>${k('left')}</b></td><td>右擋板</td><td><b>${k('right')}</b></td></tr>
  <tr><td>撞針</td><td><b>${k('plunger')}</b> 按住蓄力、放開發射</td><td>撞桌</td><td><b>${k('nudgeL')}</b> 左 / <b>${k('nudgeR')}</b> 右 / <b>${k('nudgeB')}</b> 底</td></tr>
  <tr><td>新局</td><td>F2</td><td>暫停</td><td>F3</td></tr>
  <tr><td>全螢幕</td><td>F4</td><td>音效開關</td><td>F5</td></tr>
  <tr><td>音樂開關</td><td>F6</td><td>改鍵</td><td>F8</td></tr>
  <tr><td>工具列顯示</td><td>F9</td><td>音樂/音效</td><td>M / S</td></tr>
  <tr><td>離開</td><td>Esc</td><td>演示</td><td>工具列</td></tr>
  </table>
  <h3>密技（HTML 額外功能，點按同鍵盤輸入）</h3>
  <p>字串密技：${['hidden test','gmax','1max','bmax','rmax','easy mode','quote','credits'].map(c=>`<button type="button" data-cheat="${c}">${c}</button>`).join(' ')}</p>
  <p>hidden test 子鍵（需先開啟 hidden test）：${['b','h','r','s','i','j'].map(c=>`<button type="button" data-cheatsub="${c}">${c}</button>`).join(' ')}
  ${[['y','FPS',dbg.fps],['g','frame time 圖表',dbg.gr],['o','調色盤',dbg.palette]].map(([c,label,on])=>`<button type="button" data-cheatsub="${c}">${c}（${label}）${on?'● 開':'○ 關'}</button>`).join(' ')}
  <span id="cheatMsg"></span></p>
  <p>hidden test 開啟後：滑鼠左鍵/觸控台面拖曳控制球、y FPS、g frame time 圖、o 調色盤、F12 碰撞邊、F10 single_step、F1 單步。quote/credits 僅 Full Tilt 模式。</p>
  <p>音效音量 <input id="volSound" type="range" min="0" max="100" value="${Math.round(soundVol*100)}">
     音樂音量 <input id="volMusic" type="range" min="0" max="100" value="${Math.round(musicVol*100)}"><br>
     重力手感 <input id="gravScale" type="range" min="80" max="180" value="${Math.round(gravScale*100)}">（預設 100=原版）</p>
  <p>手機：點台面左/右半邊打擋板，按住右下紅鈕蓄力發射。</p>
  <p><button id="btnResetSettings" type="button">還原所有設定</button></p>
  <p>玩法：打使命目標（左側三顆）依軍銜選定使命，再打發射坡道接受；完成使命得晉升進度，滿18點升一階。
  燃料水位耗盡會放棄使命，打頂圈目標/坡道燃料航道補充。撞桌太多次會 TILT（取消墜毀獎分與重發資格）。
  打單獨目標開啟蟲洞，對色進入得重玩球；鎖球與多球僅 Full Tilt 模式（鎖滿3顆進入多球）。F8 可改鍵。</p>
  <h3>關於</h3>
  <p>3D Pinball for Windows - Space Cadet<br>
  Original game by Cinematronics, Microsoft<br>
  Full Tilt! was created by Cinematronics for Maxis.</p>`,onClose);
  // 密技按鈕: 關 overlay 後逐字 dispatch keydown/keyup, 走同鍵盤路徑 (PushCheat 對應)
  const sendCheat=(str,sub)=>{ const bc=document.getElementById('btnOverlayClose');
    if(bc&&bc.onclick) bc.onclick();
    sendCheatKeys(str,sub); // Step118 字串/子鍵派送標記, gmax 的 g 不開圖表
    focusCanvas(); };
  document.querySelectorAll('[data-cheat]').forEach(b=>{ b.onclick=()=>sendCheat(b.dataset.cheat,false); });
  document.querySelectorAll('[data-cheatsub]').forEach(b=>{ b.onclick=()=>{
    if(!G.hiddenTest){ const m=document.getElementById('cheatMsg');
      if(m)m.textContent='（先開啟 hidden test）'; return; }
    sendCheat(b.dataset.cheatsub,true); }; });
  const vs=document.getElementById('volSound'), vm=document.getElementById('volMusic');
  if(vs) vs.oninput=()=>{ soundVol=vs.value/100; if(_master)_master.gain.value=G.paused?0:soundVol; saveSettings(); }; // 低項 滑桿檢查 paused
  if(vm) vm.oninput=()=>{ musicVol=vm.value/100; if(Music.bus)Music.bus.gain.value=musicVol; saveSettings(); };
  const gs=document.getElementById('gravScale');
  if(gs) gs.oninput=()=>{ gravScale=gs.value/100; saveSettings(); };
  const brs=document.getElementById('btnResetSettings');
  if(brs) brs.onclick=()=>{ // 還原所有設定: 音效/音樂/音量/重力/玩家數/工具列/FT/按鍵
    try{ localStorage.removeItem('pinball_settings'); localStorage.removeItem('pinball_keys'); }catch(e){}
    soundOn=true; musicOn=true; soundVol=0.8; musicVol=0.42; gravScale=1.0;
    savedPlayers=1; savedShowMenu=true; savedFT=false;
    KEYMAP={left:'KeyZ',right:'Slash',plunger:'Space',nudgeL:'KeyX',nudgeR:'Period',nudgeB:'ArrowUp'};
    if(G) G.ftMode=false;
    const sel=document.getElementById('selPlayers'); if(sel) sel.value='1';
    const bf=document.getElementById('btnFT'); if(bf) bf.textContent='Full Tilt 模式：關';
    document.getElementById('btnSound').textContent='音效：開';
    document.getElementById('btnMusic').textContent='音樂：開';
    applyShowMenu(); updateHint(); saveSettings(); showHelp(onClose); };
}
{ const bm=document.getElementById('btnMenu');
  if(bm) bm.onclick=()=>{ const tb=document.getElementById('toolbar');
    const visible=tb.classList.contains('open')&&tb.style.display!=='none';
    if(visible){ savedShowMenu=false; applyShowMenu(); }
    else { savedShowMenu=true; tb.style.display=''; tb.classList.add('open'); }
    saveSettings(); bm.blur(); }; } // ☰ 清 inline 同步 save, 不鎖死
document.getElementById('btnNew').onclick=()=>{ if(overlayOpen()) return; audioUnlocked=true; ensureAudio();
  if(G.state==='between'&&G.pendingNext==='gameover') gameOver();
  savedPlayers=parseInt(document.getElementById('selPlayers').value,10)||savedPlayers; saveSettings();
  requestNewGame(savedPlayers); };
document.getElementById('btnPause').onclick=()=>{ if(overlayOpen()) return; togglePause(); }; // F9
{ const bnM=document.getElementById('btnNewM'), bpM=document.getElementById('btnPauseM');
  if(bnM) bnM.onclick=e=>{ document.getElementById('btnNew').onclick(); e.currentTarget.blur(); };
  if(bpM) bpM.onclick=e=>{ document.getElementById('btnPause').onclick(); e.currentTarget.blur(); }; } // Step120 手機上排新局/暫停, blur 不搶擋板觸控
document.getElementById('btnFull').onclick=()=>{ if(!overlayOpen()) toggleFull(); };
document.getElementById('btnSound').onclick=()=>{ if(!overlayOpen()) toggleSound(); };
document.getElementById('btnSound').textContent='音效：'+(soundOn?'開':'關');
document.getElementById('btnMusic').textContent='音樂：'+(musicOn?'開':'關');
document.getElementById('btnMusic').onclick=()=>{ if(!overlayOpen()) toggleMusic(); };
{ const br=document.getElementById('btnRemap'); if(br) br.onclick=()=>{ if(!overlayOpen()) remapKeys(); }; }
document.getElementById('btnHelp').onclick=()=>{ if(overlayOpen()) return; const was=G.paused; if(!was) togglePause(); showHelp(()=>{ if(!was&&G.paused) togglePause(); }); };
const selPlayersEl=document.getElementById('selPlayers');
let _selInteract=false,_selChanged=false;
selPlayersEl.addEventListener('pointerdown',()=>{ _selInteract=true; _selChanged=false; });
selPlayersEl.addEventListener('keydown',e=>{ _selInteract=true;
  if(e.code==='Enter'){ const n=parseInt(selPlayersEl.value,10); saveSettings(); requestNewGame(n); } });
selPlayersEl.addEventListener('blur',()=>{ // 同值重選玩家數重開新局
  if(_selInteract&&!_selChanged&&!overlayOpen()){
    requestNewGame(parseInt(selPlayersEl.value,10)); }
  _selInteract=false; _selChanged=false; });
selPlayersEl.onchange=e=>{ _selChanged=true; if(overlayOpen()){ e.target.value=String(savedPlayers); e.target.blur(); return; } // overlay 被擋還原 select
  const n=parseInt(e.target.value,10); savedPlayers=n; saveSettings();
  if(G.state==='feedwait'&&G.time<(G.lightShowUntil||0)&&!G.demo) newGame(n);
  else requestNewGame(n); e.target.blur(); };
document.querySelectorAll('#toolbar button').forEach(b=>b.addEventListener('click',()=>b.blur()));
const btnScores=document.getElementById('btnScores');
if(btnScores) btnScores.onclick=()=>{ if(G.demo||overlayOpen()||document.getElementById('hsName')) return; // demo 高分鈕 disabled
  const was=G.paused; if(!was&&G.state!=='gameover') togglePause(); // between/feedwait 開高分亦暫停
  showHighScores(); const prev=overlayOnClose;
  overlayOnClose=()=>{ if(prev)prev(); if(!was&&G.paused) togglePause(); }; };
const btnFT=document.getElementById('btnFT');
if(btnFT) btnFT.onclick=e=>{ if(overlayOpen()) return; G.ftMode=!G.ftMode;
  if(G.ftMode){ P().jackpotPool=Math.max(P().jackpotPool,500000); // 墊當前玩家
    setMusicTrack(G.multiball?3:(P().activeState?2:1),true); } // 多球中開 FT 切 Track3
  else { for(const pl of G.players){ pl.lockCount=0; pl.jackpotPool=Math.min(pl.jackpotPool,5000000); } // 關 FT pool cap 5M
    G.balls=G.balls.filter(b=>!b.locked);
    G.multiball=G.balls.filter(b=>!b.locked).length>1; // 重算 multiball 殘留
    G._mbLiteCount=G.multiball?Math.min(3,G.balls.filter(b=>!b.locked).length):0;
    if(G.state==='feedwait'&&G.pendingSpawn==='ftlock'){ G.pendingSpawn=null;
      if(!G.balls.length) scheduleFeed(0,null); else G.state='playing'; } // 關FT取消鎖球 pendingSpawn
    setMusicTrack(1,true); }
  savedFT=G.ftMode; saveSettings();
  btnFT.textContent='Full Tilt 模式：'+(G.ftMode?'開':'關'); e.currentTarget.blur(); };
function stopDemo(){ if(!G.demo) return;
  G.demo=false; G.state='gameover'; G.gameOver=true; G.gameOverAt=G.time; G.balls=[];
  G.endGameDone=true; G.gameOverCarouselAt=0; G.gameOverScoresAt=0; G.carouselStep=null; // demo 關閉清排程
  G.charging=false; G.plungerCharge=0; G._plungerHeld=false; G.demoChargeAt=0;
  if(G._plungerSources) G._plungerSources.clear();
  if(G.paused){ G.paused=false; if(_master)_master.gain.value=soundVol;
    if(audioCtx&&audioCtx.resume) audioCtx.resume().catch(()=>{});
    if(musicOn) Music.start(); }
  for(const f of flippers){ f.pressed=false; f.sources=new Set(); }
  const bp2=document.getElementById('btnPause'); if(bp2) bp2.textContent='暫停 (F3)'; const bp2m=document.getElementById('btnPauseM'); if(bp2m) bp2m.textContent='暫停';
  const bs=document.getElementById('btnScores'); if(bs) bs.disabled=false;
  clearMission(); setInfo('按 F2 開始新局',-1); } // pb.cpp:243-256
function startDemo(){ newGame(savedPlayers); G.demo=true;
  const bs=document.getElementById('btnScores'); if(bs) bs.disabled=true; }
const btnDemo=document.getElementById('btnDemo');
if(btnDemo) btnDemo.onclick=()=>{ if(overlayOpen()) return; ensureAudio();
  if(G.demo){ stopDemo(); return; }
  if(G.state==='gameover'&&G.gameOverScoresAt){ // 3秒窗口按演示先同步結算高分
    G.gameOverScoresAt=0; gameOverScores();
    if(overlayOpen()){ G.pendingDemo=true; return; } }
  if(G.state==='between'&&G.pendingNext==='gameover'){ gameOver();
    if(G.gameOverScoresAt){ G.gameOverScoresAt=0; gameOverScores();
      if(overlayOpen()){ G.pendingDemo=true; return; } } }
  startDemo(); };

/* ---------- 主迴圈 ---------- */
{ const sel=document.getElementById('selPlayers'); if(sel) sel.value=String(savedPlayers); }
applyShowMenu();
updateHint();
newGame(savedPlayers,true); // 首次進頁立即開局，不用按新局; savedFT 已在 newGame 內套用 (見 keepFT)
if(savedFT){ const bf=document.getElementById('btnFT'); if(bf) bf.textContent='Full Tilt 模式：開'; } // 只同步按鈕文字, ftMode/pool/軌道已由首局 newGame 套用
let lastTs=performance.now(), _acc=0;
const padPrev={};
if(typeof setInterval==='function') setInterval(()=>{
  const pads=navigator.getGamepads?[...navigator.getGamepads()].filter(x=>x&&x.connected):[]; // F12 遍歷所有手把
  const b=i=>hasFocus&&!document.hidden&&pads.some(gp=>!!(gp.buttons[i]&&gp.buttons[i].pressed)); // hasFocus 閘門: 失焦 v 全 false 釋放並清 padPrev
  const edge=(k,v,down,up,allowOverlay)=>{ if(v&&!padPrev[k]){ if(allowOverlay||!overlayOpen()) down&&down(); } // F9
    if(!v&&padPrev[k])up&&up(); padPrev[k]=v; }; // F12 斷線時 v 全 false，釋放按住的擋板/撞針/撞桌
  edge('lb',b(4),()=>pressFlipper('L',true,'pad'),()=>pressFlipper('L',false,'pad'));
  edge('rb',b(5),()=>pressFlipper('R',true,'pad'),()=>pressFlipper('R',false,'pad'));
  edge('a',b(0),()=>startCharge('pad'),()=>releaseCharge(false,'pad'));
  edge('dl',b(14),()=>nudgeStart('left',2,1,'pad'),()=>nudgeEnd('left','pad'));
  edge('dr',b(15),()=>nudgeStart('right',-2,1,'pad'),()=>nudgeEnd('right','pad'));
  edge('du',b(12),()=>nudgeStart('bottom',0,1,'pad'),()=>nudgeEnd('bottom','pad'));
  edge('st',b(9),()=>{ if(!(overlayOpen()&&G.paused)) togglePause(); },null,true); // overlay 期間 Start 同 F3
  edge('back',b(8),()=>{ if(overlayOpen()){ const bc=document.getElementById('btnOverlayClose');
      if(bc&&bc.onclick)bc.onclick(); else document.getElementById('overlay').hidden=true; }
    else showExitConfirm(); },null,true); // 手把 Back=Esc/Exit 確認，overlay 期間同 Esc 關閉
},16);
function frame(ts){
  requestAnimationFrame(frame); // 先排下一幀，例外不凍結
  if(!lastTs) lastTs=ts;
  const dt=(ts-lastTs)/1000; lastTs=ts; // lastTs 模組變數
  _fpsStat.frames++;
  if(dbg.gr&&dt>0){ _grData.push(Math.min(dt*1000,1000/60)); if(_grData.length>600)_grData.shift(); }
  if(dbg.fps){ if(!_fpsStat.prev)_fpsStat.prev=ts;
    if(ts-_fpsStat.prev>1000){ const el=(ts-_fpsStat.prev)/1000;
      _fpsStat.text=`Updates/sec = ${(_fpsStat.updates/el).toFixed(2).padStart(5,'0')} Frames/sec = ${(_fpsStat.frames/el).toFixed(2).padStart(5,'0')} `;
      document.title=_fpsStat.text; // winmain DispFrameRate 寫視窗標題
      _fpsStat.frames=0; _fpsStat.updates=0; _fpsStat.prev=ts; } }
  if(hasFocus&&!document.hidden){ // 失焦凍結 update (winmain has_focus)
    dragBallStep(); // cheat 拖球每幀 ballset (winmain.cpp:334-352, single_step 亦然)
    if(dbg.single){ _acc=0; } // F10 single_step: 不自動 frame, F1 單步 frame(10)
    else { _acc+=dt; let steps=0; const _pt=performance.now();
      while(_acc>=1/120&&steps<2){ update(1/120); _acc-=1/120; steps++; _fpsStat.updates++; } // 固定 120UPS、單幀最多補 2 步
      _perf.upd+=performance.now()-_pt;
      if(_acc>=1/120) _acc=0; } // hitch 丟棄時間 (winmain.cpp:441 frameDuration 上限 2*target)
  } else _acc=0;
  const _rt=performance.now(); render(); _perf.ren+=performance.now()-_rt; _perf.frames++;
}
requestAnimationFrame(frame);
window.__pinball={get G(){return G;},newGame,requestNewGame,launchBall,nudge,nudgeStart,nudgeEnd,
  pressFlipper,startCharge,releaseCharge,update,world,handleSensor,handleHit,missionEvent,
  acceptMission,completeMission,targetGroupComplete,rampControl,hyperspaceKickout,onDrain,
  computeLights,flashLight,cancelFlash,setMusicTrack,Music,flippers,P,addScore,collect,
  togglePause,showOverlay,overlayOpen,gameOver,gameOverScores,showHighScores,spawnBallInPlunger,setInfo,setMission,currentInfo,currentMission,clearInfo,clearMission,
  get audioCtx(){return audioCtx;},get audioUnlocked(){return audioUnlocked;},get hasFocus(){return hasFocus;},unlockAudio,playSound,fitCanvas,
  perf:_perf,scheduleFeed,acceptAward,resetBallState,syncWorldFlags,stopDemo,startDemo,showCredits,showQuote,keyName,updateHint,showExitConfirm,dbg,dragBall,ballset,showHelp};
}
