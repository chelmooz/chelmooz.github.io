/**
 * Breach Protocol — mini-jeu NETTECH.
 * Contrat Web-OS : createBreachApp(env), getBreachState(), breachApi.
 */
export const breachState = { status:"idle", difficulty:"NORMAL", score:0, timeRemaining:35, buffer:[], targets:[], completedTargets:[], selectedCell:null, lastDirection:"row", focusRow:0, focusCol:0 };
export let breachApi = null;
export function getBreachState(){ return {...breachState, buffer:[...breachState.buffer], targets:breachState.targets.map(x=>({...x,sequence:[...x.sequence]})), completedTargets:[...breachState.completedTargets], selectedCell:breachState.selectedCell&&{...breachState.selectedCell}}; }

const CODES=["1C","55","BD","E9","7A"];
const DIFFICULTIES={
  EASY:{size:5,capacity:6,time:45,lengths:[2,2,3]},
  NORMAL:{size:6,capacity:7,time:35,lengths:[2,3,3]},
  HARD:{size:7,capacity:8,time:25,lengths:[3,4,4]}
};

const CSS=`
.bpx{--y:#d0ed57;--c:#5ee9f0;position:relative;height:100%;overflow:auto;box-sizing:border-box;padding:14px;background:#14121a;color:var(--y);font:13px/1.4 Rajdhani,"Arial Narrow",sans-serif}
.bpx .bp-top,.bpx .bp-layout{display:flex;flex-wrap:wrap;gap:14px;margin-bottom:12px;align-items:flex-start}
.bpx .box{border:1px solid var(--y)}
.bpx h3{margin:0;padding:4px 8px;font-size:13px;background:var(--y);color:#14121a}
.bpx .bp-clock{flex:1}
.bpx #bp-timer{font-size:22px;border:1px solid var(--y);padding:0 10px;margin-left:10px}
.bpx #bp-bar{height:3px;background:var(--y);margin-top:6px}
.bpx #bp-buffer{display:flex;gap:5px;padding:7px}
.bpx .bp-slot{width:24px;height:24px;display:grid;place-items:center;border:1px dashed #6d7a35}
.bpx .bp-slot.filled{border:1px solid var(--y)}
.bpx .bp-grid{display:grid;padding:8px;outline:none}
.bpx .bp-code{width:38px;height:32px;border:1px solid transparent;border-radius:0;background:none;color:var(--y);font:inherit;font-size:15px;padding:0}
.bpx .bp-code.valid{background:#2c2c3c;cursor:pointer}
.bpx .bp-code.selected{color:#555a45}
.bpx .bp-code.match{border-color:var(--y)}
.bpx .bp-code.focused.valid{border-color:var(--c);color:var(--c);box-shadow:0 0 8px var(--c),inset 0 0 6px var(--c)}
.bpx .bp-target-panel{flex:1;min-width:260px}
.bpx .bp-target{display:flex;justify-content:space-between;gap:8px;padding:8px}
.bpx .bp-seq span{display:inline-block;padding:0 4px;border:1px solid transparent;cursor:help}
.bpx .bp-seq span.hit{border-color:var(--y)}
.bpx .bp-target.done{background:var(--y);color:#14121a}
.bpx .bp-target.done .hit{border-color:#14121a}
.bpx .bp-footer{display:flex;flex-wrap:wrap;gap:14px;justify-content:flex-end;opacity:.7}
.bpx .bp-overlay{position:absolute;inset:auto 14px 36px;padding:10px;background:#14121af2;border:1px solid var(--y);text-align:center}
.bpx .bp-overlay[hidden]{display:none}
.bpx .bp-overlay h3{margin-bottom:6px}
.bpx #bp-start{background:var(--y);color:#14121a;border:0;padding:6px 16px;font:inherit;cursor:pointer}`;

