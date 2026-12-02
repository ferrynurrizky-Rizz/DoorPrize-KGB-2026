const INITIAL_PRIZE_COUNT = 20;
const STORAGE_KEY = "doorprize-akhir-tahun-2026-v1";
const makeDefaultPrize = i => `Doorprize ${String(i+1).padStart(2,"0")}`;
let state = loadState();
let available = [];
let spinning = false, drawing = false, wheelAngle = 0;

const $ = id => document.getElementById(id);
const prizeInputs=$("prizeInputs"), drawBtn=$("drawBtn"), spinBtn=$("spinPrizeBtn");
const canvas=$("prizeWheel"), ctx=canvas.getContext("2d");

function loadState(){
  try{
    const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||"null");
    if(saved && Array.isArray(saved.prizes) && Array.isArray(saved.winners)){
      return {prizes:saved.prizes.map((x,i)=>String(x||makeDefaultPrize(i))),
        winners:saved.winners.map((w,i)=>({...w,prizeIndex:Number.isInteger(w.prizeIndex)?w.prizeIndex:i})),
        pendingPrizeIndex:Number.isInteger(saved.pendingPrizeIndex)?saved.pendingPrizeIndex:null};
    }
  }catch(e){}
  return {prizes:Array.from({length:INITIAL_PRIZE_COUNT},(_,i)=>makeDefaultPrize(i)),winners:[],pendingPrizeIndex:null};
}
function saveState(){localStorage.setItem(STORAGE_KEY,JSON.stringify(state))}
function resetAvailable(){
  const used=new Set(state.winners.map(w=>w.no));
  available=window.PARTICIPANTS.filter(p=>!used.has(p.no));
}
function usedPrizeIndexes(){return new Set(state.winners.map((w,i)=>Number.isInteger(w.prizeIndex)?w.prizeIndex:i))}
function remainingPrizeIndexes(){const used=usedPrizeIndexes();return state.prizes.map((_,i)=>i).filter(i=>!used.has(i))}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]))}
function showToast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>t.classList.remove("show"),2200)}
function secureRandomInt(max){if(max<=1)return 0;const a=new Uint32Array(1),limit=Math.floor(0x100000000/max)*max;do{crypto.getRandomValues(a)}while(a[0]>=limit);return a[0]%max}

