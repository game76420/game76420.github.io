'use strict';
/* 《賭神2000》手機豎版大文字框（使用者追加適配，非原版畫面／非原版規則）
   使用者 2026-12-27 附豎版姓名輸入截圖追加：
   「底下幫我做相同對應的文字框給豎版」。
   本模組只在手機豎版（orientation:portrait，與既有 #touchBar／大撲克牌
   同條件）於原畫面＋大按鈕列下方，顯示與原畫面對應的大文字框：
   - 姓名輸入：大輸入框顯示目前姓名，點它叫出手機鍵盤輸入，
     與原面板姓名欄雙向同步（同步邏輯在 game.js showNameInput，
     本模組只負責呈現與把輸入事件交回，不自創任何規則）；
   - 對話／訊息／確認／清單／生辰／開場捲字：大字顯示同一段文字。
   桌機與橫版完全不顯示、不改變原畫面；大撲克牌與大按鈕保留，
   文字框排在按鈕列與大牌區之間，互不重疊。

   介面（game.js 掛鉤）：
     PortraitText.show(state)       設定畫面層文字框（姓名/對話/生辰…）
     PortraitText.overlay(state)    疊加層（訊息/確認/清單框），蓋住畫面層
     PortraitText.hideOverlay()     關疊加層，回復畫面層（如姓名框）
     PortraitText.clear()           換畫面時全清（clearScreen 呼叫）
     PortraitText.focusInput()      聚焦大輸入框叫出手機鍵盤（豎版才有）
   state：{kind:'name'|'text', title, text, value, sub, hint,
           maxLength, onInput(value), onSubmit()} */
