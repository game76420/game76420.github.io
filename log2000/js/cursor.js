'use strict';
/* 《賭神2000》game11 游標修正（呈現層，非遊戲規則）：
   game10 只在 #canvas/button.hot 用 CSS cursor:url(../image/BMP/cursor_arrow.png)，
   游標完全依賴相對路徑圖片在 Muse 空間 iframe 的載入；路徑被改寫/載入失敗時
   沒有任何 DOM 備援，使用者回報「游標都跑不出來」。
   本模組改用原版黃色箭頭（Cursor 第0格 cursor_arrow.png，內嵌 data URI，
   不依賴任何路徑）做 DOM 元素跟隨滑鼠：
   - 圖片確認載入成功後才隱藏系統游標（body.cursor-custom），載入失敗永遠保留系統游標；
   - 滑鼠移出文件/iframe、視窗失焦、頁面隱藏時立刻移除元素並還原系統游標，不被鎖；
   - 觸控（pointerType=touch）永遠不顯示假游標、不隱藏系統游標；
   - 移到文字輸入框時讓出系統 I 型游標（姓名輸入 caret 閃爍不受影響）；
   - 熱區/按鈕 hover 時箭頭提亮（原版同圖，僅呈現提示）。
   無 pointer lock、無全域 cursor:none（僅自訂游標可見期間）。 */
