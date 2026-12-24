import {
  START_DATE, addDays, dateSeries, dayKey, daysBetweenInclusive, dubsForDay,
  isAfterDay, isBeforeDay, isCheckedIn, localDate, minutesForDay, sameDay,
} from './date-utils.mjs';

/* ================= 图标 ================= */
const ICONS = {
  chev:'<path d="M9 5l7 7-7 7"/>',
  'i-back':'<path d="M15 4.5 8.2 12 15 19.5"/>',
  'i-x':'<path d="M6 6l12 12M18 6 6 18"/>',
  trophy:'<path d="M4.4 17.2h15.2l-1.5-9.4-3.9 3.4L12 4.6l-2.2 6.6L5.9 7.8z"/>',
  'i-bars':'<path d="M4 20V10M10 20V4M16 20v-6M22 20H2"/>',
  diamond:'<path d="M12 3.2 17 9l-5 11.8L7 9z"/>',
  'i-word':'<rect x="3.2" y="3.2" width="17.6" height="17.6" rx="3"/><path d="M8.4 16.4 12 7.8l3.6 8.6M9.6 13.6h4.8"/>',
  'i-note':'<rect x="3.4" y="3.2" width="17.2" height="17.6" rx="3"/><path d="M8 9h8M8 13h8M8 17h4"/>',
  'i-ticket':'<rect x="3" y="7.4" width="18" height="9.2" rx="2.4"/><path d="M9.8 7.4v9.2" stroke-dasharray="2.2 2.6"/>',
  'i-test':'<rect x="4.6" y="2.8" width="11" height="18.4" rx="2.4"/><path d="M8 8h4.4M8 11.6h3"/><circle cx="16.6" cy="16.2" r="3.2"/><path d="M18.9 18.6 21.4 21"/>',
  'i-gift':'<rect x="3" y="8.4" width="18" height="11.6" rx="2"/><path d="M3 12.8h18M12 8.4V20"/><path d="M12 8.4C9 8.4 7 7.6 7 6.2S10 3.6 12 8.4M12 8.4c3 0 5-.8 5-2.2S14 3.6 12 8.4"/>',
  'i-plane':'<path d="M21.6 2.4 2.8 9.6l7.2 3.2 3.2 7.2z"/><path d="M21.6 2.4 10 12.8"/>',
  'i-chat':'<path d="M21 11.8a8.4 8.4 0 0 1-12.1 7.5L4 21l1.4-4.3A8.4 8.4 0 1 1 21 11.8z"/>',
  'i-set':'<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="3"/>',
  'i-moon':'<path d="M20.2 14.4A8.6 8.6 0 1 1 9.6 3.8a7 7 0 0 0 10.6 10.6z"/>',
  'i-clock':'<circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l3 2"/>',
  'i-help':'<path d="M4 4.6h16v11.2H9.6L4 20.2z"/>',
  'i-doc':'<rect x="5" y="3" width="11.6" height="18" rx="2.4"/><path d="M8.4 8h4.8M8.4 11.4h3.2"/>',
  't-home':'<circle cx="12" cy="12" r="8.6"/><path d="M10 8.6l5.4 3.4L10 15.4z"/>',
  't-listen':'<path d="M4 13.4v-1.8a8 8 0 0 1 16 0v1.8"/><rect x="2.2" y="12.8" width="4.4" height="6.8" rx="2.2"/><rect x="17.4" y="12.8" width="4.4" height="6.8" rx="2.2"/>',
  't-study':'<path d="M4 5.4h5a3 3 0 0 1 3 3V20a2.6 2.6 0 0 0-2.6-2.6H4z"/><path d="M20 5.4h-5a3 3 0 0 0-3 3V20a2.6 2.6 0 0 1 2.6-2.6H20z"/>',
  't-user':'<circle cx="12" cy="9" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/>'
};
function hydrate(root){
  (root||document).querySelectorAll('[data-ic]').forEach(el=>{
    const n = el.dataset.ic, size = el.dataset.size || 20;
    el.innerHTML = '<svg viewBox="0 0 24 24" width="'+size+'" height="'+size+'" fill="none" stroke="currentColor" '+
      'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+(ICONS[n]||'')+'</svg>';
    if(!el.style.display) el.style.display = 'inline-flex';
  });
}

/* ================= 本地日期与演示数据 ================= */
const hm = m => Math.floor(m/60)+'小时'+(m%60)+'分钟';
const START_MONTH_INDEX = START_DATE.getFullYear()*12 + START_DATE.getMonth();
let viewY, viewM;
let selectedDays = 30;
let lastRenderedDay = '';
let rolloverTimer;

