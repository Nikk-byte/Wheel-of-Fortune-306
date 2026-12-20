const DEFAULT_NAMES = [
  "Andruh Jana","Anghel Ekaterina","Bectoraş Valeria","Botnaruc Arina",
  "Cuţcaia Maria","Ghinda Victoria","Gordaş Renata","Harlan Arina",
  "Hauleac Maria","Jucovscaia Alina","Luchianova Tatiana","Luţenco Arina",
  "Marandici Arina","Maslovschi Alexei","Melnic Anastasia","Motruc Victor",
  "Gherber Anastasia","Pivoda Liudmila","Rasiuc Svetlana","Snigureac Alina",
  "Stîncă Lilia","Strutinscaia Xenia","Tarnavscaia Ana","Vasilieva Xenia",
  "Voitco Corina","Vragaleva Natalia","Zaharciuc Carina","Zelinscaia Victoria"
];
const STORAGE_KEY = "wheel306-participants-v1";
const SECRET_RULE_KEY = "wheel306-secret-rule-enabled-v1";
const REMOVE_WINNERS_KEY = "wheel306-remove-winners-v1";

// СКРЫТОЕ ПРАВИЛО ДЛЯ КОЛЕСА:
// Укажи здесь точные имена участников, которых нельзя выбрать колесом.
// Это правило НЕ отключает участника в общем списке и НЕ влияет на команды.
// Чтобы отменить ограничение, удали имя из массива и снова опубликуй сайт.
const WHEEL_EXCLUDED_NAMES = [
  "Botnaruc Arina",
  "Maslovschi Alexei",
];
let people = loadPeople();
let secretRuleEnabled = loadBooleanSetting(SECRET_RULE_KEY, true);
let removeWinnersFromWheel = loadBooleanSetting(REMOVE_WINNERS_KEY, true);
let rotation = 0;
let spinning = false;
let roundWinners = [];
let spinQueue = [];
let currentSpinTarget = null;
let toastTimer;

const $ = id => document.getElementById(id);
const canvas = $("wheelCanvas");
const ctx = canvas.getContext("2d");
const colors = ["#6c59a8","#d17b8b","#548f9a","#c18b56","#7166b7","#639b7c","#b66d9c","#8c7e55","#5576a6","#a36c60"];

function normalizePeopleOrder(list){
  // Известные участники всегда сохраняют исходный порядок группы.
  // Пользовательские имена остаются в конце в порядке добавления.
  const knownByName = new Map(list.map(person => [person.name.toLocaleLowerCase(), person]));
  const known = DEFAULT_NAMES
    .map(name => knownByName.get(name.toLocaleLowerCase()))
    .filter(Boolean);
  const defaultNames = new Set(DEFAULT_NAMES.map(name => name.toLocaleLowerCase()));
  const custom = list.filter(person => !defaultNames.has(person.name.toLocaleLowerCase()));
  return [...known, ...custom];
}
function loadPeople(){
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved) && saved.length) {
      const cleaned = saved.filter(p => p && typeof p.name === "string").map(p => ({name:p.name, active:p.active !== false}));
      return normalizePeopleOrder(cleaned);
    }
  } catch(e) {}
  return DEFAULT_NAMES.map(name => ({name,active:true}));
}
function savePeople(){
  people = normalizePeopleOrder(people);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(people));
}
function loadBooleanSetting(key, fallback){
  const saved=localStorage.getItem(key);
  return saved===null ? fallback : saved==="true";
}
function activePeople(){ return people.filter(p=>p.active); }
function isWheelExcluded(person){
  const normalize = value => value.trim().toLocaleLowerCase();
  return WHEEL_EXCLUDED_NAMES.some(name => normalize(name) === normalize(person.name));
}
// Участники с секретным ограничением видны на колесе, но не входят в выборку.
function eligibleWheelPeople(){
  return activePeople().filter(p=>(!secretRuleEnabled || !isWheelExcluded(p)) && !roundWinners.some(w=>w.name===p.name));
}
// Это только отображение колеса: победители могут оставаться на нём визуально.
function wheelPeople(){
  return activePeople().filter(p=>!removeWinnersFromWheel || !roundWinners.some(w=>w.name===p.name));
}
function updateSecretButton(){
  const button=$("secretToggle");
  button.classList.toggle("secret-enabled",secretRuleEnabled);
  button.classList.toggle("secret-disabled",!secretRuleEnabled);
  button.setAttribute("aria-pressed",String(secretRuleEnabled));
  button.title="Переключить режим";
  button.setAttribute("aria-label","Переключить режим");
}
function showToast(message){
  const el=$("toast"); el.textContent=message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove("show"),2400);
}
function showPage(name){
  document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
  const page=$("page-"+name); if(page) page.classList.add("active");
  document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===name));
  $("mainNav").classList.remove("open"); $("menuToggle").setAttribute("aria-expanded","false");
  if(name==="home") drawWheel();
  window.scrollTo({top:0,behavior:"smooth"});
}
document.querySelectorAll("[data-page]").forEach(btn=>btn.addEventListener("click",()=>showPage(btn.dataset.page)));
$("menuToggle").addEventListener("click",()=>{
  const open=$("mainNav").classList.toggle("open"); $("menuToggle").setAttribute("aria-expanded",String(open));
});