export function createBreachApp(env){
  const {t,store}=env;
  const rng=env.rng||Math.random;
  let body=null, difficulty="NORMAL", matrix=[], targets=[], path=[], buffer=[], time=35, score=0, status="idle", interval=0, focusRow=0, focusCol=0;

  const cfg=()=>DIFFICULTIES[difficulty];
  const pick=a=>a[Math.floor(rng()*a.length)];
  const $=s=>body?.querySelector(s);
  const esc=s=>String(s).replace(/[&<>"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch]));
  const axis=()=>path.length%2?"col":"row";
  const used=(r,c,p=path)=>p.some(x=>x[0]===r&&x[1]===c);
  const isValid=(r,c)=>{
    if(used(r,c)||!matrix[r]||c<0||c>=matrix[r].length) return false;
    if(!path.length) return r===0;
    const [lr,lc]=path[path.length-1];
    return axis()==="row"?r===lr:c===lc;
  };
  const validCells=()=>matrix.flatMap((row,r)=>row.map((_,c)=>[r,c])).filter(([r,c])=>isValid(r,c));
  const contains=(a,b)=>a.some((_,i)=>b.every((v,j)=>a[i+j]===v));
  const ensureFocus=()=>{
    if(isValid(focusRow,focusCol)) return;
    const next=validCells();
    if(next.length) [focusRow,focusCol]=next[0];
  };

  // Séquences découpées dans un chemin légal : la grille est toujours soluble.
  function generate(){
    const {size,capacity,lengths}=cfg();
    matrix=Array.from({length:size},()=>Array.from({length:size},()=>pick(CODES)));
    const sol=[];
    for(let i=0;i<capacity;i++){
      const free=[];
      for(let k=0;k<size;k++){
        const [r,c]=!i?[0,k]:i%2?[k,sol[i-1][1]]:[sol[i-1][0],k];
        if(!used(r,c,sol)) free.push([r,c]);
      }
      sol.push(pick(free));
    }
    const codes=sol.map(([r,c])=>matrix[r][c]);
    targets=lengths.map((len,i)=>{
      const start=Math.floor(i*(capacity-len)/(lengths.length-1));
      return {sequence:codes.slice(start,start+len),completed:false,index:i};
    });
  }

  function sync(){
    const last=path[path.length-1];
    Object.assign(breachState,{status,difficulty,score,timeRemaining:Math.max(0,Math.ceil(time)),buffer:[...buffer],targets:targets.map(x=>({...x,sequence:[...x.sequence]})),completedTargets:targets.filter(x=>x.completed).map(x=>x.index),selectedCell:last?{r:last[0],c:last[1]}:null,lastDirection:axis(),focusRow,focusCol});
  }

  function stopTimer(){ if(interval){ clearInterval(interval); interval=0; } }
  function startTimer(){
    if(interval||status!=="running") return;
    interval=setInterval(()=>{
      if(status!=="running") { stopTimer(); return; }
      time=Math.max(0,time-.1);
      if(time<=0) end(); else { sync(); paintTimer(); }
    },100);
  }

  function fresh(){
    stopTimer(); generate();
    path=[]; buffer=[]; time=cfg().time; score=0; status="idle"; focusRow=0; focusCol=0;
    sync();
  }

  function startNewGame(){
    if(status!=="idle") fresh();
    status="running"; ensureFocus(); sync(); paint(); $("#bp-grid")?.focus();
  }

  function pause(){
    if(status!=="running") return;
    status="paused"; stopTimer(); sync(); paint();
  }

  function resume(){
    if(status!=="paused") return;
    status="running";
    if(path.length) startTimer();
    ensureFocus(); sync(); paint(); $("#bp-grid")?.focus();
  }

  function end(forced){
    if(status==="won"||status==="lost") return;
    stopTimer();
    const partial=targets.some(x=>x.completed);
    status=forced==="won"||(!forced&&partial)?"won":"lost";
    if(status==="won"){
      score+=Math.ceil(time)*10;
      const best=Math.max(Number(store.get("breachBest",0))||0,score);
      store.set("breachBest",best);
      const bestEl=$("#bp-best");
      if(bestEl) bestEl.textContent=best;
    }
    sync(); paint();
  }

  function select(r,c){
    if(status!=="running"||!isValid(r,c)||buffer.length>=cfg().capacity) return;
    path.push([r,c]); buffer.push(matrix[r][c]);
    startTimer();
    targets.forEach(x=>{ if(!x.completed&&contains(buffer,x.sequence)){ x.completed=true; score+=100*x.sequence.length; } });
    const next=validCells();
    if(next.length) [focusRow,focusCol]=next[0];
    if(targets.every(x=>x.completed)) return end("won");
    if(buffer.length>=cfg().capacity||!next.length) return end();
    sync(); paint(); $("#bp-grid")?.focus();
  }

  function moveFocus(dr,dc){
    let r=focusRow+dr, c=focusCol+dc;
    while(r>=0&&c>=0&&r<cfg().size&&c<cfg().size){
      if(isValid(r,c)){ setFocus(r,c); return; }
      r+=dr; c+=dc;
    }
  }

  function setFocus(r,c){
    focusRow=r; focusCol=c; sync();
    body?.querySelectorAll(".bp-code").forEach(b=>b.classList.toggle("focused",+b.dataset.row===r&&+b.dataset.col===c));
  }

  function handleKey(e){
    if(e.defaultPrevented) return;
    if(e.key==="Escape"){
      e.preventDefault();
      if(status==="running") pause(); else if(status==="paused") resume();
      return;
    }
    if(status!=="running"||e.target.tagName==="SELECT") return;
    if(e.key.toLowerCase()==="r"){ e.preventDefault(); fresh(); startNewGame(); return; }
    const move={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];
    if(move){ e.preventDefault(); moveFocus(...move); return; }
    if(["Enter"," ","f","F"].includes(e.key)){
      if(e.key===" "&&e.target?.tagName==="BUTTON"&&e.target.id!=="bp-grid") return;
      e.preventDefault();
      if(!e.repeat) select(focusRow,focusCol);
    }
  }

  function paintTimer(){
    const el=$("#bp-timer"); if(!el) return;
    el.textContent=time.toFixed(2);
    $("#bp-bar").style.width=(100*time/cfg().time)+"%";
  }

  // Nombre de codes d'une séquence déjà engagés en fin de tampon.
  function progress(x){
    if(x.completed) return x.sequence.length;
    for(let n=x.sequence.length-1;n>0;n--){
      if(n<=buffer.length&&x.sequence.slice(0,n).every((v,i)=>buffer[buffer.length-n+i]===v)) return n;
    }
    return 0;
  }

  function paint(){
    const grid=$("#bp-grid"); if(!grid) return;
    paintTimer();
    $("#bp-score").textContent=score;
    const buf=$("#bp-buffer");
    if(buf) buf.innerHTML=Array.from({length:cfg().capacity},(_,i)=>`<span class="bp-slot ${buffer[i]?"filled":""}">${buffer[i]||""}</span>`).join("");
    $("#bp-targets").innerHTML=targets.map((x,i)=>`<div class="bp-target ${x.completed?"done":""}"><span class="bp-seq">${x.sequence.map((v,j)=>`<span data-code="${esc(v)}" class="${j<progress(x)?"hit":""}">${esc(v)}</span>`).join(" ")}</span><b>${x.completed?"INSTALLÉ":"DATAMINE_V"+(i+1)}</b></div>`).join("");
    grid.style.gridTemplateColumns=`repeat(${cfg().size},38px)`;
    grid.innerHTML=matrix.map((row,r)=>row.map((code,c)=>{
      const done=used(r,c), valid=status==="running"&&isValid(r,c), focused=r===focusRow&&c===focusCol;
      const cls=["bp-code",done&&"selected",valid&&"valid",focused&&"focused"].filter(Boolean).join(" ");
      return `<button type="button" tabindex="-1" class="${cls}" data-row="${r}" data-col="${c}" data-code="${esc(code)}" aria-label="Ligne ${r+1} colonne ${c+1} ${esc(code)}" ${valid?"":"disabled"}>${done?"[ ]":esc(code)}</button>`;
    }).join("")).join("");
    const over=status==="won"||status==="lost";
    const allDone=targets.length>0&&targets.every(x=>x.completed);
    $("#bp-overlay").hidden=status==="running";
    $("#bp-overlay h3").textContent={idle:"PROTOCOLE DE PIRATAGE",paused:"PAUSE",won:allDone?"DAEMONS INSTALLÉS":"INTRUSION PARTIELLE",lost:"ÉCHEC DE L'INTRUSION"}[status]||"";
    const msg=$("#bp-overlay-msg");
    if(msg) msg.textContent=status==="won"?(allDone?"Tous les daemons ont été chargés.":"Au moins un daemon chargé. Extraction possible."):status==="lost"?"Aucun daemon chargé avant la fin de session.":"";
    $("#bp-start").textContent=over?"RECOMMENCER":status==="paused"?"REPRENDRE":"INITIALISER LE PIRATAGE";
  }

  function setDifficulty(d){
    if(!DIFFICULTIES[d]||d===difficulty) return;
    difficulty=d; fresh();
    const sel=$("#bp-difficulty"); if(sel) sel.value=d;
    paint();
  }

  const api={
    getState:getBreachState,
    newGame:()=>{ fresh(); paint(); },
    start:startNewGame,
    selectCell:select,
    getMatrix:()=>matrix.map(r=>[...r]),
    pause, resume, setDifficulty
  };

  function render(el){
    body=el; fresh();
    const opt=(v,k)=>`<option value="${v}" ${v===difficulty?"selected":""}>${t(k)}</option>`;
    body.innerHTML=`<style>${CSS}</style><section class="bp-game bpx">
<header class="bp-top">
 <div class="bp-clock">TEMPS DE PIRATAGE RESTANT <strong id="bp-timer"></strong><div id="bp-bar"></div></div>
 <div>MÉMOIRE TAMPON<div class="box" id="bp-buffer"></div></div>
 <label>Difficulté <select id="bp-difficulty">${opt("EASY","breachDiffEasy")}${opt("NORMAL","breachDiffNormal")}${opt("HARD","breachDiffHard")}</select></label>
</header>
<div class="bp-layout">
 <section class="box"><h3>MATRICE DE CODE</h3><div id="bp-grid" class="bp-grid" tabindex="0" role="grid" aria-label="Matrice de code"></div></section>
 <aside class="box bp-target-panel"><h3>SÉQUENCES NÉCESSAIRES POUR CHARGER</h3><div id="bp-targets"></div><div class="bp-target">SCORE <b id="bp-score">0</b></div><div class="bp-target">MEILLEUR SCORE <b id="bp-best">${Number(store.get("breachBest",0))||0}</b></div></aside>
</div>
<footer class="bp-footer"><span>FLÈCHES : NAVIGATION</span><span>ENTRÉE / F : SÉLECTIONNER</span><span>ÉCHAP : PAUSE</span><span>R : NOUVELLE PARTIE</span></footer>
<div id="bp-overlay" class="bp-overlay"><h3></h3><p id="bp-overlay-msg"></p><button type="button" id="bp-start"></button></div>
</section>`;
    const root=$(".bp-game"), grid=$("#bp-grid"), list=$("#bp-targets");
    root.addEventListener("keydown",handleKey);
    $("#bp-start").addEventListener("click",()=>status==="paused"?resume():startNewGame());
    $("#bp-difficulty").addEventListener("change",e=>setDifficulty(e.target.value));
    const cell=e=>e.target.closest(".bp-code");
    grid.addEventListener("click",e=>{ const b=cell(e); if(b) select(+b.dataset.row,+b.dataset.col); });
    grid.addEventListener("mouseover",e=>{ const b=cell(e); if(b&&!b.disabled) setFocus(+b.dataset.row,+b.dataset.col); });
    const highlight=code=>grid.querySelectorAll(".bp-code").forEach(b=>b.classList.toggle("match",!!code&&b.dataset.code===code));
    list.addEventListener("mouseover",e=>{ const t=e.target.closest("[data-code]"); if(t) highlight(t.dataset.code); });
    list.addEventListener("mouseleave",()=>highlight());
    breachApi=api;
    paint();
    return ()=>{
      stopTimer();
      root.removeEventListener("keydown",handleKey);
      status="idle"; sync();
      body=null; breachApi=null;
    };
  }

  return {icon:"breach",color:"linear-gradient(135deg,#d5ff3f,#72a51c)",w:760,h:540,render,getState:getBreachState,api};
}