function todayLocal(){
  const n = new Date();
  return localDate(n.getFullYear(), n.getMonth()+1, n.getDate());
}
function totalCheckins(today=todayLocal()){
  return daysBetweenInclusive(START_DATE, today);
}
function monthIndex(year, month){ return year*12 + month-1; }
function dateRangeLabel(days, today=todayLocal()){
  const from = addDays(today, 1-days);
  return dayKey(from)+' 至 '+dayKey(today);
}
function sumMetric(start, end, metric){
  let sum=0;
  for(let d=new Date(start); d<=end; d=addDays(d,1)) sum+=metric(d);
  return sum;
}
function series(days, metric=minutesForDay){
  return dateSeries(todayLocal(), days, metric);
}

/* ================= 柱状图（含竖线标记 + 气泡） ================= */
function barChart(host, data, opt){
  const o = Object.assign({maxY:50, grid:10, h:300, unit:'分钟', label:'收听时长', mark:'last'}, opt||{});
  const W = 356, H = o.h, PL = 30, PR = 10, PT = 22, PB = 34;
  const pw = W-PL-PR, ph = H-PT-PB, n = data.length;
  const step = pw/n, bw = Math.max(3, Math.min(step*0.36, 6));
  const y = v => PT + ph - (v/o.maxY)*ph;
  const mi = o.mark === 'last' ? n-1 : Math.max(0, data.findIndex(d=>d.m===o.mark.m && d.d===o.mark.d));

  let s = '<svg viewBox="0 0 '+W+' '+H+'">';
  s += '<defs><linearGradient id="bg'+o.h+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ea2ff"/><stop offset="1" stop-color="#4d63f7"/></linearGradient></defs>';
  for(let v=0; v<=o.maxY; v+=o.grid){
    const yy = y(v);
    s += '<line x1="'+PL+'" y1="'+yy+'" x2="'+(W-PR)+'" y2="'+yy+'" stroke="#26262c" stroke-width="1"'+(v?' stroke-dasharray="3 4"':'')+'/>';
    s += '<text x="'+(PL-7)+'" y="'+(yy+3.2)+'" fill="#6c6c76" font-size="9.5" text-anchor="end">'+v+'</text>';
  }
  data.forEach((d,i)=>{
    const cx = PL + step*i + step/2;
    const h = Math.max(2, (d.v/o.maxY)*ph);
    s += '<rect class="bar" data-i="'+i+'" x="'+(cx-bw/2)+'" y="'+(PT+ph-h)+'" width="'+bw+'" height="'+h+'" rx="1.6" fill="url(#bg'+o.h+')" opacity="'+(i===mi?'1':'.92')+'"/>';
  });
  // 选中日的竖线 + 底部圆点
  const mcx = PL + step*mi + step/2;
  s += '<line x1="'+mcx+'" y1="'+(PT-8)+'" x2="'+mcx+'" y2="'+(PT+ph)+'" stroke="#8c8c98" stroke-width="1" stroke-dasharray="4 4" opacity=".9"/>';
  s += '<circle cx="'+mcx+'" cy="'+(PT+ph+6)+'" r="3.2" fill="#dfe3ff"/>';
  // x 轴标签（旋转，贴近截图）
  const every = Math.max(1, Math.round(n/6));
  const idxs = [];
  for(let i=0;i<n;i+=every) idxs.push(i);
  if(n-1 - idxs[idxs.length-1] >= 3) idxs.push(n-1); else idxs[idxs.length-1] = n-1;
  idxs.forEach(i=>{
    const cx = PL + step*i + step/2;
    s += '<text x="'+cx+'" y="'+(H-12)+'" fill="#6c6c76" font-size="9.5" text-anchor="end" transform="rotate(-38 '+cx+' '+(H-12)+')">'+data[i].label+'</text>';
  });
  s += '</svg>';

  host.innerHTML = s + '<div class="tip"></div>';
  const tip = host.querySelector('.tip');
  function showTip(i){
    const d = data[i];
    const cx = PL + step*i + step/2;
    const top = PT + ph - Math.max(2, (d.v/o.maxY)*ph);
    tip.innerHTML = d.full + '<i>' + o.label + '</i><em>' + d.v + ' ' + o.unit + '</em>';
    tip.style.left = Math.min(86, Math.max(14, cx/W*100)) + '%';
    tip.style.top = Math.max(2, top/H*100 - 4) + '%';
    tip.classList.add('show');
  }
  host.querySelectorAll('.bar').forEach(r=>{
    r.addEventListener('click', ()=>{
      const i = +r.dataset.i;
      showTip(i);
      clearTimeout(host._t);
      host._t = setTimeout(()=>tip.classList.remove('show'), 2600);
    });
  });
  if(o.tipOn) showTip(mi), host._t = setTimeout(()=>tip.classList.remove('show'), 3200);
}