function drawWheel(){
  const list=wheelPeople();
  const size=canvas.width, center=size/2, radius=size/2-12;
  ctx.clearRect(0,0,size,size);
  if(!list.length){
    ctx.beginPath();ctx.arc(center,center,radius,0,Math.PI*2);ctx.fillStyle="#292d3c";ctx.fill();
    ctx.fillStyle="#b8b0d3";ctx.font="bold 25px Manrope, sans-serif";ctx.textAlign="center";ctx.fillText("Нет активных",center,center);return;
  }
  const slice=Math.PI*2/list.length;
  list.forEach((person,i)=>{
    const start=rotation+i*slice-Math.PI/2, end=start+slice;
    ctx.beginPath();ctx.moveTo(center,center);ctx.arc(center,center,radius,start,end);ctx.closePath();
    ctx.fillStyle=colors[i%colors.length];ctx.fill();
    ctx.strokeStyle="#171923";ctx.lineWidth=3;ctx.stroke();
    ctx.save();ctx.translate(center,center);ctx.rotate(start+slice/2);
    ctx.textAlign="right";ctx.textBaseline="middle";ctx.fillStyle="#fff";
    const fontSize=list.length>22?14:list.length>14?16:19;
    ctx.font=`700 ${fontSize}px Manrope, sans-serif`;
    let label=person.name;
    if(label.length>20) label=label.slice(0,19)+"…";
    ctx.fillText(label,radius-22,0, radius*.52);
    ctx.restore();
  });
  ctx.beginPath();ctx.arc(center,center,radius,0,Math.PI*2);ctx.strokeStyle="#e7dfff";ctx.lineWidth=7;ctx.stroke();
}
function updateCounts(){
  const count=activePeople().length;
  $("activeCount").textContent=count; $("teamActiveCount").textContent=count;
  $("peopleCount").textContent=`${count} / ${people.length}`;
  const eligibleCount=eligibleWheelPeople().length;
  $("spinButton").disabled=spinning||eligibleCount===0;
  $("pickCount").max=Math.max(1,eligibleCount);
  if(Number($("pickCount").value)>eligibleCount && eligibleCount>0) $("pickCount").value=eligibleCount;
  $("teamCount").max=Math.max(2,count);
  const visibilityText=removeWinnersFromWheel?"Выпавшие исчезают с колеса.":"Выпавшие остаются на колесе, но повторно не выбираются.";
  $("spinHint").textContent=`На колесе ${count} активных участников. Доступно для выбора: ${eligibleCount}. ${visibilityText}`;
  $("removeWinnersToggle").checked=removeWinnersFromWheel;
  updateSecretButton();
  renderPeople();
}
function renderPeople(){
  const query=$("searchPeople").value.trim().toLocaleLowerCase();
  const list=$("peopleList"); list.innerHTML="";
  people.forEach((person,index)=>{
    if(query && !person.name.toLocaleLowerCase().includes(query)) return;
    const row=document.createElement("div");row.className="person-row"+(person.active?"":" off");
    const name=document.createElement("div");name.className="person-name";
    const number=document.createElement("span");number.className="person-index";number.textContent=String(index+1).padStart(2,"0");
    name.append(number,document.createTextNode(person.name));
    const controls=document.createElement("div");controls.className="person-controls";
    const label=document.createElement("label");label.className="switch";label.title=person.active?"Отключить участника":"Включить участника";
    const input=document.createElement("input");input.type="checkbox";input.checked=person.active;input.setAttribute("aria-label",(person.active?"Отключить ":"Включить ")+person.name);
    input.addEventListener("change",()=>{person.active=input.checked;savePeople();roundWinners=[];spinQueue=[];renderRound();updateCounts();drawWheel();});
    const track=document.createElement("span");track.className="switch-track";label.append(input,track);
    const remove=document.createElement("button");remove.type="button";remove.className="remove-person";remove.textContent="×";remove.title="Полностью удалить участника";remove.setAttribute("aria-label","Удалить "+person.name);
    remove.addEventListener("click",()=>{
      if(!window.confirm(`Полностью удалить ${person.name} из списка группы? Это действие нельзя отменить.`)) return;
      people=people.filter(p=>p!==person);
      roundWinners=roundWinners.filter(p=>p.name!==person.name);
      spinQueue=spinQueue.filter(p=>p.name!==person.name);
      savePeople();renderRound();updateCounts();drawWheel();showToast("Участник удалён из списка.");
    });
    controls.append(label,remove);
    row.append(name,controls);list.append(row);
  });
}
function renderRound(){
  const box=$("roundResults");box.innerHTML="";
  if(!roundWinners.length){
    box.className="empty-state";box.innerHTML='<span class="empty-icon">◎</span><p>Пока никого не выбрали</p><small>Результаты появятся здесь после вращения.</small>';
    $("resetRound").disabled=true;return;
  }
  box.className="winner-list";
  roundWinners.forEach((person,i)=>{
    const item=document.createElement("div");item.className="winner-item";
    item.innerHTML=`<span class="winner-number">${i+1}</span><strong></strong><span class="winner-star">✦</span>`;
    item.querySelector("strong").textContent=person.name;box.append(item);
  });
  $("resetRound").disabled=false;
}
function startSpin(){
  if(spinning)return;
  const available=eligibleWheelPeople();
  const requested=Math.max(1,Math.floor(Number($("pickCount").value)||1));
  if(!available.length){showToast("Все активные участники уже выбраны. Начни новый выбор.");return;}
  if(requested>available.length){showToast(`Доступно только ${available.length} участн.`);return;}
  spinQueue=available.slice();
  for(let i=spinQueue.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[spinQueue[i],spinQueue[j]]=[spinQueue[j],spinQueue[i]];}
  spinQueue=spinQueue.slice(0,requested);
  spinNext();
}
function spinNext(){
  if(!spinQueue.length){
    showFinalResults();return;
  }
  const list=wheelPeople();
  if(!list.length)return;
  const winner=spinQueue.shift();
  const index=list.findIndex(p=>p.name===winner.name);
  if(index<0){showToast("Не удалось найти участника на колесе. Начни новый выбор.");spinQueue=[];spinning=false;return;}
  const slice=Math.PI*2/list.length;
  const targetIndex=index;
  const currentNorm=((rotation%(Math.PI*2))+(Math.PI*2))%(Math.PI*2);
  const desiredNorm=(((Math.PI*2)-(targetIndex+.5)*slice)%(Math.PI*2));
  let delta=(desiredNorm-currentNorm+Math.PI*2)%(Math.PI*2);
  delta+=Math.PI*2*(5+Math.floor(Math.random()*3));
  const start=rotation, end=rotation+delta, duration=4200+Math.random()*700, startTime=performance.now();
  spinning=true;$("spinButton").disabled=true;
  function animate(now){
    const t=Math.min(1,(now-startTime)/duration), eased=1-Math.pow(1-t,5);
    rotation=start+(end-start)*eased;drawWheel();
    if(t<1){requestAnimationFrame(animate);}
    else{
      rotation=end%(Math.PI*2);spinning=false;
      roundWinners.push(winner);renderRound();drawWheel();$("spinButton").disabled=false;
      if(spinQueue.length){setTimeout(spinNext,650);}else{setTimeout(showFinalResults,500);}
    }
  }
  requestAnimationFrame(animate);
}
function showFinalResults(){
  $("finalResults").innerHTML="";
  roundWinners.forEach((p,i)=>{
    const card=document.createElement("div");card.className="final-person";
    const label=document.createElement("span");label.textContent=`УЧАСТНИК №${i+1}`;
    card.append(label,document.createTextNode(p.name));$("finalResults").append(card);
  });
  showPage("result");
}
function resetRound(){
  roundWinners=[];spinQueue=[];renderRound();drawWheel();showPage("home");showToast("Можно начинать новый выбор.");
}
function shuffle(array){
  const a=array.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;
}
function makeTeams(){
  const list=shuffle(activePeople());
  const count=Math.floor(Number($("teamCount").value)||2);
  if(list.length<2){showToast("Нужно хотя бы два активных участника.");return;}
  if(count<2||count>list.length){showToast(`Укажи от 2 до ${list.length} команд.`);return;}
  const teams=Array.from({length:count},()=>[]);
  list.forEach((p,i)=>teams[i%count].push(p));
  const output=$("teamsOutput");output.innerHTML="";
  teams.forEach((team,i)=>{
    const card=document.createElement("section");card.className="team-card";
    const heading=document.createElement("h3");heading.textContent=`КОМАНДА ${i+1} · ${team.length} чел.`;
    card.append(heading);
    team.forEach(p=>{const row=document.createElement("div");row.className="team-member";row.textContent=p.name;card.append(row);});
    output.append(card);
  });
}
function addPerson(){
  const input=$("newPerson"),name=input.value.trim();
  if(!name){showToast("Введи имя участника.");return;}
  if(people.some(p=>p.name.toLocaleLowerCase()===name.toLocaleLowerCase())){showToast("Такой участник уже есть в списке.");return;}
  people.push({name,active:true});savePeople();input.value="";updateCounts();drawWheel();showToast("Участник добавлен.");
}

