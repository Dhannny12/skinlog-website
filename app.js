'use strict';

const STORAGE_KEY = 'skinlog-data-v1';
const DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTH_NAMES = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const $ = (id) => document.getElementById(id);

function todayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
function parseDate(key) {
  const [y,m,d] = key.split('-').map(Number);
  return new Date(y, m-1, d, 12, 0, 0);
}
function formatDate(date, options = {day:'numeric', month:'long', year:'numeric'}) {
  return new Intl.DateTimeFormat('id-ID', options).format(date);
}
function formatTime(date) {
  return new Intl.DateTimeFormat('id-ID', {hour:'2-digit', minute:'2-digit', day:'2-digit', month:'short', year:'numeric'}).format(date);
}
function escapeHTML(value='') {
  return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
function defaultState() {
  return { profile:{}, checks:{}, progress:[], updatedAt:null, lastLogin:null };
}
function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return parsed && typeof parsed === 'object' ? {...defaultState(), ...parsed} : defaultState();
  } catch { return defaultState(); }
}
let state = loadState();
const sessionLogin = new Date();
state.lastLogin = sessionLogin.toISOString();
saveState();
let currentRoutineTab = 'am';
let visibleMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let selectedCalendarDate = todayKey();
let apiConnected = false;
let chatHistory = [];
let toastTimer;

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch { $('storageStatus').textContent = 'STORAGE FULL'; }
}
function showToast(message) {
  const toast = $('toast'); toast.textContent = message; toast.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}
function activeConcerns() {
  return [...document.querySelectorAll('#concernChoices input:checked')].map(input => input.value);
}
function profileFromForm() {
  return {
    fullName: $('fullName').value.trim(), birthDate: $('birthDate').value,
    pronouns: $('pronouns').value, skinType: $('skinType').value,
    sensitivity: $('sensitivity').value, oilArea: $('oilArea').value,
    acneType: $('acneType').value, concerns: activeConcerns(),
    skinGoal: $('skinGoal').value.trim(), currentProducts: $('currentProducts').value.trim(),
    skinNotes: $('skinNotes').value.trim()
  };
}
function selectedProfileConcerns() { return state.profile?.concerns || []; }
function hasConcern(...items) { return items.some(item => selectedProfileConcerns().includes(item)); }