/* ================= 收听时长 ================= */
function renderListen(days){
  selectedDays=days;
  const today=todayLocal();
  const data=series(days);
  const total=data.reduce((a,b)=>a+b.v,0);
  document.getElementById('range').textContent=dateRangeLabel(days,today);
  barChart(document.getElementById('chartListen'),data,{maxY:50,h:300,tipOn:true});
  const yearTotal=sumMetric(addDays(today,-364),today,minutesForDay);
  document.getElementById('footListen').innerHTML=
    '近'+days+'天收听'+hm(total)+'，近一年时长为 '+hm(yearTotal)+'<br>'+
    '<span class="vip">开通梦享VIP可长期保留你的所有约时数据 ›</span>';
  document.querySelectorAll('.chip').forEach(c=>c.classList.toggle('on',+c.dataset.days===days));
}

/* ================= 日历 ================= */
function renderCal(){
  const el=document.getElementById('cal');
  const today=todayLocal();
  document.getElementById('monthLabel').textContent=viewY+'年'+viewM+'月';
  const first=new Date(viewY,viewM-1,1).getDay();
  const days=new Date(viewY,viewM,0).getDate();
  const prevDays=new Date(viewY,viewM-1,0).getDate();
  let html='';
  for(let i=first-1;i>=0;i--) html+='<i class="prev">'+(prevDays-i)+'</i>';
  for(let d=1;d<=days;d++){
    const date=localDate(viewY,viewM,d);
    const beforeStart=isBeforeDay(date,START_DATE);
    const isToday=sameDay(date,today);
    const future=isAfterDay(date,today);
    let cls=isCheckedIn(date,today)?'done':(future?'future':'');
    if(isToday&&!beforeStart) cls='today';
    html+='<i class="'+cls+'" data-d="'+d+'" data-date="'+dayKey(date)+'">'+d+'</i>';
  }
  el.innerHTML=html;
  el.querySelectorAll('i.done, i.today').forEach(cell=>{
    cell.addEventListener('click',()=>{
      const date=localDate(viewY,viewM,+cell.dataset.d);
      toast(viewM+'月'+cell.dataset.d+'日 · 收听 '+minutesForDay(date)+' 分钟 · 已打卡 ✓');
    });
  });
}

/* ================= 热力图 ================= */
function renderHeat(){
  const colors=['#1b1b21','#2a3175','#3f4bcc','#6a79ff'];
  const today=todayLocal();
  const lastSaturday=addDays(today,6-today.getDay());
  const firstSunday=addDays(lastSaturday,-125);
  let html='';
  for(let i=0;i<126;i++){
    const date=addDays(firstSunday,i);
    let level=0;
    if(!isBeforeDay(date,START_DATE)&&!isAfterDay(date,today)){
      const minutes=minutesForDay(date);
      level=minutes<23?1:minutes<29?2:3;
    }
    html+='<i title="'+dayKey(addDays(firstSunday,i))+'" style="background:'+colors[level]+'"></i>';
  }
  document.getElementById('heat').innerHTML=html;
  const monthLabels=[];
  let month=localDate(Math.max(firstSunday.getFullYear(),START_DATE.getFullYear()),
    Math.max(firstSunday.getFullYear(),START_DATE.getFullYear())===START_DATE.getFullYear()
      ? Math.max(firstSunday.getMonth()+1,START_DATE.getMonth()+1) : firstSunday.getMonth()+1,1);
  while(monthIndex(month.getFullYear(),month.getMonth()+1)<=monthIndex(today.getFullYear(),today.getMonth()+1)){
    monthLabels.push(month.toLocaleDateString('en-US',{month:'short'}));
    month=localDate(month.getFullYear(),month.getMonth()+2,1);
  }
  const labels=document.querySelectorAll('.heat-months span');
  const visible=monthLabels.slice(-labels.length);
  labels.forEach((node,i)=>node.textContent=visible[i]||'');
}

