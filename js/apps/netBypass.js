/**
 * NetBypass — réseau spatial interactif inspiré du profiler de Watch Dogs 2.
 * Le joueur pivote entre équipements, compromet les relais et traite les ACL.
 * API conservée : createNetBypassApp(env), getNetBypassState().
 */
const LEVELS=[
  {name:"RECONNAISSANCE LAN",mission:"Atteindre le serveur DHCP et récupérer un bail valide.",nodes:[
   ["LAPTOP","SOURCE",70,190, {ip:"192.168.1.10", vlan:10}],
   ["SW-01","SWITCH",230,190, {vlan:10}],
   ["RTR-GW","ROUTER",390,190, {vlan:10, gateway:true}],
   ["DHCP-01","TARGET",560,190, {vlan:10, service:"dhcp"}],
   ["FW-EDGE","FIREWALL",390,330, {vlan:10, acl:["dhcp"]}],
   ["NAS-01","TARGET",560,330, {vlan:10, service:"nas"}],
  ], edges:[[0,1],[1,2],[2,3],[2,4],[4,5]], goal:3, terms:"DHCP · VLAN 10 · Passerelle",
  dhcpLease: {ip:"192.168.1.100", mask:"255.255.255.0", gw:"192.168.1.1", dns:"8.8.8.8", valid:true} 
  },
  {name:"SEGMENTATION VLAN",mission:"Traverser le routeur inter-VLAN et atteindre le serveur applicatif.",nodes:[
   ["LAPTOP","SOURCE",70,250, {ip:"10.0.10.5", vlan:10}],
   ["SW-CORE","SWITCH",220,250, {vlan:10}],
   ["RTR-L3","ROUTER",390,250, {vlan:10, gateway:true, vlans:[10,20]}],
   ["FW-ACL","FIREWALL",560,140, {vlan:20, acl:["http","https"]}],
   ["APP-01","TARGET",720,140, {vlan:20, service:"app", ip:"10.0.20.10"}],
   ["DB-01","TARGET",720,360, {vlan:20, service:"db", ip:"10.0.20.20"}],
   ["SW-DB","SWITCH",560,360, {vlan:20}],
  ], edges:[[0,1],[1,2],[2,3],[3,4],[2,6],[6,5]], goal:4, terms:"802.1Q · VLAN 20 · ACL",
  vlanConfig: {sourceVlan:10, targetVlan:20, allowedPorts:[80,443]},
  },
  {name:"ZONE DMZ / VPN",mission:"Contourner le filtrage, établir le tunnel VPN et exfiltrer les données.",nodes:[
   ["FIELD-KIT","SOURCE",70,250, {ip:"192.168.50.5", vlan:50}],
   ["AP-ROGUE","SWITCH",220,250, {vlan:50}],
   ["VPN-GW","ROUTER",390,250, {vlan:50, gateway:true, vpn:true, vlans:[50,30]}],
   ["FW-DMZ","FIREWALL",560,140, {vlan:30, acl:["vpn","ssh"]}],
   ["BASTION","SWITCH",720,140, {vlan:30}],
   ["SRV-DATA","TARGET",880,140, {vlan:30, service:"data", ip:"10.10.30.10"}],
   ["IDS-SENSOR","FIREWALL",560,360, {vlan:30, acl:["ids"]}],
  ], edges:[[0,1],[1,2],[2,3],[3,4],[4,5],[2,6]], goal:5, terms:"VPN · TTL · ACL · DMZ",
  vpnConfig: {tunnelEstablished:false, endpoints:["FIELD-KIT","VPN-GW"], key:"AES-256"},
  }
];