function buildPlan(profile = state.profile || {}) {
  const concerns = profile.concerns || [];
  const sensitive = profile.sensitivity === 'Tinggi';
  const moderate = profile.sensitivity === 'Sedang';
  const acneDeep = profile.acneType === 'Nodul/kistik';
  const acneInflamed = ['Papula/pustula','Campuran'].includes(profile.acneType) || concerns.includes('Jerawat');
  const comedones = ['Komedo'].includes(profile.acneType) || concerns.includes('Komedo') || concerns.includes('Beruntusan') || concerns.includes('Tekstur tidak merata');
  const darkMarks = concerns.includes('Bekas jerawat kehitaman');
  const dull = concerns.includes('Kusam');
  const dry = profile.skinType === 'Kering' || concerns.includes('Kulit terasa kering');
  let active = null;
  let focus = 'Basic skincare & skin barrier';
  let activeNote = 'Belum perlu bahan aktif tambahan. Fokuskan rutinitas pada cleanser lembut, moisturizer, dan sunscreen.';
  let activeDays = [];
  let caution = 'Perkenalkan produk baru satu per satu, lakukan patch test, dan hentikan bila muncul rasa terbakar, bengkak, atau iritasi yang menetap.';

  if (sensitive) {
    focus = 'Calm skin & repair skin barrier';
    activeNote = 'Tunda exfoliating acid, retinoid, dan bahan aktif baru selama sekitar 2–3 minggu atau sampai kulit terasa stabil. Prioritaskan formula lembut tanpa pewangi.';
    caution = 'Karena kulit mudah gatal/perih/merah, jangan mulai bahan aktif dulu. Bila iritasi menetap atau memburuk, konsultasikan ke dokter kulit.';
  } else if (acneDeep) {
    focus = 'Acne evaluation & gentle barrier care';
    activeNote = 'Jerawat besar, dalam, atau nyeri sebaiknya dinilai dokter kulit. Jangan mengandalkan exfoliant atau memencet jerawat. Sementara itu gunakan basic skincare yang lembut.';
    caution = 'Jerawat nodul/kistik berisiko meninggalkan jaringan parut. Jadwalkan konsultasi dokter kulit; hindari memencet dan jangan menumpuk bahan aktif.';
  } else if (acneInflamed) {
    focus = 'Acne care';
    active = {name:'Benzoyl peroxide 2.5%', purpose:'Membantu mengurangi bakteri dan peradangan jerawat.', use:'Mulai tipis pada area berjerawat 1 malam per minggu; bila toleran, tingkatkan maksimal 2 malam per minggu sesuai petunjuk produk.', warning:'Dapat menyebabkan kering/iritasi dan memudarkan kain. Hindari area mata, bibir, dan kulit luka.'};
    activeDays = moderate ? [2] : [2,5];
    activeNote = `${active.name} dapat dipertimbangkan untuk jerawat meradang. Mulai satu malam per minggu; tambah menjadi dua malam hanya bila kulit toleran.`;
  } else if (comedones) {
    focus = 'Clogged pores & skin texture';
    active = {name:'Salicylic acid (BHA) 0.5–2%', purpose:'Membantu membersihkan sumbatan pori dan komedo.', use:'Mulai 1 malam per minggu pada kulit kering setelah cleansing. Bila toleran, pertimbangkan 2 malam per minggu.', warning:'Jangan dipakai bersamaan dengan exfoliant/retinoid lain pada malam yang sama. Hindari jika kulit sedang iritasi.'};
    activeDays = moderate ? [2] : [2,5];
    activeNote = `${active.name} bisa membantu komedo/pori tersumbat. Mulai 1 malam per minggu dan naikkan perlahan bila tidak iritasi.`;
  } else if (darkMarks) {
    focus = 'Post-acne marks & even tone';
    active = {name:'Azelaic acid 10%', purpose:'Dapat membantu tampilan bekas kehitaman dan kemerahan pascajerawat.', use:'Mulai 1 malam per minggu; tingkatkan perlahan menjadi 2 malam bila kulit toleran.', warning:'Dapat terasa tingling/perih pada sebagian orang. Jangan gunakan pada kulit yang sedang iritasi.'};
    activeDays = moderate ? [2] : [2,5];
    activeNote = `${active.name} dapat dipertimbangkan untuk bekas kehitaman. Sunscreen setiap pagi tetap menjadi langkah paling penting.`;
  } else if (dull) {
    focus = 'Hydration & healthy-looking skin';
    active = {name:'Niacinamide 4–5% (opsional)', purpose:'Dapat membantu mendukung skin barrier dan tampilan warna kulit lebih merata.', use:'Mulai 2–3 kali per minggu setelah moisturizer atau sesuai petunjuk produk.', warning:'Tidak wajib. Jika muncul iritasi, hentikan. Pilih formula sederhana tanpa banyak bahan aktif lain.'};
    activeDays = moderate ? [2] : [2,5];
    activeNote = 'Niacinamide 4–5% dapat menjadi tambahan opsional. Tidak wajib bila basic skincare belum konsisten.';
  }
  const am = [
    {id:'cleanser-am', title:'Gentle cleanser', detail:dry ? 'Gunakan pembersih lembut; pagi hari boleh cukup bilas air jika kulit terasa sangat kering.' : 'Bersihkan wajah dengan cleanser lembut, tanpa scrub dan tanpa rasa kesat berlebihan.', label:'CLEANSE'},
    {id:'moisturizer-am', title:'Moisturizer', detail:dry ? 'Pilih krim dengan ceramide, glycerin, atau hyaluronic acid.' : 'Pilih tekstur ringan, non-comedogenic, dan tanpa pewangi bila mudah sensitif.', label:'HYDRATE'},
    {id:'sunscreen-am', title:'Sunscreen SPF 30–50', detail:'Gunakan merata sebagai langkah terakhir. Reapply sekitar setiap 2 jam saat di luar ruangan atau setelah berkeringat/berenang.', label:'PROTECT'}
  ];
  const pm = [
    {id:'cleanser-pm', title:'Gentle cleanser', detail:'Bersihkan sunscreen, minyak, dan kotoran dengan lembut. Tidak perlu menggosok wajah.', label:'CLEANSE'},
    {id:'moisturizer-pm', title:'Moisturizer', detail:'Oleskan saat kulit masih sedikit lembap untuk membantu menjaga hidrasi.', label:'REPAIR'}
  ];
  const weekly = [
    {day:'Senin', short:'Sen', task:'Basic routine', note:'Fokus cleanser, moisturizer, dan sunscreen.', active:false},
    {day:'Selasa', short:'Sel', task:active && activeDays.includes(2) ? 'Active night' : 'Recovery night', note:active && activeDays.includes(2) ? `Gunakan ${active.name} sesuai petunjuk.` : 'Pulihkan skin barrier dengan moisturizer.', active:!!(active && activeDays.includes(2))},
    {day:'Rabu', short:'Rab', task:'Recovery night', note:'Tidak perlu exfoliant. Fokus hidrasi.', active:false},
    {day:'Kamis', short:'Kam', task:'Basic routine', note:'Jaga rutinitas sederhana dan konsisten.', active:false},
    {day:'Jumat', short:'Jum', task:active && activeDays.includes(5) ? 'Active night' : 'Recovery night', note:active && activeDays.includes(5) ? `Gunakan ${active.name} bila kulit toleran.` : 'Pulihkan skin barrier dengan moisturizer.', active:!!(active && activeDays.includes(5))},
    {day:'Sabtu', short:'Sab', task:'Gentle care', note:'Ganti sarung bantal dan bersihkan alat yang menyentuh wajah.', active:false},
    {day:'Minggu', short:'Min', task:'Skin review', note:'Evaluasi reaksi kulit; jangan menambah produk baru sekaligus.', active:false}
  ];
  const needs = [
    {icon:'◌',title:'Gentle cleanser',desc:'Pembersih lembut, pH seimbang, tidak membuat kulit terasa tertarik.'},
    {icon:'◍',title:'Moisturizer',desc:'Non-comedogenic; cari ceramide/glycerin untuk mendukung skin barrier.'},
    {icon:'☼',title:'Sunscreen SPF 30–50',desc:'Broad spectrum, nyaman dipakai dan digunakan setiap pagi.'}
  ];
  if (active) needs.push({icon:'✳',title:active.name,desc:`Opsional sesuai fokus: ${active.purpose} Mulai perlahan; tidak wajib bila kulit belum siap.`});
  if (sensitive) needs.push({icon:'♡',title:'Fragrance-free basics',desc:'Prioritaskan formula sederhana tanpa parfum dan hindari scrub atau toner exfoliating.'});
  if (dry) needs.push({icon:'◒',title:'Barrier support',desc:'Pilih moisturizer lebih rich dengan ceramide, glycerin, atau petrolatum bila cocok.'});
  if (acneDeep) needs.push({icon:'+',title:'Dermatologist review',desc:'Jerawat besar/dalam/nyeri perlu evaluasi agar risiko bekas luka lebih rendah.'});
  const profileComplete = Boolean(profile.skinType && profile.sensitivity && profile.concerns?.length);
  return {focus,active,activeDays,activeNote,caution,am,pm,weekly,needs,profileComplete,summary:profileComplete ? `Rencana berfokus pada ${focus.toLowerCase()}. Pertahankan basic skincare setiap hari dan kenalkan tambahan secara bertahap.` : 'Lengkapi jenis kulit, sensitivitas, dan concern untuk mendapatkan rekomendasi yang lebih personal.'};
}
function taskListForDate(key, period, plan = buildPlan()) {
  if (period === 'am') return [...plan.am];
  const dayNumber = parseDate(key).getDay() === 0 ? 7 : parseDate(key).getDay();
  if (plan.active && plan.activeDays.includes(dayNumber)) {
    return [plan.pm[0], {id:'active-treatment',title:plan.active.name,detail:plan.active.use,label:'TARGETED CARE'}, plan.pm[1]];
  }
  return [...plan.pm];
}
function dayTasks(key) {
  const plan = buildPlan();
  return [...taskListForDate(key,'am',plan).map(t=>({...t,period:'am'})), ...taskListForDate(key,'pm',plan).map(t=>({...t,period:'pm'}))];
}
function isChecked(key, id) { return Boolean(state.checks?.[key]?.[id]); }
function setChecked(key, id, checked) {
  state.checks[key] ||= {}; state.checks[key][id] = checked; saveState();
  renderDashboard(); renderCalendar(); renderTrackerStats();
}
function calculateDay(key) {
  const tasks = dayTasks(key);
  const done = tasks.filter(task => isChecked(key, task.id)).length;
  return {total:tasks.length,done,percent:tasks.length ? Math.round(done/tasks.length*100) : 0};
}
function monthKeys(year, month) {
  const total = new Date(year, month+1, 0).getDate();
  return Array.from({length:total}, (_,i)=>todayKey(new Date(year,month,i+1)));
}
function monthSummary(year,month) {
  const now = new Date();
  const keys = monthKeys(year,month).filter(k => parseDate(k) <= new Date(now.getFullYear(),now.getMonth(),now.getDate(),23,59,59));
  let total=0,done=0,complete=0;
  for(const key of keys){const d=calculateDay(key);total+=d.total;done+=d.done;if(d.total>0&&d.done===d.total)complete++;}
  return {total,done,complete,percent:total?Math.round(done/total*100):0};
}
function monthStreak(year,month) {
  const keys=monthKeys(year,month); let best=0,run=0;
  for(const key of keys){const d=calculateDay(key);if(d.total>0&&d.done===d.total){run++;best=Math.max(best,run);}else run=0;}
  return best;
}
function renderDashboard() {
  const profile=state.profile||{}; const plan=buildPlan(); const today=todayKey();
  const name=profile.fullName?.split(' ')[0] || 'there';
  $('welcomeName').textContent=name;
  $('avatarInitial').textContent=(profile.fullName?.trim()?.[0]||'S').toUpperCase();
  $('todayChip').textContent=formatDate(new Date(),{day:'numeric',month:'short'});
  $('summaryMonth').textContent=`${MONTH_NAMES[new Date().getMonth()]} ${new Date().getFullYear()}`;
  const d=calculateDay(today); $('todayPercent').textContent=d.percent; $('todayBar').style.width=`${d.percent}%`; $('todayCount').textContent=`${d.done} dari ${d.total} checklist selesai`;
  const m=monthSummary(new Date().getFullYear(),new Date().getMonth()); $('monthPercent').textContent=m.percent; $('monthBar').style.width=`${m.percent}%`; $('monthCount').textContent=`${m.done} dari ${m.total} langkah tercatat bulan ini`;
  $('skinFocus').textContent=profile.skinType || 'Belum diatur'; $('skinTypeSummary').textContent=plan.focus;
  $('lastLogin').textContent=state.lastLogin?formatTime(new Date(state.lastLogin)):'—';
  $('insightTitle').textContent=plan.profileComplete ? plan.focus : 'Kenali kebutuhan kulitmu';
  $('insightText').textContent=plan.summary;
  $('nextBestStep').textContent=plan.active ? `Prioritaskan basic skincare. Tambahan opsional: ${plan.active.name}.` : 'Mulai dengan cleanser, moisturizer, dan sunscreen.';
  renderDailyChecklist();
}
function renderDailyChecklist() {
  const key=todayKey(); const tasks=taskListForDate(key,currentRoutineTab); const html=tasks.map(task=>{
    const checked=isChecked(key,task.id);
    return `<label class="check-row ${checked?'done':''}"><input type="checkbox" data-check-date="${key}" data-check-id="${task.id}" ${checked?'checked':''}><span class="check-copy"><strong>${escapeHTML(task.title)}</strong><p>${escapeHTML(task.detail)}</p></span><span class="step-tag">${escapeHTML(task.label)}</span></label>`;
  }).join('');
  $('todayChecklist').innerHTML=html || '<p class="muted-small">Belum ada langkah untuk ditampilkan.</p>';
  $('todayFooterText').textContent=calculateDay(key).percent===100?'Great work — all steps complete!':'Satu langkah kecil tetap berarti.';
}
function renderRoutine() {
  const plan=buildPlan();
  $('routineSummary').innerHTML=`<div class="routine-summary-icon">✳</div><div><strong>${escapeHTML(plan.focus)}</strong><p>${escapeHTML(plan.summary)}</p></div><span class="summary-status">${plan.profileComplete?'PERSONALIZED':'BASIC PLAN'}</span>`;
  $('amCount').textContent=`${plan.am.length} steps`;
  const renderSteps=arr=>arr.map((t,i)=>`<div class="routine-step"><span class="step-number">${String(i+1).padStart(2,'0')}</span><div><strong>${escapeHTML(t.title)}</strong><p>${escapeHTML(t.detail)}</p><span class="step-label">${escapeHTML(t.label)}</span></div></div>`).join('');
  $('amRoutine').innerHTML=renderSteps(plan.am);
  const pmDisplay = plan.active ? [plan.pm[0], {id:'active-treatment',title:plan.active.name,detail:`${plan.active.use} Jadwal awal: ${plan.activeDays.map(d=>DAYS[d-1]).join(' dan ')}.`,label:'TARGETED CARE'}, plan.pm[1]] : plan.pm;
  $('pmRoutine').innerHTML=renderSteps(pmDisplay); $('pmCount').textContent=`${pmDisplay.length} steps`;
  $('weeklyGrid').innerHTML=plan.weekly.map(day=>`<div class="week-day ${day.active?'active-treatment':''}"><strong>${day.day}</strong><small>${day.short.toUpperCase()}</small><p>${escapeHTML(day.note)}</p>${day.active?'<span class="week-pill">ACTIVE NIGHT</span>':''}</div>`).join('');
  $('productNeeds').innerHTML=plan.needs.map(n=>`<div class="need-card"><span>${n.icon}</span><strong>${escapeHTML(n.title)}</strong><p>${escapeHTML(n.desc)}</p></div>`).join('');
  const extra=plan.active ? `<br><strong>Tambahan terpilih:</strong> ${escapeHTML(plan.active.name)} — ${escapeHTML(plan.active.purpose)} ${escapeHTML(plan.active.warning)}` : '';
  $('routineSafety').innerHTML=`<strong>Catatan keamanan:</strong> ${escapeHTML(plan.caution)}${extra}`;
}
function renderProfileForm() {
  const p=state.profile||{};
  ['fullName','birthDate','pronouns','skinType','sensitivity','oilArea','acneType','skinGoal','currentProducts','skinNotes'].forEach(id=>{if($(id))$(id).value=p[id]||'';});
  document.querySelectorAll('#concernChoices input').forEach(input=>{input.checked=(p.concerns||[]).includes(input.value);});
  $('sessionLogin').textContent=formatTime(sessionLogin); $('profileUpdated').textContent=state.updatedAt?formatTime(new Date(state.updatedAt)):'Belum pernah';
}
function renderCalendar() {
  const year=visibleMonth.getFullYear(),month=visibleMonth.getMonth();
  $('calendarTitle').textContent=`${MONTH_NAMES[month]} ${year}`;
  const first=new Date(year,month,1); const offset=(first.getDay()+6)%7; const days=new Date(year,month+1,0).getDate();
  const prevDays=new Date(year,month,0).getDate(); const cells=[];
  for(let i=0;i<42;i++){
    let day, date, inMonth=true;
    if(i<offset){day=prevDays-offset+i+1;date=new Date(year,month-1,day);inMonth=false;}
    else if(i>=offset+days){day=i-(offset+days)+1;date=new Date(year,month+1,day);inMonth=false;}
    else {day=i-offset+1;date=new Date(year,month,day);}
    const key=todayKey(date); const stat=calculateDay(key); const today=key===todayKey();
    const cls=[!inMonth?'muted':'',today?'today':'',key===selectedCalendarDate?'selected':'',stat.total&&stat.done===stat.total?'complete':stat.done>0?'partial':''].filter(Boolean).join(' ');
    const status=stat.done===stat.total&&stat.total?'✓ Complete':stat.done>0?`${stat.done}/${stat.total} done`:'';
    cells.push(`<button class="calendar-day ${cls}" data-calendar-date="${key}" aria-label="${formatDate(date)}"><span class="day-num">${day}</span><span class="day-status">${status}</span></button>`);
  }
  $('calendarDays').innerHTML=cells.join(''); renderCalendarDetail();
}
function renderCalendarDetail() {
  const key=selectedCalendarDate; const date=parseDate(key); const tasks=dayTasks(key); const stat=calculateDay(key);
  const lines=tasks.map(task=>`<span style="color:${isChecked(key,task.id)?'#668471':'#9ba49e'}">${isChecked(key,task.id)?'✓':'○'} ${escapeHTML(task.title)}</span>`).join(' &nbsp; · &nbsp; ');
  $('calendarDetail').innerHTML=`<span class="detail-date">${formatDate(date)} · ${stat.done}/${stat.total} langkah selesai</span><p>${lines || 'Belum ada checklist.'}</p>`;
}
function renderTrackerStats() {
  const y=visibleMonth.getFullYear(),m=visibleMonth.getMonth(); const summary=monthSummary(y,m);
  $('completeDays').textContent=summary.complete; $('completedTasks').textContent=summary.done; $('bestStreak').innerHTML=`${monthStreak(y,m)} <small>days</small>`;
}
function renderProgress() {
  const sorted=[...(state.progress||[])].sort((a,b)=>b.date.localeCompare(a.date));
  $('checkinCount').textContent=`${sorted.length} ${sorted.length===1?'entry':'entries'}`;
  if(!sorted.length){$('progressHistory').innerHTML='<div class="empty-state"><span>✳</span><strong>No check-ins yet</strong><p>Catat kondisi kulit untuk mulai melihat perubahannya.</p></div>';return;}
  $('progressHistory').innerHTML=sorted.map(entry=>`<div class="history-item"><div class="history-top"><strong>${formatDate(parseDate(entry.date))}</strong><span>SKIN CHECK-IN</span></div><div class="mini-metrics">${[['Jerawat',entry.acne],['Minyak',entry.oil],['Kusam',entry.dull],['Sensitivitas',entry.sensitive]].map(([name,val])=>`<div class="mini-metric"><span>${name}</span><strong>${val}/10</strong></div>`).join('')}</div>${entry.note?`<p>${escapeHTML(entry.note)}</p>`:''}</div>`).join('');
}
function renderAiProfile() {
  const p=state.profile||{};
  if(!p.skinType && !p.sensitivity && !(p.concerns||[]).length){$('aiProfileSummary').innerHTML='<p>Profil kulit belum diisi. Isi profil agar saran lebih relevan.</p>';return;}
  const rows=[['Jenis kulit',p.skinType||'—'],['Sensitivitas',p.sensitivity||'—'],['Concern',(p.concerns||[]).join(', ')||'—'],['Jenis jerawat',p.acneType||'—']];
  $('aiProfileSummary').innerHTML=rows.map(([k,v])=>`<div class="context-line"><span>${k}</span><strong>${escapeHTML(v)}</strong></div>`).join('');
}
function renderAll() { renderDashboard(); renderRoutine(); renderCalendar(); renderTrackerStats(); renderProgress(); renderAiProfile(); }