function renderPrizeInputs(){
  prizeInputs.innerHTML="";
  state.prizes.forEach((prize,i)=>{
    const wrap=document.createElement("div");wrap.className="prize-item";
    const number=document.createElement("span");number.textContent=String(i+1).padStart(2,"0");
    const input=document.createElement("input");input.type="text";input.dataset.prize=String(i);input.value=prize;input.placeholder=`Nama Hadiah ${i+1}`;
    const remove=document.createElement("button");remove.type="button";remove.className="remove-prize";remove.textContent="×";remove.title=`Hapus Hadiah ${i+1}`;
    remove.disabled=i<state.winners.length||i===state.pendingPrizeIndex;
    remove.addEventListener("click",()=>removePrize(i));
    wrap.append(number,input,remove);prizeInputs.append(wrap);
  });
  $("prizeCount").textContent=`${state.prizes.length} hadiah`;
}
function syncPrizeInputs(){
  document.querySelectorAll("[data-prize]").forEach(input=>{
    const i=Number(input.dataset.prize);
    if(i>=0&&i<state.prizes.length)state.prizes[i]=input.value.trim()||makeDefaultPrize(i);
  });
}
function addPrize(){if(spinning||drawing)return;syncPrizeInputs();state.prizes.push(makeDefaultPrize(state.prizes.length));saveState();renderPrizeInputs();render();prizeInputs.querySelector("input:last-of-type")?.focus();showToast("Hadiah ditambahkan.")}
function removePrize(i){
  if(spinning||drawing||i<state.winners.length||i===state.pendingPrizeIndex)return;
  syncPrizeInputs();if(!confirm(`Hapus hadiah ${state.prizes[i]}?`))return;
  state.prizes.splice(i,1);saveState();renderPrizeInputs();render();drawWheel();showToast("Hadiah dihapus.");
}
function drawWheel(){
  const w=canvas.width,h=canvas.height,cx=w/2,cy=h/2,r=320;
  ctx.clearRect(0,0,w,h);
  const remaining=remainingPrizeIndexes();
  const items=remaining.length?remaining.map(i=>state.prizes[i]):["Semua hadiah selesai"];
  const colors=["#f6c84f","#e85d9e","#36b8a5","#4d8fe8","#9363d9","#e8794d","#6ac6d5"];
  const slice=Math.PI*2/items.length;
  ctx.save();ctx.translate(cx,cy);ctx.rotate(wheelAngle);
  items.forEach((label,i)=>{
    const start=-Math.PI/2+i*slice,end=start+slice;
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r,start,end);ctx.closePath();
    ctx.fillStyle=colors[i%colors.length];ctx.fill();ctx.strokeStyle="#ffe28a";ctx.lineWidth=5;ctx.stroke();
    ctx.save();ctx.rotate(start+slice/2);ctx.textAlign="right";ctx.textBaseline="middle";
    ctx.fillStyle="#fff";ctx.font=`900 ${Math.max(15,Math.min(22,260/items.length))}px Arial`;
    let text=label.length>22?label.slice(0,20)+"…":label;
    ctx.shadowColor="rgba(0,0,0,.35)";ctx.shadowBlur=4;ctx.fillText(text,r-24,0);ctx.restore();
  });
  ctx.beginPath();ctx.arc(0,0,75,0,Math.PI*2);ctx.fillStyle="#f5c653";ctx.fill();ctx.strokeStyle="#fff0b0";ctx.lineWidth=7;ctx.stroke();
  ctx.fillStyle="#23180a";ctx.font="bold 32px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("🎁",0,0);
  ctx.restore();
}
function render(){
  const remaining=remainingPrizeIndexes(), complete=!remaining.length||!available.length;
  $("drawnCount").textContent=state.winners.length;
  $("totalPrizeLabel").textContent=`/ ${state.prizes.length}`;
  $("wheelRound").textContent=`RONDE ${state.winners.length+1}`;
  $("participantCount").textContent=`${available.length} peserta`;
  $("prizeTitle").textContent=state.pendingPrizeIndex===null?"Putar roda untuk memilih hadiah":state.prizes[state.pendingPrizeIndex];
  $("wheelHint").textContent=state.pendingPrizeIndex===null?"Putar roda untuk menentukan hadiah berikutnya":"Hadiah sudah dipilih. Sekarang undi nama pemenang.";
  spinBtn.disabled=spinning||drawing||state.pendingPrizeIndex!==null||complete;
  spinBtn.textContent=state.pendingPrizeIndex!==null?"HADIAH SUDAH DIPILIH":"🎡 PUTAR HADIAH";
  drawBtn.disabled=drawing||spinning||state.pendingPrizeIndex===null||!available.length;
  drawBtn.textContent=state.pendingPrizeIndex===null?"✨ MENUNGGU HADIAH":"✨ MULAI WISH BALL";
  if(state.pendingPrizeIndex!==null){
    $("stageLabel").textContent="HADIAH TERPILIH";
    $("winnerName").textContent="SIAPKAN WISH BALL";
    $("winnerNo").textContent=`Hadiah: ${state.prizes[state.pendingPrizeIndex]}`;
  }else if(state.winners.length){
    const last=state.winners[state.winners.length-1];
    $("stageLabel").textContent="SIAP";
    $("winnerName").textContent=last.name;
    $("winnerNo").textContent=`Pemenang terakhir • ${last.prize}`;
  }else{
    $("stageLabel").textContent=complete?"SELESAI":"SIAP";
    $("winnerName").textContent=complete?"SEMUA UNDIAN SELESAI":"MENUNGGU HADIAH";
    $("winnerNo").textContent=`${available.length} peserta tersedia`;
  }
  renderResults();drawWheel();
}
function renderResults(){
  const el=$("results");
  if(!state.winners.length){el.className="results empty";el.innerHTML='<div class="empty-icon">🏆</div><p>Belum ada pemenang.</p><small>Pemenang akan muncul setelah Wish Ball selesai.</small>';return}
  el.className="results";
  el.innerHTML=state.winners.map((w,i)=>`<div class="result-row"><div class="result-num">${String(i+1).padStart(2,"0")}</div><div><div class="result-prize">${escapeHtml(w.prize)}</div><div class="result-name">${escapeHtml(w.name)}</div><div class="result-meta">No. peserta ${w.no}</div></div></div>`).join("");
}
function spinPrize(){
  if(spinning||drawing||state.pendingPrizeIndex!==null)return;
  const remaining=remainingPrizeIndexes();if(!remaining.length)return;
  spinning=true;spinBtn.disabled=true;spinBtn.textContent="RODA BERPUTAR...";
  const chosen=remaining[secureRandomInt(remaining.length)];
  const n=remaining.length, selectedPosition=remaining.indexOf(chosen), slice=Math.PI*2/n;
  const targetMod=(-(selectedPosition+.5)*slice)%(Math.PI*2);
  const current=((wheelAngle%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
  const desired=((targetMod%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
  const extra= Math.PI*2*(5+secureRandomInt(3));
  const delta=extra+((desired-current+Math.PI*2)%(Math.PI*2));
  const from=wheelAngle,to=wheelAngle+delta,start=performance.now(),duration=5200;
  const animate=now=>{
    const t=Math.min(1,(now-start)/duration),ease=1-Math.pow(1-t,4);
    wheelAngle=from+(to-from)*ease;drawWheel();
    if(t<1)requestAnimationFrame(animate);
    else{
      wheelAngle=to;state.pendingPrizeIndex=chosen;saveState();spinning=false;
      $("prizeTitle").textContent=state.prizes[chosen];
      $("wheelHint").textContent="Hadiah terpilih! Lanjutkan dengan Wish Ball.";
      $("stageLabel").textContent="HADIAH TERPILIH";
      $("winnerName").textContent="SIAPKAN WISH BALL";
      $("winnerNo").textContent=`Hadiah: ${state.prizes[chosen]}`;
      $("wishStage").classList.add("prize-selected");
      render();showToast(`Hadiah terpilih: ${state.prizes[chosen]}`);
    }
  };
  requestAnimationFrame(animate);
}
function startWishBall(){
  if(drawing||spinning||state.pendingPrizeIndex===null||!available.length)return;
  drawing=true;drawBtn.disabled=true;$("wishStage").classList.add("wish-drawing");
  $("stageLabel").textContent="WISH BALL BERPUTAR...";
  $("winnerName").textContent="MENCARI PEMENANG";
  const start=performance.now(),duration=4200;
  const tick=now=>{
    const elapsed=now-start;
    const person=available[secureRandomInt(available.length)];
    $("wishOrb").querySelector("b").textContent=person.name;
    $("winnerName").textContent=person.name;
    $("winnerNo").textContent="Wish Ball sedang memilih...";
    if(elapsed<duration){
      const delay=elapsed<2500?65:elapsed<3400?110:180;
      setTimeout(()=>requestAnimationFrame(tick),delay);
    }else{
      const winner=available[secureRandomInt(available.length)];
      const prizeIndex=state.pendingPrizeIndex,prize=state.prizes[prizeIndex];
      state.winners.push({no:winner.no,name:winner.name,prize,prizeIndex});
      state.pendingPrizeIndex=null;available=available.filter(p=>p.no!==winner.no);
      saveState();drawing=false;$("wishStage").classList.remove("wish-drawing","prize-selected");
      $("wishStage").classList.add("wish-winner");
      $("wishOrb").querySelector("b").textContent="WISH BALL";
      $("stageLabel").textContent="PEMENANG";
      $("winnerName").textContent=winner.name;
      $("winnerNo").textContent=`No. peserta ${winner.no} • ${prize}`;
      renderResults();render();
      $("winnerName").textContent=winner.name;$("winnerNo").textContent=`No. peserta ${winner.no} • ${prize}`;
      showToast(`${winner.name} memenangkan ${prize}`);
      setTimeout(()=>$("wishStage").classList.remove("wish-winner"),1300);
    }
  };
  requestAnimationFrame(tick);
}
function savePrizes(){syncPrizeInputs();saveState();renderPrizeInputs();render();showToast(`${state.prizes.length} hadiah berhasil disimpan.`)}
function resetAll(){
  if(!confirm("Reset semua hasil undian dan kembali ke 0 pemenang? Daftar hadiah tetap disimpan."))return;
  state={prizes:[...state.prizes],winners:[],pendingPrizeIndex:null};resetAvailable();saveState();renderPrizeInputs();render();showToast("Undian di-reset.");
}
function exportCsv(){
  if(!state.winners.length){showToast("Belum ada hasil untuk diekspor.");return}
  const lines=[["Urutan","Hadiah","No Peserta","Nama"].join(",")];
  state.winners.forEach((w,i)=>lines.push([i+1,csv(w.prize),w.no,csv(w.name)].join(",")));
  const blob=new Blob(["\ufeff"+lines.join("\n")],{type:"text/csv;charset=utf-8"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="hasil-doorprize-akhir-tahun-2026.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function csv(v){return `"${String(v).replace(/"/g,'""')}"`}
async function fullscreen(){if(!document.fullscreenElement)await document.documentElement.requestFullscreen?.();else await document.exitFullscreen?.()}
spinBtn.addEventListener("click",spinPrize);
drawBtn.addEventListener("click",startWishBall);
$("savePrizesBtn").addEventListener("click",savePrizes);
$("addPrizeBtn").addEventListener("click",addPrize);
$("resetBtn").addEventListener("click",resetAll);
$("exportBtn").addEventListener("click",exportCsv);
$("fullscreenBtn").addEventListener("click",fullscreen);
document.addEventListener("keydown",e=>{
  if(e.code==="Space"&&!["INPUT","TEXTAREA","BUTTON"].includes(document.activeElement.tagName)){
    e.preventDefault();if(state.pendingPrizeIndex===null)spinPrize();else startWishBall();
  }
});
resetAvailable();renderPrizeInputs();render();
