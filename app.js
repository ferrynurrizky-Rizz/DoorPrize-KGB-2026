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
      const winners = saved.winners.map((w,i)=>({
        ...w,
        prizeIndex: Number.isInteger(w.prizeIndex) ? w.prizeIndex : i
      }));
      return {
        prizes:saved.prizes.map((x,i)=>String(x || makeDefaultPrize(i))),
        winners,
        pendingPrizeIndex:Number.isInteger(saved.pendingPrizeIndex) ? saved.pendingPrizeIndex : null
      };
    }
  }catch(e){}
  return {prizes:Array.from({length:INITIAL_PRIZE_COUNT},(_,i)=>makeDefaultPrize(i)), winners:[], pendingPrizeIndex:null};
}
function saveState(){localStorage.setItem(STORAGE_KEY, JSON.stringify(state))}
function resetAvailable(){
  const used = new Set(state.winners.map(w => w.no));
  available = window.PARTICIPANTS.filter(p => !used.has(p.no));
}
function currentIndex(){return state.winners.length}
function usedPrizeIndexes(){
  return new Set(state.winners.map((w,i)=>Number.isInteger(w.prizeIndex)?w.prizeIndex:i));
}
function remainingPrizeIndexes(){
  const used=usedPrizeIndexes();
  return state.prizes.map((_,i)=>i).filter(i=>!used.has(i));
}
function currentPrize(){
  return state.pendingPrizeIndex===null ? "Hadiah belum dipilih" : state.prizes[state.pendingPrizeIndex];
}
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
    remove.disabled=i<state.winners.length || i===state.pendingPrizeIndex;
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
  if(drawing || index<state.winners.length || index===state.pendingPrizeIndex || index>=state.prizes.length) return;
  syncPrizeInputs();
  if(!confirm(`Hapus Hadiah ${String(index+1).padStart(2,"0")}?`)) return;
  state.prizes.splice(index,1); saveState(); renderPrizeInputs(); render();
  showToast("Kolom hadiah berhasil dihapus.");
}
function render(){
  const remaining=remainingPrizeIndexes();
  const complete=remaining.length===0 || available.length===0;
  drawnCount.textContent=state.winners.length;
  $("drawnCount").nextElementSibling.textContent=`/ ${state.prizes.length}`;
  prizeTitle.textContent=state.pendingPrizeIndex===null
    ? (complete ? "SEMUA HADIAH SELESAI" : "Hadiah akan diacak")
    : state.prizes[state.pendingPrizeIndex];

  nextBtn.hidden=true;
  nextBtn.disabled=true;
  if(complete && state.pendingPrizeIndex===null){
    stageLabel.textContent="SELESAI";
    winnerName.textContent="SELAMAT! 🎉";
    winnerNo.textContent=`${state.winners.length} pemenang sudah terpilih`;
    drawBtn.disabled=true;
    drawBtn.textContent="🎉 UNDIAN SELESAI";
  }else if(state.pendingPrizeIndex!==null){
    drawBtn.disabled=drawing;
    drawBtn.textContent="🎉 UNDI PEMENANG";
    if(!drawing){
      stageLabel.textContent="HADIAH TERPILIH";
      winnerName.textContent=state.prizes[state.pendingPrizeIndex];
      winnerNo.textContent="Hadiah sudah keluar — lanjut undi nama peserta";
    }
  }else{
    drawBtn.disabled=drawing;
    drawBtn.textContent="🎁 PILIH HADIAH";
    if(!drawing){
      if(state.winners.length){
        const last=state.winners[state.winners.length-1];
        stageLabel.textContent="PEMENANG TERAKHIR";
        winnerName.textContent=last.name;
        winnerNo.textContent=`${last.prize} • No. peserta ${last.no}`;
      }else{
        stageLabel.textContent="TAHAP 1 — PENGUNDIAN HADIAH";
        winnerName.textContent="SIAP";
        winnerNo.textContent=`${remaining.length} hadiah dan ${available.length} peserta tersedia`;
      }
    }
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
  if(drawing || !available.length) return;
  const remaining=remainingPrizeIndexes();
  if(state.pendingPrizeIndex===null && !remaining.length) return;
  drawing=true;drawBtn.disabled=true;nextBtn.disabled=true;
  $("winnerStage").classList.remove("celebrate");
  $("winnerStage").classList.add("drawing");
  const duration=2200, start=performance.now();

  if(state.pendingPrizeIndex===null){
    // Tahap pertama: acak hadiah, belum mengundi peserta.
    stageLabel.textContent="MENGACAK HADIAH...";
    drawBtn.textContent="MENGACAK HADIAH...";
    const tick=now=>{
      const elapsed=now-start;
      const index=remaining[secureRandomInt(remaining.length)];
      winnerName.textContent=state.prizes[index];
      winnerNo.textContent="Memilih hadiah secara acak...";
      if(elapsed<duration){
        const delay=elapsed<1300?70:elapsed<1800?110:170;
        setTimeout(()=>requestAnimationFrame(tick),delay);
      }else{
        const selected=remaining[secureRandomInt(remaining.length)];
        state.pendingPrizeIndex=selected;
        saveState();
        drawing=false;
        $("winnerStage").classList.remove("drawing");
        $("winnerStage").classList.add("celebrate");
        prizeTitle.textContent=state.prizes[selected];
        stageLabel.textContent="HADIAH TERPILIH";
        winnerName.textContent=state.prizes[selected];
        winnerNo.textContent="Hadiah sudah keluar — tekan UNDI PEMENANG";
        drawBtn.disabled=false;
        drawBtn.textContent="🎉 UNDI PEMENANG";
      }
    };
    requestAnimationFrame(tick);
    return;
  }

  // Tahap kedua: hadiah sudah ditentukan, sekarang acak nama peserta.
  const prizeIndex=state.pendingPrizeIndex;
  const prize=state.prizes[prizeIndex];
  stageLabel.textContent="MENGUNDI NAMA PESERTA...";
  drawBtn.textContent="MENGUNDI PESERTA...";
  const tick=now=>{
    const elapsed=now-start;
    const person=available[secureRandomInt(available.length)];
    winnerName.textContent=person.name;
    winnerNo.textContent=`No. peserta ${person.no}`;
    if(elapsed<duration){
      const delay=elapsed<1300?70:elapsed<1800?110:170;
      setTimeout(()=>requestAnimationFrame(tick),delay);
    }else{
      const winner=available[secureRandomInt(available.length)];
      const record={no:winner.no,name:winner.name,prize,prizeIndex};
      state.winners.push(record);
      state.pendingPrizeIndex=null;
      available=available.filter(person=>person.no!==winner.no);
      saveState();drawing=false;
      $("winnerStage").classList.remove("drawing");
      $("winnerStage").classList.add("celebrate");
      stageLabel.textContent="PEMENANG";
      winnerName.textContent=winner.name;
      winnerNo.textContent=`No. peserta ${winner.no}`;
      renderResults();
      render();
      drawBtn.disabled=remainingPrizeIndexes().length===0 || available.length===0;
      drawBtn.textContent=drawBtn.disabled?"🎉 UNDIAN SELESAI":"🎁 PILIH HADIAH BERIKUTNYA";
    }
  };
  requestAnimationFrame(tick);
}
function savePrizes(){
  syncPrizeInputs(); saveState(); render(); renderPrizeInputs();
  showToast(`${state.prizes.length} hadiah berhasil disimpan.`);
}
function resetAll(){
  if(!confirm("Reset semua hasil undian dan kembali ke 0 pemenang?"))return;
  state={prizes:[...state.prizes],winners:[],pendingPrizeIndex:null};saveState();resetAvailable();render();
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