function navigate(page) {
  const allowed=['dashboard','profile','routine','tracker','progress','ai-coach'];
  if(!allowed.includes(page))page='dashboard';
  document.querySelectorAll('.page').forEach(el=>el.classList.toggle('active-page',el.id===`page-${page}`));
  document.querySelectorAll('.nav-link').forEach(el=>el.classList.toggle('active',el.dataset.page===page));
  $('breadcrumbPage').textContent=page.replace('-', ' ').toUpperCase();
  history.replaceState(null,'',`#${page}`); $('sidebar').classList.remove('open');
  if(page==='tracker'){renderCalendar();renderTrackerStats();}
  if(page==='routine')renderRoutine();
  if(page==='ai-coach')renderAiProfile();
  window.scrollTo({top:0,behavior:'smooth'});
}

function saveProfile(event) {
  event.preventDefault();
  const profile=profileFromForm();
  if(!profile.skinType || !profile.sensitivity || !profile.concerns.length){$('profileFeedback').textContent='Lengkapi jenis kulit, sensitivitas, dan minimal satu kondisi kulit.';return;}
  state.profile=profile; state.updatedAt=new Date().toISOString(); saveState();
  $('profileFeedback').textContent='Profil tersimpan. Rutinitas personal berhasil diperbarui.';
  renderAll(); showToast('Profil dan rekomendasi skincare diperbarui.');
  setTimeout(()=>navigate('routine'),500);
}