/* ================= toast ================= */
let toastTimer;
function toast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>t.classList.remove('show'), 1900);
}

/* ================= 页面切换 ================= */
const screens = {profile:document.getElementById('screen-profile'), stats:document.getElementById('screen-stats')};
const tabbar = document.getElementById('tabbar');
function openStats(){
  screens.profile.classList.remove('active');
  screens.stats.classList.add('active');
  screens.stats.scrollTop = 0;
  tabbar.classList.add('hide');
  if(!(history.state && history.state.s)) history.pushState({s:1}, '');   // 支持安卓返回键
}
function closeStats(){
  screens.stats.classList.remove('active');
  screens.profile.classList.add('active');
  tabbar.classList.remove('hide');
}

hydrate();
function renderAllDateViews(){
  const today=todayLocal();
  const count=totalCheckins(today);
  document.getElementById('c1').textContent=count;
  document.getElementById('c2').textContent=count;
  document.getElementById('learnedDays').textContent=count;
  renderListen(selectedDays);
  renderCal();
  renderHeat();
  const dubData=series(7,dubsForDay);
  const monthStart=localDate(today.getFullYear(),today.getMonth()+1,1);
  const dubsThisMonth=sumMetric(monthStart,today,dubsForDay);
  document.querySelector('#chartDub').previousElementSibling.textContent='近7天共完成 '+dubData.reduce((sum,item)=>sum+item.v,0)+' 个配音作品';
  document.querySelector('#chartDub').nextElementSibling.innerHTML='本月累计配音 <span style="color:#ff8c46">'+dubsThisMonth+'</span> 个作品，连续 '+count+' 天有产出';
  barChart(document.getElementById('chartDub'),dubData,{maxY:5,grid:1,h:220,unit:'个',label:'作品数',tipOn:true});
}
function updateClock(){
  const now=new Date();
  document.getElementById('statusTime').textContent=
    String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
}
function refreshForDeviceDate(){
  const today=todayLocal();
  const key=dayKey(today);
  if(key!==lastRenderedDay){
    const oldMonth=lastRenderedDay ? lastRenderedDay.slice(0,7) : '';
    if(!lastRenderedDay || (viewY+'-'+String(viewM).padStart(2,'0'))===oldMonth){
      viewY=today.getFullYear(); viewM=today.getMonth()+1;
    }
    lastRenderedDay=key;
    renderAllDateViews();
  }
  updateClock();
  clearTimeout(rolloverTimer);
  const nextMidnight=new Date(today.getFullYear(),today.getMonth(),today.getDate()+1,0,0,1);
  rolloverTimer=setTimeout(refreshForDeviceDate,Math.max(1000,nextMidnight.getTime()-Date.now()));
}
viewY=todayLocal().getFullYear();
viewM=todayLocal().getMonth()+1;
refreshForDeviceDate();
setInterval(updateClock,15000);
window.addEventListener('focus',refreshForDeviceDate);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshForDeviceDate()});

document.getElementById('goStats').addEventListener('click', openStats);
document.getElementById('backBtn').addEventListener('click', ()=>{
  if(history.state && history.state.s) history.back(); else closeStats();
});
window.addEventListener('popstate', closeStats);
document.querySelectorAll('.chip').forEach(c=>c.addEventListener('click', ()=>renderListen(+c.dataset.days)));
document.querySelectorAll('[data-tap]').forEach(el=>{
  el.addEventListener('click', ()=>toast(el.dataset.tap + '：演示页暂未开放'));
});
document.getElementById('prevM').addEventListener('click',()=>{
  const previous=localDate(viewY,viewM-1,1);
  if(monthIndex(previous.getFullYear(),previous.getMonth()+1)<START_MONTH_INDEX) return toast('自 2026年9月 起每天全勤');
  viewY=previous.getFullYear(); viewM=previous.getMonth()+1; renderCal();
});
document.getElementById('nextM').addEventListener('click',()=>{
  const today=todayLocal();
  const next=localDate(viewY,viewM+1,1);
  if(monthIndex(next.getFullYear(),next.getMonth()+1)>monthIndex(today.getFullYear(),today.getMonth()+1)) return toast('已是最新月份');
  viewY=next.getFullYear(); viewM=next.getMonth()+1; renderCal();
});
document.querySelectorAll('.tab').forEach(t=>{
  t.addEventListener('click', ()=>{ if(!t.classList.contains('on')) toast('演示版仅包含「账号 / 听力统计」两页'); });
});
if(window.Capacitor) document.body.classList.add('native');