(function(){
  var img=document.createElement('img');
  img.id='gameCursor';img.alt='';img.draggable=false;
  img.setAttribute('aria-hidden','true');
  img.src='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAACFElEQVR4nO2UO2hTURjHf+fc24paBSFSCVIQB7V1EKxCdBHRxUfBohYEF6cOdddJcDJ0VRAnpwzFCg1Y6GMsBCIu4gMEl5aqeTQmuTeP3tx7PocLQdSKQ246mP904Ptz/r/vOw/47yXBpEgwKduVrwGEMubbzW2B0PMvNsJVrIa8vdh1CC2rBRAHADnmUMskugqhXaVpvC6BhJPYOSrUl091DUKXii6q5gOgrFIIcb5Cfu54VyB0JTAUnRZf01XSI7oNsf+qx/rscOQQ2rib1N0mTt0wZnzSIxoAMS7xaz4fZwYjhdDlqodpVHEaPjguY6k6T4fcNsSRcYsPz+KRQehGq8xawcf3HD5bCi57v5mO3oHM42gmYTfr4b7VitC/6YNt0Wz5gM29k6228dGbPjIMSmIqpzoK4LYsSm6A3mPwJoVsUbj7wEblv3DobIzdlqFvwObVw00OH9zRyewQQOk82je8fDIAwPgtl+zzQRK34cSwRWKq2NGOf5VW5YDVqtUOn5gWNZfNQW6IlpuPMjsEyBM2OHqlwcS0tLtdWlzn9KUDLCatSJ+h3dyA5RVh4X3QDk/OigIjo2dyfC9G+xfZK59EQfDH4lJauHHdAgL5eTqdlN6qkJwV9a6gKXuGfbEtbdEBAOzyhIX5GBfOqcjuwl8B7qeMKpUKqP54FNkA2P9imkmtYe2N7hh66qmnnrZVPwAUbOTyYnFx4QAAAABJRU5ErkJggg==';
  var ready=false,failed=false,visible=false,lastX=null,lastY=null,lastType='mouse';
  var cachedSize=32,sizeDirty=true,refreshQueued=false;
  function markReady(){ if(img.naturalWidth>0){ready=true;} }
  img.addEventListener('load',markReady);
  /* game19 C：先解碼箭頭圖，首次移動即顯示自訂游標不閃系統游標 */
  if(img.decode)img.decode().then(markReady).catch(function(){});
  img.addEventListener('error',function(){failed=true;hide();});
  if(img.complete)markReady();
  function hide(){
    visible=false;
    img.classList.remove('cursor-on');img.classList.remove('cursor-hover');
    if(document.body)document.body.classList.remove('cursor-custom');
  }
  function isTextTarget(t){
    return !!(t&&t.closest&&t.closest('input,textarea,select,[contenteditable="true"]'));
  }
  function isHotTarget(t){
    var h=t&&t.closest&&t.closest('button.hot,#touchBar button,.pc-card,button,a');
    return !!(h&&!h.disabled&&h.getAttribute('aria-disabled')!=='true');
  }
  function show(e){
    if(failed||!ready){hide();return;} /* 圖未載入/失敗：系統游標照常顯示 */
    if(isTextTarget(e.target)){hide();return;} /* 文字框用系統 I 型游標 */
    visible=true;
    /* 尺寸隨原畫面縮放（640x480 放大時游標等比放大，下限32上限56，
       空間小窗格也不小於原版32px）；熱點對齊原圖箭頭尖端 (1,2) 等比偏移。
       game19 C：縮放尺寸快取，pointermove 不再每次量 stage 版面 */
    if(sizeDirty){
      var st=document.getElementById('stage');
      var sc=st?st.getBoundingClientRect().width/640:1;
      cachedSize=Math.round(Math.min(56,Math.max(32,32*sc)));
      sizeDirty=false;
    }
    var size=cachedSize;
    img.style.width=size+'px';img.style.height=size+'px';
    img.style.transform='translate('+(e.clientX-size/32)+'px,'+(e.clientY-size/16)+'px)';
    img.classList.add('cursor-on');
    img.classList.toggle('cursor-hover',isHotTarget(e.target));
    document.body.classList.add('cursor-custom');
  }
  function onPointer(e){
    lastX=e.clientX;lastY=e.clientY;lastType=e.pointerType;
    if(e.pointerType==='touch'){hide();return;} /* 觸控不出現假游標 */
    show(e);
  }
  function refresh(){ /* 換畫面/縮放後滑鼠未動也要更新 hover 與尺寸 */
    sizeDirty=true;
    if(lastX==null||lastType==='touch'||!visible)return;
    var t=document.elementFromPoint(lastX,lastY);
    show({clientX:lastX,clientY:lastY,target:t});
  }
  function queueRefresh(){ /* game19 C：DOM 重建/捲動後 rAF 合併更新 */
    if(refreshQueued)return;refreshQueued=true;
    requestAnimationFrame(function(){refreshQueued=false;refresh();});
  }
  function mount(){
    if(!document.body)return;
    document.body.appendChild(img);
    document.addEventListener('pointermove',onPointer,{passive:true});
    document.addEventListener('pointerdown',onPointer,{passive:true});
    document.addEventListener('pointercancel',hide,{passive:true});
    /* 移出文件/iframe：還原系統游標，游標不被鎖在畫面內 */
    document.documentElement.addEventListener('pointerleave',hide);
    document.addEventListener('mouseout',function(e){
      if(!e.relatedTarget)hide();
    });
    window.addEventListener('blur',hide);
    window.addEventListener('focus',function(){ /* 回焦且滑鼠未動也還原游標 */
      if(lastX!=null&&lastType!=='touch')
        show({clientX:lastX,clientY:lastY,
          target:document.elementFromPoint(lastX,lastY)});});
    window.addEventListener('resize',refresh);
    /* game19 C：換畫面/大按鈕列重建/框內捲動後，滑鼠未動也更新
       hover 提亮與尺寸，不殘留上一畫面的熱區狀態 */
    if(window.MutationObserver){
      var mo=new MutationObserver(queueRefresh);
      ['canvas','touchBar'].forEach(function(id){
        var e=document.getElementById(id);
        if(e)mo.observe(e,{childList:true,subtree:true});
      });
    }
    document.addEventListener('scroll',queueRefresh,
      {passive:true,capture:true});
    document.addEventListener('visibilitychange',function(){
      if(document.hidden)hide();
      else if(lastX!=null&&lastType!=='touch') /* 回到前景且滑鼠未動也還原游標 */
        show({clientX:lastX,clientY:lastY,
          target:document.elementFromPoint(lastX,lastY)});
    });
    window.__gameCursor={el:img,refresh:refresh,
      isVisible:function(){return visible&&img.classList.contains('cursor-on');},
      isReady:function(){return ready&&!failed;},hide:hide};
  }
  if(document.body)mount();
  else document.addEventListener('DOMContentLoaded',mount);
})();