$("spinButton").addEventListener("click",startSpin);
$("resetRound").addEventListener("click",resetRound);
$("resultAgain").addEventListener("click",resetRound);
$("backHome").addEventListener("click",()=>showPage("home"));
$("searchPeople").addEventListener("input",renderPeople);
$("enableAll").addEventListener("click",()=>{people.forEach(p=>p.active=true);savePeople();roundWinners=[];updateCounts();drawWheel();renderRound();showToast("Все участники включены.");});
$("disableAll").addEventListener("click",()=>{people.forEach(p=>p.active=false);savePeople();roundWinners=[];updateCounts();drawWheel();renderRound();showToast("Все участники отключены.");});
$("addPerson").addEventListener("click",addPerson);
$("newPerson").addEventListener("keydown",e=>{if(e.key==="Enter")addPerson();});
$("makeTeams").addEventListener("click",makeTeams);
$("teamMinus").addEventListener("click",()=>{$("teamCount").value=Math.max(2,(Number($("teamCount").value)||2)-1);});
$("teamPlus").addEventListener("click",()=>{$("teamCount").value=Math.min(activePeople().length,(Number($("teamCount").value)||2)+1);});
$("pickCount").addEventListener("change",()=>{const max=Math.max(1,eligibleWheelPeople().length);$("pickCount").value=Math.min(max,Math.max(1,Number($("pickCount").value)||1));});
$("secretToggle").addEventListener("click",()=>{
  if(spinning||spinQueue.length)return;
  secretRuleEnabled=!secretRuleEnabled;
  localStorage.setItem(SECRET_RULE_KEY,String(secretRuleEnabled));
  updateCounts();drawWheel();
});
$("removeWinnersToggle").addEventListener("change",event=>{
  if(spinning){event.target.checked=removeWinnersFromWheel;return;}
  removeWinnersFromWheel=event.target.checked;
  localStorage.setItem(REMOVE_WINNERS_KEY,String(removeWinnersFromWheel));
  updateCounts();drawWheel();
  showToast(removeWinnersFromWheel?"Выпавшие будут исчезать с колеса.":"Выпавшие останутся видимыми на колесе.");
});

updateCounts();renderRound();drawWheel();
