const INITIAL_PRIZE_COUNT = 20;
const STORAGE_KEY = "doorprize-akhir-tahun-2026-v1";
const makeDefaultPrize = i => `Doorprize ${String(i+1).padStart(2,"0")}`;

let state = loadState();
let available = [];
let drawing = false;

const $ = id => document.getElementById(id);
const prizeTitle = $("prizeTitle"), winnerName = $("winnerName"), winnerNo = $("winnerNo");
const stageLabel = $("stageLabel"), drawnCount = $("drawnCount"), results = $("results");
const drawBtn = $("drawBtn"), nextBtn = $("nextBtn"), prizeInputs = $("prizeInputs");

function loadState(){
  try{
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if(saved && Array.isArray(saved.prizes) && Array.isArray(saved.winners)){
      return {prizes:saved.prizes.map((x,i)=>String(x || makeDefaultPrize(i))), winners:saved.winners};
    }
  }catch(e){}
  return {prizes:Array.from({length:INITIAL_PRIZE_COUNT},(_,i)=>makeDefaultPrize(i)), winners:[]};
}
function saveState(){localStorage.setItem(STORAGE_KEY, JSON.stringify(state))}
function resetAvailable(){
  const used = new Set(state.winners.map(w => w.no));
  available = window.PARTICIPANTS.filter(p => !used.has(p.no));
}
function currentIndex(){return state.winners.length}
function currentPrize(){return state.prizes[currentIndex()] || `Doorprize ${String(currentIndex()+1).padStart(2,"0")}`}
function syncPrizeInputs(){
  document.querySelectorAll("[data-prize]").forEach(input=>{
    const i=Number(input.dataset.prize);
    if(i>=0 && i<state.prizes.length) state.prizes[i]=input.value.trim() || makeDefaultPrize(i);
  });
}
function renderPrizeInputs(){
  prizeInputs.innerHTML="";
  state.prizes.forEach((prize,i)=>{
    const wrap=document.createElement("div"); wrap.className="prize-item";
    const number=document.createElement("span"); number.textContent=String(i+1).padStart(2,"0");
    const input=document.createElement("input");
    input.type="text"; input.dataset.prize=String(i); input.value=prize;
    input.setAttribute("aria-label",`Nama hadiah ${i+1}`);
    input.placeholder=`Nama Hadiah ${i+1}`;
    const remove=document.createElement("button");
    remove.type="button"; remove.className="remove-prize"; remove.textContent="×";
    remove.title=`Hapus Hadiah ${i+1}`; remove.setAttribute("aria-label",`Hapus Hadiah ${i+1}`);
    remove.disabled=i<state.winners.length;
    remove.addEventListener("click",()=>removePrize(i));
    wrap.append(number,input,remove); prizeInputs.appendChild(wrap);
  });
  $("prizeCount").textContent=`${state.prizes.length} hadiah`;
}
function addPrize(){
  if(drawing) return;
  syncPrizeInputs(); state.prizes.push(makeDefaultPrize(state.prizes.length));
  saveState(); renderPrizeInputs(); render();
  const inputs=prizeInputs.querySelectorAll("[data-prize]");
  inputs[inputs.length-1]?.focus(); showToast("Kolom hadiah berhasil ditambahkan.");
}
function removePrize(index){
  if(drawing || index<state.winners.length || index>=state.prizes.length) return;
  syncPrizeInputs();
  if(!confirm(`Hapus Hadiah ${String(index+1).padStart(2,"0")}?`)) return;
  state.prizes.splice(index,1); saveState(); renderPrizeInputs(); render();
  showToast("Kolom hadiah berhasil dihapus.");
}
function render(){
  const idx=currentIndex();
  prizeTitle.textContent=idx<state.prizes.length?currentPrize():"SEMUA HADIAH SELESAI";
  drawnCount.textContent=idx;
  if(idx>=state.prizes.length){
    stageLabel.textContent="SELESAI";
    winnerName.textContent="SELAMAT! 🎉";
    winnerNo.textContent=`${state.winners.length} pemenang sudah terpilih`;
    drawBtn.disabled=true; nextBtn.disabled=true;
  }else{
    drawBtn.disabled=drawing;
    nextBtn.disabled=true;
    if(!drawing && idx===0){stageLabel.textContent="SIAP DIUNDI";winnerName.textContent="TEKAN “UNDI SEKARANG”";winnerNo.textContent=`${available.length} peserta tersedia`;}
    else if(!drawing){stageLabel.textContent="HADIAH BERIKUTNYA";winnerName.textContent="SIAP";winnerNo.textContent=`${available.length} peserta tersedia`;}
  }
  renderResults();
}
function renderResults(){
  if(!state.winners.length){
    results.className="results empty";
    results.innerHTML='<div class="empty-icon">🏆</div><p>Belum ada pemenang.</p><small>Hasil akan muncul di sini.</small>';
    return;
  }
  results.className="results";
  results.innerHTML=state.winners.map((w,i)=>`
    <div class="result-row">
      <div class="result-num">${String(i+1).padStart(2,"0")}</div>
      <div>
        <div class="result-prize">${escapeHtml(w.prize)}</div>
        <div class="result-name">${escapeHtml(w.name)}</div>
        <div class="result-meta">No. peserta ${w.no}</div>
      </div>
    </div>`).join("");
  results.scrollTop=results.scrollHeight;
}
function secureRandomInt(max){
  if(max<=1)return 0;
  const a=new Uint32Array(1);
  const limit=Math.floor(0x100000000/max)*max;
  do{crypto.getRandomValues(a)}while(a[0]>=limit);
  return a[0]%max;
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]))}
function escapeAttr(s){return escapeHtml(s).replace(/`/g,"&#096;")}
function showToast(msg){
  const t=$("toast");t.textContent=msg;t.classList.add("show");
  clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>t.classList.remove("show"),2200);
}

async function draw(){
  if(drawing || currentIndex()>=state.prizes.length || !available.length)return;
  drawing=true;drawBtn.disabled=true;nextBtn.disabled=true;
  const prize=currentPrize();
  stageLabel.textContent="MENGUNDI...";
  $("winnerStage").classList.add("drawing");
  const duration=2200, start=performance.now();
  let last="";
  const tick=now=>{
    const elapsed=now-start;
    const pool=available;
    const p=pool[secureRandomInt(pool.length)];
    winnerName.textContent=p.name;
    winnerNo.textContent=`No. peserta ${p.no}`;
    if(elapsed<duration){
      const delay=elapsed<1300?70:elapsed<1800?110:170;
      setTimeout(()=>requestAnimationFrame(tick),delay);
    }else finishDraw();
  };
  requestAnimationFrame(tick);
  function finishDraw(){
    const winner=available[secureRandomInt(available.length)];
    const record={no:winner.no,name:winner.name,prize};
    state.winners.push(record); available=available.filter(p=>p.no!==winner.no);
    saveState(); drawing=false;
    $("winnerStage").classList.remove("drawing");$("winnerStage").classList.add("celebrate");
    stageLabel.textContent="PEMENANG";
    winnerName.textContent=winner.name;
    winnerNo.textContent=`No. peserta ${winner.no}`;
    drawBtn.disabled=true;nextBtn.disabled=currentIndex()>=state.prizes.length;
    renderResults();drawnCount.textContent=currentIndex();
    if(currentIndex()<state.prizes.length){
      prizeTitle.textContent=currentPrize();
      setTimeout(()=>{$("winnerStage").classList.remove("celebrate");nextBtn.disabled=false},650);
    }else render();
  }
}
function nextPrize(){
  if(currentIndex()<state.prizes.length){render();$("winnerStage").scrollIntoView({behavior:"smooth",block:"center"});}
}
function savePrizes(){
  syncPrizeInputs(); saveState(); render(); renderPrizeInputs();
  showToast(`Nama ${state.prizes.length} hadiah berhasil disimpan.`);
}
function resetAll(){
  if(!confirm("Reset semua hasil undian dan kembali ke 0 pemenang?"))return;
  state={prizes:[...state.prizes],winners:[]};saveState();resetAvailable();render();
  showToast("Undian sudah di-reset.");
}
function exportCsv(){
  if(!state.winners.length){showToast("Belum ada hasil untuk diekspor.");return}
  const lines=[["Urutan","Hadiah","No Peserta","Nama"].join(",")];
  state.winners.forEach((w,i)=>lines.push([i+1,csv(w.prize),w.no,csv(w.name)].join(",")));
  const blob=new Blob(["\ufeff"+lines.join("\n")],{type:"text/csv;charset=utf-8"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="hasil-doorprize-akhir-tahun-2026.csv";a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function csv(v){return `"${String(v).replace(/"/g,'""')}"`}
async function fullscreen(){
  if(!document.fullscreenElement) await document.documentElement.requestFullscreen?.();
  else await document.exitFullscreen?.();
}
drawBtn.addEventListener("click",draw);
nextBtn.addEventListener("click",nextPrize);
$("savePrizesBtn").addEventListener("click",savePrizes);
$("addPrizeBtn").addEventListener("click",addPrize);
$("resetBtn").addEventListener("click",resetAll);
$("exportBtn").addEventListener("click",exportCsv);
$("fullscreenBtn").addEventListener("click",fullscreen);
document.addEventListener("keydown",e=>{
  if(e.code==="Space" && !["INPUT","TEXTAREA"].includes(document.activeElement.tagName)){
    e.preventDefault(); if(!drawing) draw();
  }
});
resetAvailable();renderPrizeInputs();render();