(function(){
  let base=null,overlay=null,inputEl=null,composing=false;const overlayStack=[];
  let lastRendered=null; /* game19 C：同狀態 resize 不重建 DOM，捲動位置保留 */
  /* game19 C：大文字框提示不出現跳過對話/捲字字樣——含「忽略/跳過」
     的子句在呈現層去除（忽略鈕落點由 A 區決定，本層只改呈現文字） */
  function cleanHint(h){
    if(!h)return h;
    return String(h).split('，')
      .filter(p=>!/忽略|跳過/.test(p)).join('，');
  }

  function isPortrait(){
    return window.matchMedia('(orientation: portrait)').matches;
  }
  function current(){return overlay||base;}
  function render(){
    const box=document.getElementById('portraitText');
    if(!box)return;
    const st=current();
    if(!st||!isPortrait()){
      const was=document.body.classList.contains('pt-active');
      document.body.classList.remove('pt-active');
      box.innerHTML='';box.style.display='none';inputEl=null;lastRendered=null;
      if(was&&window.__fitStage)window.__fitStage(); /* game13 D：還原畫面高 */
      return;
    }
    const wasActive=document.body.classList.contains('pt-active');
    document.body.classList.add('pt-active');
    if(!wasActive&&window.__fitStage)window.__fitStage(); /* game13 D：畫面讓位給文字框+按鈕 */
    box.style.display='flex';
    /* game19 C：同一狀態物件重渲染（resize/網址列伸縮/旋轉回豎版前
       的 resize）保留既有 DOM 與框內捲動位置，不跳回開頭 */
    if(st===lastRendered&&box.firstChild)return;
    lastRendered=st;
    /* 姓名輸入中（聚焦/組字）不重建 DOM，避免手機鍵盤收起、游標跳動；
       只更新組字/候選副行，姓名值以輸入框為準（game 端已同步）。 */
    if(st.kind==='name'&&inputEl&&box.contains(inputEl)){
      if(document.activeElement!==inputEl&&!composing&&inputEl.value!==st.value)
        inputEl.value=st.value||'';
      const sub=box.querySelector('.pt-sub');
      if(sub)sub.textContent=st.sub||'';
      return;
    }
    box.innerHTML='';inputEl=null;
    const card=document.createElement('div');card.className='pt-box'+(st.compact?' pt-compact':'');
    if(st.title){
      const t=document.createElement('div');t.className='pt-title';
      t.textContent=st.title;card.appendChild(t);
    }
    if(st.kind==='name'){
      const inp=document.createElement('input');
      inp.id='ptInput';inp.className='pt-input';inp.type='text';
      inp.value=st.value||'';
      inp.placeholder=st.placeholder||'請輸入姓名';
      inp.maxLength=st.maxLength||9;
      inp.autocomplete='off';inp.autocapitalize='off';
      inp.setAttribute('autocorrect','off');
      inp.spellcheck=false;inp.setAttribute('enterkeyhint','done');
      inp.setAttribute('aria-describedby','ptSub');
      inp.setAttribute('aria-label',st.title||'姓名輸入');
      inp.addEventListener('compositionstart',()=>{composing=true;});
      inp.addEventListener('compositionend',()=>{
        composing=false;
        const cur=current();
        if(cur&&cur.onInput)cur.onInput(inp.value);
      });
      inp.addEventListener('input',()=>{
        if(composing)return; /* 注音組字中不回寫，組字完成才同步 */
        const cur=current();
        if(cur&&cur.onInput)cur.onInput(inp.value);
      });
      inp.addEventListener('keydown',e=>{
        if(e.key==='Enter'){
          e.preventDefault();inp.blur();
          const cur=current();
          if(cur&&cur.onSubmit)cur.onSubmit();
        }
        e.stopPropagation(); /* 不讓遊戲鍵盤處理（注音查字）吃到輸入框按鍵 */
      });
      card.appendChild(inp);inputEl=inp;
      const sub=document.createElement('div');sub.className='pt-sub';sub.id='ptSub';
      sub.textContent=st.sub||'';card.appendChild(sub);
    }else{
      const tx=document.createElement('div');tx.className='pt-text';
      tx.textContent=String(st.text||'');
      /* game19 C：對話/訊息文字供螢幕閱讀器即時朗讀 */
      tx.setAttribute('role','status');tx.setAttribute('aria-live','polite');
      tx.setAttribute('aria-atomic','true');
      card.appendChild(tx);
      /* game19 C：可捲動時底部金色漸層提示還有下文，捲到底消失 */
      tx.addEventListener('scroll',()=>{
        tx.classList.toggle('pt-at-end',
          tx.scrollTop+tx.clientHeight>=tx.scrollHeight-2);
      },{passive:true});
      requestAnimationFrame(()=>{
        tx.scrollTop=st.scroll==='bottom'?tx.scrollHeight:0; /* 從頭讀，清單/確認不藏開頭 */
        /* game16 D：單行短文不顯示假捲軸（問答題目右側金色捲軸條） */
        if(tx.scrollHeight<=tx.clientHeight+2)tx.style.overflowY='hidden';
        else tx.classList.add('pt-scrollable');
        tx.classList.toggle('pt-at-end',
          tx.scrollTop+tx.clientHeight>=tx.scrollHeight-2);
      });
    }
    const hint=cleanHint(st.hint);
    if(hint){
      const h=document.createElement('div');h.className='pt-hint';
      h.textContent=hint;card.appendChild(h);
    }
    box.appendChild(card);
    if(window.__fitTouch)window.__fitTouch();
  }
  window.PortraitText={
    show:function(st){base=st;render();},
    overlay:function(st){if(overlay)overlayStack.push(overlay);overlay=st;render();},
    hideOverlay:function(){if(overlay){overlay=overlayStack.pop()||null;render();}}, /* 疊框關閉回復下層框文字，不直接清掉 */
    clear:function(){base=null;overlay=null;overlayStack.length=0;render();},
    focusInput:function(){
      if(!isPortrait()||!inputEl)return false;
      inputEl.focus();
      try{inputEl.setSelectionRange(inputEl.value.length,inputEl.value.length);}catch(e){}
      return true;
    },
    refresh:function(){render();}
  };
  addEventListener('resize',render);
  addEventListener('orientationchange',()=>setTimeout(render,60));
})();