const state={status:"idle",level:1,moves:0,ttlRemaining:null,score:0,completedLevels:[], dhcpLease:null, vpnActive:false, vpnPhase:"inactive", vlanAccess:{10:true,20:false,30:false,50:true}};
let vpnNegotiationTimeout = null;
let vpnNegotiationStartTime = null;
let vpnNegotiationRemaining = 1500;
export function getNetBypassState(){return {...state,completedLevels:[...state.completedLevels], dhcpLease:state.dhcpLease?{...state.dhcpLease}:null, vpnActive:state.vpnActive, vpnPhase:state.vpnPhase, vlanAccess:{...state.vlanAccess}};}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function createNetBypassApp(env){
  const {t,Audio,store}=env;let body=null,level=0,nodes=[],edges=[],visited=[],unlocked=new Set(),status="idle",moves=0,score=0,seconds=0,timer=0,selected=null,focusedNode=0,keyHandler=null;
  
  const api = {
    selectCell: (idx) => { if (status === "running" && idx >= 0 && idx < nodes.length) activate(idx); },
    pause: () => { 
      if (status === "running") { 
        status = "paused"; 
        stop(); 
        // Handle VPN negotiation timer during pause
        if (state.vpnPhase === "negotiating" && vpnNegotiationTimeout) {
          clearTimeout(vpnNegotiationTimeout);
          vpnNegotiationTimeout = null;
          // Calculate remaining time
          vpnNegotiationRemaining = 1500 - (Date.now() - vpnNegotiationStartTime);
          if (vpnNegotiationRemaining < 0) vpnNegotiationRemaining = 0;
        }
        sync(); 
        paintHud(); 
      } 
    },
    resume: () => { 
      if (status === "paused") { 
        status = "running"; 
        stop(); 
        // Resume VPN negotiation timer if it was paused during negotiation
        if (state.vpnPhase === "negotiating") {
          // Recalculate actual remaining time based on elapsed since negotiation started
          const actualRemaining = 1500 - (Date.now() - vpnNegotiationStartTime);
          if (actualRemaining > 0) {
            vpnNegotiationStartTime = Date.now();
            vpnNegotiationTimeout = setTimeout(() => {
              if (status === "running" && state.vpnPhase === "negotiating") {
                state.vpnActive = true;
                state.vpnPhase = "established";
                state.vlanAccess[30] = true;
                sync();
                paintHud();
                Audio?.sfx?.("success");
              }
            }, actualRemaining);
          } else {
            // If remaining time <= 0, establish tunnel immediately
            state.vpnActive = true;
            state.vpnPhase = "established";
            state.vlanAccess[30] = true;
            sync();
            paintHud();
            Audio?.sfx?.("success");
          }
        }
        timer = setInterval(() => { seconds--; sync(); paintHud(); if (seconds <= 0) finish(false); }, 1000); 
        sync(); 
        draw(); 
      } 
    },
    getState: () => ({
      visited: [...visited],
      unlocked: [...unlocked],
      status,
      level: level + 1,
      moves,
      ttlRemaining: seconds,
      score,
      completedLevels: [...state.completedLevels],
      dhcpLease: state.dhcpLease ? {...state.dhcpLease} : null,
      vpnActive: state.vpnActive,
      vpnPhase: state.vpnPhase,
      vlanAccess: {...state.vlanAccess}
    }),
  };
  
  function sync(){Object.assign(state,{status,level:level+1,moves,ttlRemaining:seconds,score,completedLevels:[...state.completedLevels], dhcpLease:state.dhcpLease?{...state.dhcpLease}:null, vpnActive:state.vpnActive, vpnPhase:state.vpnPhase, vlanAccess:{...state.vlanAccess}});}
  function stop(){clearInterval(timer);timer=0;}
  function reset(){stop();if(vpnNegotiationTimeout){clearTimeout(vpnNegotiationTimeout);vpnNegotiationTimeout=null;}const l=LEVELS[level];nodes=l.nodes.map((n,i)=>({id:n[0],type:n[1],x:n[2],y:n[3],index:i, ...n[4]}));edges=l.edges.map(e=>[...e]);visited=[0];unlocked=new Set();status="idle";moves=0;score=0;seconds=90-level*15;selected=0;focusedNode=0;state.dhcpLease=null; state.vpnActive=false; state.vpnPhase="inactive"; state.vlanAccess={10:true,20:false,30:false,50:true};sync();draw();}
  function neighbors(i){return edges.filter(e=>e.includes(i)).map(e=>e[0]===i?e[1]:e[0]);}
  function start(){if(status==="won"||status==="lost")reset();status="running";stop();timer=setInterval(()=>{seconds--;sync();paintHud();if(seconds<=0)finish(false);},1000);sync();draw();}
  function finish(win){stop();status=win?"won":"lost";if(win){score=Math.max(100,seconds*10-moves*5);if(!state.completedLevels.includes(level+1))state.completedLevels.push(level+1);try{store.set("netbypassProgress",state.completedLevels);}catch{}try{store.set("netbypassBest",Math.max(Number(store.get("netbypassBest",0))||0,score));}catch{} }sync();draw();}
  
  function canTraverse(from, to){
    const fromNode = nodes[from];
    const toNode = nodes[to];
    if(!fromNode || !toNode) return false;
    
    // VLAN check - need router for cross-VLAN traffic
    if(fromNode.vlan !== toNode.vlan){
      const router = nodes.find(n => n.type==="ROUTER" && n.vlans && n.vlans.includes(fromNode.vlan) && n.vlans.includes(toNode.vlan));
      if(!router) return false;
      if(!state.vlanAccess[toNode.vlan]) return false;
    }
    
    // VPN check for DMZ level (level 2)
    // Allow access to VPN-GW from VLAN 50 (source network) even when tunnel inactive
    // Block access to VLAN 30 (DMZ) when tunnel not established
    if(level === 2 && nodes.some(n=>n.vpn)){
      const vpnGw = nodes.find(n=>n.vpn);
      const isVpnGw = vpnGw && (from===vpnGw.index || to===vpnGw.index);
      const toVlan30 = toNode.vlan === 30;
      
      // Allow access to VPN-GW from VLAN 50 (source network) even when tunnel inactive
      if(isVpnGw && fromNode.vlan === 50 && toNode.vlan === 50) {
        return true; // Allow access to VPN-GW from source network
      }
      
      // Block access to VLAN 30 (DMZ) when tunnel not established
      if(toVlan30 && !state.vpnActive) {
        return false;
      }
      
      // Block traversal through VPN-GW to VLAN 30 when tunnel inactive
      if(vpnGw && (from===vpnGw.index || to===vpnGw.index) && toNode.vlan === 30 && !state.vpnActive) {
        return false;
      }
    }
    
    return true;
  }
  
  function activate(i){
    if(status!=="running" || visited.includes(i)) return;
    if(!neighbors(visited.at(-1)).includes(i)) return;
    if(!canTraverse(visited.at(-1), i)) return;
    
    const n=nodes[i];
    if(n.type==="FIREWALL" && !unlocked.has(i)){
      selected=i; paintHud(); return;
    }
    visited.push(i); moves++; selected=i; focusedNode=i;
    Audio?.sfx?.("click");
    
    // Special node actions
    if(n.type==="TARGET" && n.service==="dhcp" && LEVELS[level].dhcpLease){
      state.dhcpLease = {...LEVELS[level].dhcpLease};
      sync();
    }
    if(n.type==="ROUTER" && n.vpn && state.vpnPhase==="inactive"){
      state.vpnActive = false;
      state.vpnPhase = "negotiating";
      vpnNegotiationStartTime = Date.now();
      vpnNegotiationRemaining = 1500;
      // Simulate tunnel establishment after brief delay
      vpnNegotiationTimeout = setTimeout(() => {
        if (status === "running" && state.vpnPhase === "negotiating") {
          state.vpnActive = true;
          state.vpnPhase = "established";
          state.vlanAccess[30] = true;
          sync();
          paintHud();
          Audio?.sfx?.("success");
        }
      }, 1500);
      state.vpnPhase = "negotiating";
      sync();
      paintHud();
    }
    if(n.type==="ROUTER" && n.vlans){
      // For VPN-GW, don't grant VLAN 30 access until tunnel is established
      n.vlans.forEach(v => {
        if (!(n.vpn && v === 30 && state.vpnPhase !== "established")) {
          state.vlanAccess[v] = true;
        }
      });
      sync();
    }
    
    if(i===LEVELS[level].goal){ finish(true); return; }
    sync(); draw();
  }
  
  function hackFirewall(){
    if(status!=="running" || selected==null) return;
    const i=selected, n=nodes[i];
    if(n.type!=="FIREWALL") return;
    unlocked.add(i); visited.push(i); moves++; selected=null;
    Audio?.sfx?.("success"); sync(); draw();
  }
  
  // Use api.pause() and api.resume() instead
  
  function handleKey(e){
    if(status==="idle" || status==="won" || status==="lost") return;
    const k = e.key;
    if(k==="Escape"){
      e.preventDefault();
      if(status==="running") api.pause();
      else if(status==="paused") api.resume();
      return;
    }
    if(status!=="running") return;
    
    const dirs = {ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0]};
    if(dirs[k]){
      e.preventDefault();
      navigateGraph(dirs[k][0], dirs[k][1]);
    } else if(k==="Enter" || k===" "){
      e.preventDefault();
      if(focusedNode !== null) activate(focusedNode);
    }
  }
  
  function navigateGraph(dx, dy){
    const current = nodes[focusedNode];
    if(!current) return;
    
    let best = null;
    let bestDist = Infinity;
    
    neighbors(focusedNode).forEach(nIdx => {
      const n = nodes[nIdx];
      const dist = Math.abs(n.x - (current.x + dx * 100)) + Math.abs(n.y - (current.y + dy * 100));
      if(dist < bestDist){
        bestDist = dist;
        best = nIdx;
      }
    });
    
    if(best !== null){
      focusedNode = best;
      draw();
    }
  }
  
  function draw(){
    if(!body) return;
    const svg = body.querySelector("#nb-network");
    svg.innerHTML = "";
    const ns = "http://www.w3.org/2000/svg";
    const el = (tag, attrs, parent=svg)=>{const x=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>x.setAttribute(k,v));parent.appendChild(x);return x;};
    
    edges.forEach(([a,b])=>{
      const A=nodes[a], B=nodes[b];
      const on = visited.includes(a) && visited.includes(b);
      el("line",{x1:A.x,y1:A.y,x2:B.x,y2:B.y,class:on?"nb-link active":"nb-link"});
    });
    
    nodes.forEach((n,i)=>{
      const g = el("g",{class:"nb-node "+(visited.includes(i)?"visited":"")+(selected===i?" selected":"")+(focusedNode===i?" focused":""),transform:`translate(${n.x} ${n.y})`,tabindex:"0",role:"button","aria-label":n.id});
      g.addEventListener("click",()=>activate(i));
      g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();activate(i);}});
      
      el("circle",{r:29,class:"nb-node-ring"},g);
      el("circle",{r:23,class:"nb-node-core"},g);
      
      const symbol={SOURCE:"⌘",SWITCH:"▦",ROUTER:"◇",FIREWALL:"▣",TARGET:"▤"}[n.type];
      const tx=el("text",{y:7,"text-anchor":"middle",class:"nb-symbol"},g);tx.textContent=symbol;
      const label=el("text",{y:49,"text-anchor":"middle",class:"nb-label"},g);label.textContent=n.id;
      
      if(n.type==="FIREWALL" && !unlocked.has(i)){
        const lock=el("text",{y:-37,"text-anchor":"middle",class:"nb-lock"},g);lock.textContent="LOCKED";
      }
      if(i===LEVELS[level].goal){
        const goal=el("text",{y:-39,"text-anchor":"middle",class:"nb-goal"},g);goal.textContent="OBJECTIF";
      }
      
      // VPN indicator
      if(n.vpn && state.vpnActive){
        const vpn=el("text",{y:-55,"text-anchor":"middle",class:"nb-vpn"},g);vpn.textContent="VPN ✓";
      }
      // VLAN indicator
      if(n.vlan){
        const vlan=el("text",{y:75,"text-anchor":"middle",class:"nb-vlan"},g);vlan.textContent="VLAN "+n.vlan;
      }
    });
    
    paintHud();
  }
  
  function paintHud(){
    if(!body) return;
    body.querySelector("#nb-time").textContent=seconds+"s";
    body.querySelector("#nb-moves").textContent=String(moves);
    body.querySelector("#nb-score").textContent=String(score);
    body.querySelector("#nb-progress").textContent=visited.length+" / "+nodes.length;
    
    const panel = body.querySelector("#nb-action");
    panel.innerHTML = "";
    const n = selected==null?null:nodes[selected];
    
    // DHCP Lease info
    if(state.dhcpLease){
      panel.innerHTML += `<div class="nb-dhcp"><b>BAIL DHCP OBTENU</b><p>IP: ${state.dhcpLease.ip}/${state.dhcpLease.mask.split(".").filter(x=>x!=="0").length*8 || 24}<br>GW: ${state.dhcpLease.gw}<br>DNS: ${state.dhcpLease.dns}</p></div>`;
    }
    
    // VPN status with phase
    if(LEVELS[level].vpnConfig){
      const phaseText = state.vpnPhase==="negotiating" ? "NÉGOCIATION..." : state.vpnActive ? "TUNNEL ÉTABLI" : "TUNNEL INACTIF";
      const phaseClass = state.vpnPhase==="negotiating" ? "negotiating" : state.vpnActive ? "active" : "";
      panel.innerHTML += `<div class="nb-vpn-status ${phaseClass}"><b>VPN: ${phaseText}</b></div>`;
    }
    
    // VLAN access
    const vlanInfo = Object.entries(state.vlanAccess).filter(([v,a])=>a).map(([v])=>v).join(", ");
    panel.innerHTML += `<div class="nb-vlan-access"><b>VLAN ACCESSIBLES:</b> ${vlanInfo}</div>`;
    
    // Firewall ACL
    if(n && n.type==="FIREWALL" && !unlocked.has(selected)){
      panel.innerHTML += `<div class="nb-acl"><b>FIREWALL ${esc(n.id)} — ACL ACTIVE</b><p>Règle détectée : autoriser le flux TCP/443 depuis le VLAN d'administration.</p><button type="button" id="nb-unlock">INJECTER LA RÈGLE ACL</button></div>`;
      panel.querySelector("button")?.addEventListener("click",hackFirewall);
    }
    
    const overlay = body.querySelector("#nb-overlay");
    overlay.hidden = status==="running";
    overlay.querySelector("h3").textContent = status==="won"?"ACCÈS OBTENU":status==="lost"?"SESSION EXPIRÉE":"PROFILER // RÉSEAU CIBLE";
    overlay.querySelector("p").textContent = status==="won"?"Objectif compromis. "+LEVELS[level].terms:status==="lost"?"Le TTL de la session est arrivé à expiration.":LEVELS[level].mission;
    overlay.querySelector("button").textContent = status==="idle"?"LANCER L'INTRUSION":"REJOUER";
  }
  
  function render(el){
    body=el;
    body.innerHTML=`<section class="nb-game">
      <header class="nb-header">
        <div class="nb-brand">ctOS <span>PROFILER</span><small>REMOTE NETWORK ACCESS // ${"WATCHDOGS_PROTOCOL"}</small></div>
        <div class="nb-stats">
          <div class="nb-level-pick"><label>OPÉRATION</label><select id="nb-level-select" aria-label="Choisir le niveau"><option value="0">01 · LAN / DHCP</option><option value="1">02 · VLAN / ACL</option><option value="2">03 · DMZ / VPN</option></select></div>
          <div><label>SESSION TTL</label><b id="nb-time">90s</b></div>
          <div><label>SAUTS</label><b id="nb-moves">0</b></div>
          <div><label>PROGRESSION</label><b id="nb-progress">1 / 6</b></div>
          <div><label>SCORE</label><b id="nb-score">0</b></div>
        </div>
      </header>
      <div class="nb-mission"><span>MISSION ACTIVE</span><b id="nb-mission">${esc(LEVELS[level].name)}</b><small>${esc(LEVELS[level].terms)}</small></div>
      <div class="nb-map-wrap"><div class="nb-map-label">NETWORK TOPOLOGY / LIVE SIGNAL TRACE</div><svg id="nb-network" viewBox="0 0 960 470" role="group" aria-label="Carte interactive du réseau"></svg><div class="nb-action" id="nb-action"></div><div class="nb-overlay" id="nb-overlay"><div><small>DEDSEC // ACCESS CONSOLE</small><h3>PROFILER // RÉSEAU CIBLE</h3><p>${esc(LEVELS[level].mission)}</p><button type="button">LANCER L'INTRUSION</button></div></div></div>
      <footer class="nb-footer"><span>FLÈCHES : NAVIGATION NŒUDS</span><span>ENTRÉE/ESPACE : COMPROMETTRE</span><span>ESC : PAUSE</span></footer></section>`;
    
    body.querySelector("#nb-overlay button").addEventListener("click",()=>{
      if(status==="won"&&level<LEVELS.length-1){
        level++;body.querySelector("#nb-level-select").value=String(level);
      } else if(status!=="idle" && status!=="won"){
        reset();
      }
      start();
    });
    body.querySelector("#nb-level-select").value=String(level);
    body.querySelector("#nb-level-select").addEventListener("change",e=>{level=Number(e.target.value)||0;body.querySelector("#nb-mission").textContent=LEVELS[level].name;reset();});
    
    keyHandler = handleKey;
    document.addEventListener("keydown", keyHandler);
    
    reset();
    return ()=>{
      stop();
      if(vpnNegotiationTimeout){clearTimeout(vpnNegotiationTimeout);vpnNegotiationTimeout=null;}
      document.removeEventListener("keydown", keyHandler);
      body=null;
    };
  }
  
  return {icon:"netbypass",color:"linear-gradient(135deg,#06b6d4,#0891b2)",w:850,h:680,render,applyOptions:opts=>{if(opts?.level){level=Math.max(0,Math.min(LEVELS.length-1,Number(opts.level)-1));if(body)reset();}}, api};
}