function localCoachAnswer(question) {
  const p=state.profile||{}; const plan=buildPlan();
  const q=question.toLowerCase();
  const profileSummary=p.skinType?`Dari profilmu (${p.skinType.toLowerCase()}, sensitivitas ${p.sensitivity?.toLowerCase()||'belum diisi'}, concern: ${(p.concerns||[]).join(', ')||'belum diisi'}), `:'';
  if(/urutan|pagi|malam|routine|rutinitas/.test(q)) return `${profileSummary}mulai dengan rutinitas sederhana:\n\nPAGI\n1. Gentle cleanser (atau bilas air bila kulit sangat kering).\n2. Moisturizer.\n3. Sunscreen broad spectrum SPF 30–50 sebagai langkah terakhir.\n\nMALAM\n1. Gentle cleanser untuk membersihkan sunscreen dan kotoran.\n2. ${plan.active && !p.sensitivity?.includes('Tinggi') ? `${plan.active.name} hanya pada malam terjadwal (${plan.activeDays.map(d=>DAYS[d-1]).join(' dan ')}), bila kulit toleran.\n3. `:''}Moisturizer.\n\nJangan menambahkan beberapa bahan aktif sekaligus. ${plan.caution}`;
  if(/aktif|bahan|retinol|exfol|bha|salicylic|benzoyl|azelaic|niacinamide/.test(q)) return `${profileSummary}${plan.active ? `Prioritas tambahan yang dipilih sistem adalah ${plan.active.name}. ${plan.active.purpose} ${plan.active.use} ${plan.active.warning}`:'Saat ini belum ada bahan aktif yang perlu diprioritaskan. Basic skincare sudah menjadi fondasi yang baik.'}\n\n${p.sensitivity==='Tinggi'?'Karena sensitivitas kulit tinggi, tunda bahan aktif dan fokus pada pemulihan skin barrier. ':''}Hindari memakai retinoid, AHA/BHA, dan benzoyl peroxide bersamaan saat baru mulai. Perkenalkan satu produk baru pada satu waktu.`;
  if(/sensitif|gatal|perih|merah|iritasi|barrier/.test(q)) return `Untuk kulit yang mudah sensitif, sederhanakan rutinitas menjadi gentle cleanser, moisturizer tanpa pewangi, dan sunscreen. Hentikan sementara produk yang menyebabkan perih/gatal. Hindari scrub dan exfoliating toner. Setelah kulit stabil selama beberapa minggu, pertimbangkan satu bahan aktif dengan frekuensi rendah. Jika bengkak, ruam berat, nyeri, atau iritasi menetap, cari bantuan dokter.`;
  if(/jerawat|acne|komedo|beruntusan/.test(q)) return `${profileSummary}${p.acneType==='Nodul/kistik'?'Jerawat besar/dalam/nyeri sebaiknya dinilai dokter kulit karena berisiko meninggalkan bekas. Hindari memencet.':plan.active?`${plan.active.name} dapat dipertimbangkan secara bertahap. ${plan.active.use}`:'Mulai dengan cleanser lembut, moisturizer non-comedogenic, dan sunscreen.'}\n\nJangan menggosok atau memencet jerawat. Perubahan biasanya perlu waktu; hentikan produk yang memicu iritasi.`;
  if(/bekas|hitam|kusam|flek/.test(q)) return `Untuk bekas kehitaman pascajerawat, sunscreen broad spectrum setiap pagi adalah prioritas. ${plan.active?.name==='Azelaic acid 10%'?`${plan.active.name} dapat dipertimbangkan perlahan: ${plan.active.use}`:'Pastikan basic skincare stabil sebelum menambahkan brightening active.'} Hindari memencet jerawat baru karena dapat memperburuk bekas.`;
  return `${profileSummary}fokus awal yang disarankan adalah ${plan.focus.toLowerCase()}. ${plan.summary}\n\nRangkaian basic skincare: cleanser lembut → moisturizer → sunscreen di pagi hari; cleanser → moisturizer di malam hari. ${plan.active?`Tambahan opsional: ${plan.active.name}, dengan frekuensi awal rendah.`:'Bahan aktif tambahan belum wajib.'}\n\nAku bisa memberi edukasi umum, tetapi tidak dapat mendiagnosis penyakit kulit. Untuk keluhan berat atau menetap, konsultasikan ke dokter kulit.`;
}
function appendChat(message, role) {
  const item=document.createElement('div'); item.className=`chat-message ${role==='user'?'user-message':'assistant-message'}`;
  const avatar=document.createElement('span');avatar.className='message-avatar';avatar.textContent=role==='user'?'●':'✳';
  const body=document.createElement('div');const para=document.createElement('p');para.textContent=message;const small=document.createElement('small');small.textContent=role==='user'?'YOU':'SKINLOG AI · '+(apiConnected?'OPENAI':'LOCAL GUIDE');
  body.append(para,small);item.append(avatar,body);$('chatMessages').append(item);$('chatMessages').scrollTop=$('chatMessages').scrollHeight;
}
async function askCoach(question) {
  appendChat(question,'user'); chatHistory.push({role:'user',content:question});
  $('chatInput').value=''; $('chatInput').disabled=true;
  const typing=document.createElement('div');typing.className='chat-message assistant-message';typing.id='typingMessage';typing.innerHTML='<span class="message-avatar">✳</span><div><p>Menyiapkan saran...</p></div>';$('chatMessages').append(typing);
  let answer='';
  if(apiConnected){
    try {
      const response=await fetch('/api/skin-advice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,profile:state.profile||{},plan:buildPlan(),history:chatHistory.slice(-8)})});
      if(!response.ok)throw new Error('AI service unavailable');
      const data=await response.json(); answer=data.answer||'Belum ada jawaban dari AI.';
    } catch {answer=localCoachAnswer(question)+'\n\nCatatan: koneksi AI sedang tidak tersedia, jadi jawaban ini berasal dari panduan lokal.';}
  } else answer=localCoachAnswer(question);
  $('typingMessage')?.remove(); appendChat(answer,'assistant');chatHistory.push({role:'assistant',content:answer});
  $('chatInput').disabled=false;$('chatInput').focus();
}
async function checkApiStatus() {
  try { const r=await fetch('/api/status'); const data=await r.json(); apiConnected=Boolean(data.connected); }
  catch {apiConnected=false;}
  $('aiStatus').textContent=apiConnected?'ChatGPT API terhubung':'Mode rekomendasi lokal';
}

function exportData() {
  const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`skinlog-backup-${todayKey()}.json`;a.click();URL.revokeObjectURL(url);showToast('Backup data berhasil dibuat.');
}
function resetData() {
  if(!confirm('Reset seluruh profil, checklist, dan riwayat pada browser ini? Tindakan ini tidak dapat dibatalkan.'))return;
  localStorage.removeItem(STORAGE_KEY);state=defaultState();state.lastLogin=sessionLogin.toISOString();saveState();renderProfileForm();renderAll();showToast('Data browser berhasil direset.');
}
function handleChecklistChange(event) {
  const input=event.target.closest('[data-check-id]');if(!input)return;
  setChecked(input.dataset.checkDate,input.dataset.checkId,input.checked);
}
function saveProgress(event) {
  event.preventDefault();const date=$('progressDate').value;
  if(!date){$('progressFeedback').textContent='Pilih tanggal check-in terlebih dahulu.';return;}
  const entry={date,acne:Number($('acneScore').value),oil:Number($('oilScore').value),dull:Number($('dullScore').value),sensitive:Number($('sensitiveScore').value),note:$('progressNote').value.trim()};
  state.progress=(state.progress||[]).filter(item=>item.date!==date);state.progress.push(entry);saveState();renderProgress();$('progressFeedback').textContent='Skin check-in berhasil disimpan.';$('progressNote').value='';showToast('Progress kulit tersimpan.');
}
function bindEvents() {
  document.querySelectorAll('[data-page]').forEach(link=>link.addEventListener('click',e=>{e.preventDefault();navigate(link.dataset.page);}));
  document.querySelectorAll('[data-go]').forEach(button=>button.addEventListener('click',e=>{e.preventDefault();navigate(button.dataset.go);}));
  $('mobileMenu').addEventListener('click',()=>$('sidebar').classList.toggle('open'));
  $('profileForm').addEventListener('submit',saveProfile);
  $('todayChecklist').addEventListener('change',handleChecklistChange);
  document.querySelectorAll('[data-routine-tab]').forEach(btn=>btn.addEventListener('click',()=>{currentRoutineTab=btn.dataset.routineTab;document.querySelectorAll('[data-routine-tab]').forEach(b=>b.classList.toggle('active',b===btn));renderDailyChecklist();}));
  $('regeneratePlan').addEventListener('click',()=>{renderRoutine();renderDashboard();showToast('Rutinitas diperbarui berdasarkan profil saat ini.');});
  $('prevMonth').addEventListener('click',()=>{visibleMonth=new Date(visibleMonth.getFullYear(),visibleMonth.getMonth()-1,1);selectedCalendarDate=todayKey(new Date(visibleMonth.getFullYear(),visibleMonth.getMonth(),1));renderCalendar();renderTrackerStats();});
  $('nextMonth').addEventListener('click',()=>{visibleMonth=new Date(visibleMonth.getFullYear(),visibleMonth.getMonth()+1,1);selectedCalendarDate=todayKey(new Date(visibleMonth.getFullYear(),visibleMonth.getMonth(),1));renderCalendar();renderTrackerStats();});
  $('calendarDays').addEventListener('click',e=>{const btn=e.target.closest('[data-calendar-date]');if(!btn)return;selectedCalendarDate=btn.dataset.calendarDate;const d=parseDate(selectedCalendarDate);visibleMonth=new Date(d.getFullYear(),d.getMonth(),1);renderCalendar();});
  $('progressForm').addEventListener('submit',saveProgress);
  [['acneScore','acneOutput'],['oilScore','oilOutput'],['dullScore','dullOutput'],['sensitiveScore','sensitiveOutput']].forEach(([input,out])=>$(input).addEventListener('input',()=>$(out).textContent=`${$(input).value}/10`));
  $('chatForm').addEventListener('submit',e=>{e.preventDefault();const q=$('chatInput').value.trim();if(q)askCoach(q);});
  document.querySelectorAll('[data-prompt]').forEach(btn=>btn.addEventListener('click',()=>askCoach(btn.dataset.prompt)));
  $('exportData').addEventListener('click',exportData);$('resetData').addEventListener('click',resetData);
}

function init() {
  $('topDate').textContent=formatDate(new Date(),{weekday:'long',day:'numeric',month:'short',year:'numeric'});
  $('yearNow').textContent=new Date().getFullYear();$('progressDate').value=todayKey();
  $('sessionLogin').textContent=formatTime(sessionLogin);
  renderProfileForm();bindEvents();renderAll();checkApiStatus();
  const initial=(location.hash||'#dashboard').replace('#','');navigate(initial);
}
init();
