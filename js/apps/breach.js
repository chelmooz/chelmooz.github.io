/**
 * Breach Protocol — reconstruction du mini-jeu NETTECH.
 * Contrat Web-OS conservé : createBreachApp(env), getBreachState(), breachApi.
 */
export const breachState = { status:"idle", difficulty:"NORMAL", score:0, timeRemaining:35, buffer:[], targets:[], completedTargets:[], selectedCell:null, lastDirection:"row", focusRow:0, focusCol:0 };
export function getBreachState(){ return {...breachState, buffer:[...breachState.buffer], targets:breachState.targets.map(x=>({...x,sequence:[...x.sequence]})), completedTargets:[...breachState.completedTargets], selectedCell:breachState.selectedCell&&{...breachState.selectedCell}}; }

const CODES=["BD","1C","55","E9","7A","3F","A2","9C"];

const DIFFICULTIES = {
  EASY: {
    name: "EASY",
    matrixSize: 5,
    capacity: 6,
    time: 45,
    targets: [
      ["BD","1C"],
      ["1C","55"]
    ],
    matrix: [
      ["55","BD","1C","E9","55"],
      ["E9","1C","55","BD","7A"],
      ["BD","1C","E9","55","1C"],
      ["55","E9","BD","1C","7A"],
      ["1C","55","7A","BD","E9"]
    ]
  },
  NORMAL: {
    name: "NORMAL",
    matrixSize: 6,
    capacity: 7,
    time: 35,
    targets: [
      ["BD","1C"],
      ["1C","55","1C"],
      ["55","BD","1C"]
    ],
    matrix: [
      ["55","BD","1C","E9","55","7A"],
      ["E9","1C","55","BD","7A","1C"],
      ["BD","1C","E9","55","1C","BD"],
      ["55","E9","BD","1C","7A","55"],
      ["1C","55","7A","BD","E9","1C"],
      ["E9","BD","55","1C","55","7A"]
    ]
  },
  HARD: {
    name: "HARD",
    matrixSize: 7,
    capacity: 8,
    time: 25,
    targets: [
      ["BD","1C","55"],
      ["1C","55","1C","E9"],
      ["55","BD","1C","7A"],
      ["E9","1C","55","BD"]
    ],
    matrix: [
      ["55","BD","1C","E9","55","7A","3F"],
      ["E9","1C","55","BD","7A","1C","A2"],
      ["BD","1C","E9","55","1C","BD","9C"],
      ["55","E9","BD","1C","7A","55","3F"],
      ["1C","55","7A","BD","E9","1C","A2"],
      ["E9","BD","55","1C","55","7A","9C"],
      ["3F","A2","9C","3F","A2","9C","3F"]
    ]
  }
};

const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

export function createBreachApp(env){
  const {t,icon,Audio,store}=env; 
  let body=null, difficulty="NORMAL", matrix=[], targets=[], path=[], buffer=[], direction="row", time=35, score=0, status="idle", interval=0, selected=null, api=null, focusRow=0, focusCol=0, keyHandler=null;
  
  function getCfg(){
    return DIFFICULTIES[difficulty];
  }
  
  function fresh(){
    const cfg = getCfg();
    matrix = cfg.matrix.map(r=>[...r]);
    targets = cfg.targets.map((sequence,i)=>({sequence:[...sequence],completed:false,index:i}));
    path=[]; buffer=[]; direction="row"; time=cfg.time; score=0; selected=null; status="idle"; focusRow=0; focusCol=0;
    clearInterval(interval); interval=0; sync(); 
  }
  
  function sync(){ 
    const cfg = getCfg();
    Object.assign(breachState,{status,difficulty,score,timeRemaining:Math.max(0,Math.ceil(time)),buffer:[...buffer],targets:targets.map(x=>({...x,sequence:[...x.sequence]})),completedTargets:targets.filter(x=>x.completed).map(x=>x.index),selectedCell:selected&&{...selected},lastDirection:direction, focusRow, focusCol}); 
  }
  
  function startNewGame(){
    fresh();
    status="running";
    interval=setInterval(()=>{time=Math.max(0,time-.1); if(time<=0) end(false); sync(); paintHud();},100);
    sync(); paint();
    if(body) body.querySelector("#bp-grid")?.focus();
  }
  
  function resumeGame(){
    if(status!=="paused") return;
    status="running";
    interval=setInterval(()=>{time=Math.max(0,time-.1); if(time<=0) end(false); sync(); paintHud();},100);
    sync(); paint();
    if(body) body.querySelector("#bp-grid")?.focus();
  }
  
  function end(win){
    clearInterval(interval); interval=0; status=win?"won":"lost";
    if(win){ score+=Math.ceil(time)*10; try{store.set("breachBest",Math.max(Number(store.get("breachBest",0))||0,score));}catch{} }
    sync(); paint();
  }
  
  function select(r,c){
    const cfg = getCfg();
    if(status!=="running" || buffer.length>=cfg.capacity || path.some(p=>p[0]===r&&p[1]===c)) return;
    path.push([r,c]); buffer.push(matrix[r][c]); selected={r,c}; direction=direction==="row"?"col":"row";
    targets.forEach(x=>{if(!x.completed && contains(buffer,x.sequence)){x.completed=true; score+=100*x.sequence.length;}});
    sync(); paint(); 
    if(targets.every(x=>x.completed)) end(true); 
    else if(buffer.length>=cfg.capacity) end(false);
    else { focusRow=r; focusCol=c; }
  }
  
  function contains(a,b){ return b.some((_,i)=>b.every((v,j)=>a[i+j]===v)); }
  
  function moveFocus(dr, dc){
    if(status!=="running") return;
    const cfg = getCfg();
    const size = cfg.matrixSize;
    let nr = focusRow + dr;
    let nc = focusCol + dc;
    if(nr<0) nr=0; if(nr>=size) nr=size-1;
    if(nc<0) nc=0; if(nc>=size) nc=size-1;
    
    const valid = (path.length===0 ? nr===0 : direction==="row" ? nr===path[path.length-1][0] : nc===path[path.length-1][1]) 
      && !path.some(p=>p[0]===nr && p[1]===nc);
    
    if(valid){
      focusRow = nr; focusCol = nc;
      const grid = body?.querySelector("#bp-grid");
      const btn = grid?.querySelector(`[data-row="${focusRow}"][data-col="${focusCol}"]`);
      if(btn) btn.focus();
    }
    sync(); paint();
  }
  
  function selectFocus(){
    if(status!=="running") return;
    select(focusRow, focusCol);
  }
  
  function handleKey(e){
    const k = e.key;
    if(k==="Escape"){
      e.preventDefault();
      if(status==="running") pause();
      else if(status==="paused") resumeGame();
      return;
    }
    if(status!=="running") return;
    if(k==="ArrowUp"){ e.preventDefault(); moveFocus(-1,0); }
    else if(k==="ArrowDown"){ e.preventDefault(); moveFocus(1,0); }
    else if(k==="ArrowLeft"){ e.preventDefault(); moveFocus(0,-1); }
    else if(k==="ArrowRight"){ e.preventDefault(); moveFocus(0,1); }
    else if(k==="Enter" || k===" "){ e.preventDefault(); selectFocus(); }
  }
  
  function contains(a,b){ return b.some((_,i)=>b.every((v,j)=>a[i+j]===v)); }
  
  function paintHud(){
    if(!body) return; 
    const cfg = getCfg();
    const timer=body.querySelector("#bp-timer"); if(timer) timer.textContent=time.toFixed(1);
    const sc=body.querySelector("#bp-score"); if(sc) sc.textContent=String(score);
    const buf=body.querySelector("#bp-buffer"); if(buf) buf.innerHTML=Array.from({length:cfg.capacity},(_,i)=>`<span class="bp-slot ${buffer[i]?"filled":""}">${buffer[i]||"··"}</span>`).join("");
    const tg=body.querySelector("#bp-targets"); if(tg) tg.innerHTML=targets.map(x=>`<div class="bp-target ${x.completed?"done":""}"><span class="bp-seq">${x.sequence.join("  ")}</span><b>${x.completed?"INSTALLÉ":"EN ATTENTE"}</b></div>`).join("");
    const overlay=body.querySelector("#bp-overlay"); 
    if(overlay){ 
      overlay.hidden=status==="running"; 
      if(status==="paused"){
        overlay.querySelector("h3").textContent="PAUSE";
        overlay.querySelector("p").textContent="Partie en pause. Appuyez sur Échap ou cliquez pour reprendre.";
        overlay.querySelector("button").textContent="REPRENDRE";
      } else {
        overlay.querySelector("h3").textContent=status==="won"?"DAEMONS INSTALLÉS":status==="lost"?"ÉCHEC DE L'INTRUSION":"INTERFACE DE PROTOCOLE DE PIRATAGE";
        overlay.querySelector("p").textContent=status==="won"?"Tous les daemons ont été chargés.":status==="lost"?"Temps écoulé ou mémoire tampon saturée.":"Sélectionnez un code sur la première ligne, puis alternez colonne et ligne.";
        overlay.querySelector("button").textContent=status==="idle"?"INITIALISER LE PIRATAGE":"RECOMMENCER";
      }
    }
  }
  
  function paint(){
    if(!body) return;
    const cfg = getCfg();
    const grid = body.querySelector("#bp-grid");
    if(!grid) return;
    grid.innerHTML="";
    matrix.forEach((row,r)=>row.forEach((code,c)=>{
      const b=document.createElement("button");
      b.className="bp-code";
      b.textContent=code;
      b.type="button";
      b.dataset.row=r; b.dataset.col=c;
      b.tabIndex = -1;
      
      const chosen=path.findIndex(p=>p[0]===r&&p[1]===c);
      if(chosen>=0){ b.classList.add("selected"); b.dataset.order=String(chosen+1); }
      
      const isFocus = (r===focusRow && c===focusCol);
      if(isFocus) b.classList.add("focused");
      
      const valid = status==="running" && (path.length===0 ? r===0 : direction==="row" ? r===path[path.length-1][0] : c===path[path.length-1][1]) && chosen<0;
      if(valid) b.classList.add("valid");
      b.disabled = !valid;
      b.addEventListener("click",()=>select(r,c));
      grid.appendChild(b);
    }));
    paintHud();
    if(grid && status==="running"){
      const btn = grid.querySelector(`[data-row="${focusRow}"][data-col="${focusCol}"]`);
      if(btn) btn.focus();
    }
  }
  
  function pause(){
    if(status!=="running") return;
    status="paused";
    clearInterval(interval); interval=0;
    sync(); paintHud();
  }
  
  function setDifficulty(d){
    if(!DIFFICULTIES[d]) return;
    difficulty = d;
    fresh();
    paint();
    const diffEl = body?.querySelector(".bp-difficulty .val");
    if(diffEl) diffEl.textContent = t("breachDiff" + difficulty);
  }
  
  function render(el){
    body=el; fresh();
    body.innerHTML=`<section class="bp-game">
      <header class="bp-top">
        <div class="bp-brand">NET<span>TECH</span><small>BREACH PROTOCOL // v2.07</small></div>
        <div class="bp-clock"><label>TEMPS DE PIRATAGE RESTANT</label><strong id="bp-timer">35.0</strong><i></i></div>
        <div class="bp-difficulty"><label>DIFFICULTÉ</label>
          <select id="bp-difficulty" aria-label="${esc(t("breachDifficulty"))}">
            <option value="EASY">${esc(t("breachDiffEasy"))}</option>
            <option value="NORMAL" selected>${esc(t("breachDiffNormal"))}</option>
            <option value="HARD">${esc(t("breachDiffHard"))}</option>
          </select>
        </div>
      </header>
      <div class="bp-layout">
        <section class="bp-matrix-panel">
          <h3>MATRICE DE CODE <small>HEX / ACCESS GRID</small></h3>
          <div id="bp-grid" class="bp-grid" tabindex="0" role="grid" aria-label="${esc(t("breachHint"))}"></div>
          <p class="bp-instruction">SÉLECTION INITIALE : LIGNE 01 · ALTERNANCE LIGNE / COLONNE</p>
        </section>
        <aside class="bp-target-panel">
          <h3>SÉQUENCES NÉCESSAIRES POUR CHARGER</h3>
          <div id="bp-targets"></div>
          <div class="bp-scoreline">SCORE <b id="bp-score">0</b></div>
        </aside>
      </div>
      <footer class="bp-footer"><span>FLÈCHES : NAVIGATION</span><span>ENTRÉE / ESPACE : SÉLECTIONNER</span><span>ESC : PAUSE</span></footer>
      <div id="bp-overlay" class="bp-overlay"><div class="bp-overlay-card"><small>NETTECH // CYBERDECK ACCESS</small><h3>INTERFACE DE PROTOCOLE DE PIRATAGE</h3><p>Sélectionnez un code sur la première ligne, puis alternez colonne et ligne.</p><button type="button" id="bp-start">INITIALISER LE PIRATAGE</button></div></div></section>`;
    
    body.querySelector("#bp-overlay button").addEventListener("click",()=>{
      if(status==="idle") startNewGame();
      else if(status==="paused") resumeGame();
      else if(status==="won" || status==="lost") startNewGame();
    });
    body.querySelector("#bp-difficulty").addEventListener("change",(e)=>setDifficulty(e.target.value));
    
    const grid = body.querySelector("#bp-grid");
    grid.addEventListener("keydown", handleKey);
    
    api={
      getState:getBreachState,
      newGame:()=>{fresh();paint();},
      selectCell:(r,c)=>select(r,c),
      pause:()=>{if(status==="running"){status="paused";clearInterval(interval);sync();paintHud();}},
      resume:()=>{if(status==="paused")resumeGame();},
      setDifficulty
    };
    
    paint();
    return ()=>{
      clearInterval(interval);
      if(grid) grid.removeEventListener("keydown", handleKey);
      body=null; api=null;
    };
  }
  
  return {icon:"breach",color:"linear-gradient(135deg,#d5ff3f,#72a51c)",w:760,h:650,render, getState:getBreachState};
}