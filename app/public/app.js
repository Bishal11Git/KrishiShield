const $ = (selector, root = document) => root.querySelector(selector);
const pageRoot = $('#page');
const dialog = $('#form-dialog');
const validId = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{16,80}$/.test(value);
const sharedId = new URLSearchParams(location.search).get('demo');
let workspaceId = validId(sharedId) ? sharedId : localStorage.getItem('krishi-workspace');
if (!validId(workspaceId)) workspaceId = crypto.randomUUID();
localStorage.setItem('krishi-workspace', workspaceId);

let locale = localStorage.getItem('krishi-language') || 'en';
let region = 'alipurduar';
let weatherMode = 'live';
let cropFocus = 'all';
let currentPage = ['overview','reports','resources'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
let reportFilter = 'all';
let currentState = null;
let options = null;
let weather = null;
let weatherLoading = false;
let weatherRequest = 0;
let toastTimer;

// Core interface in three languages. Source advisories and user-written notes stay in their original language.
const copy = {
  en: {},
  bn: {
    overview:'সারসংক্ষেপ', reports:'মাঠের রিপোর্ট', resources:'উপকরণ কেন্দ্র', workspace:'শীতকালীন কার্যক্রম', isolated:'স্বতন্ত্র ডেমো ওয়ার্কস্পেস', footer:'শিক্ষার্থী প্রোটোটাইপ। সরকারি কৃষি পরামর্শের বিকল্প নয়।', reset:'ডেমো রিসেট', title:'শীতকালীন ফসল পর্যবেক্ষণ', subtitle:'স্থানীয় আবহাওয়া, মাঠের পর্যবেক্ষণ ও কৃষি উপকরণ—একসঙ্গে।', report:'রিপোর্ট করুন', request:'উপকরণ চাই', location:'অঞ্চল', live:'লাইভ পূর্বাভাস', scenario:'ডেমো পরিস্থিতি', now:'বর্তমান তাপমাত্রা', humidity:'আর্দ্রতা', lowest:'সর্বনিম্ন পূর্বাভাস', next:'পরবর্তী ২৪ ঘণ্টা', evidence:'শীতকালীন পর্যবেক্ষণ', confidence:'তথ্যের উৎস', observations:'সাম্প্রতিক বাস্তব রিপোর্ট', region:'অঞ্চল', open:'খোলা অনুরোধ', allocated:'বরাদ্দ সম্পন্ন', available:'উপকরণ মজুত', fields:'মাঠের রিপোর্ট', recent:'সাম্প্রতিক মাঠের রিপোর্ট', queue:'উপকরণ অনুরোধ', view:'সব দেখুন', priority:'অগ্রাধিকার', stock:'মজুত', qty:'পরিমাণ', status:'অবস্থা', action:'কাজ', allocate:'বরাদ্দ করুন', pending:'অপেক্ষমাণ', done:'বরাদ্দ হয়েছে', all:'সব অঞ্চল', high:'উচ্চ', medium:'মাঝারি', low:'কম', sample:'নমুনা', newReport:'মাঠের রিপোর্ট দিন', newRequest:'উপকরণ অনুরোধ করুন', crop:'ফসল', note:'মন্তব্য', observation:'পর্যবেক্ষণ', resource:'উপকরণ', cancel:'বাতিল', submit:'জমা দিন', noReports:'এই অঞ্চলে কোনো রিপোর্ট নেই।', noActivity:'এখনও কোনো বরাদ্দ বা রিপোর্ট নেই।', activity:'সাম্প্রতিক কার্যক্রম', guidance:'সরকারি কৃষি পরামর্শ', guideLink:'IMD পরামর্শ দেখুন', availableNow:'বর্তমান মজুত', share:'ডেমো লিংক কপি', noStock:'মজুত কম', ready:'প্রস্তুত', reportSub:'স্থানীয় পরিস্থিতি বুঝতে মাঠের পর্যবেক্ষণ সংগ্রহ করুন।', resourceSub:'অগ্রাধিকার অনুযায়ী অনুরোধ ও সীমিত মজুত পরিচালনা করুন।', fieldPlot:'পর্যবেক্ষণ', demoMode:'নমুনা তথ্য', forecast:'পূর্বাভাস', village:'অঞ্চল', information:'তথ্যের বিবরণ'
  },
  hi: {
    overview:'अवलोकन', reports:'खेत की रिपोर्ट', resources:'संसाधन केंद्र', workspace:'शीतकालीन संचालन', isolated:'अलग डेमो कार्यक्षेत्र', footer:'विद्यार्थी प्रोटोटाइप। आधिकारिक कृषि सलाह का विकल्प नहीं।', reset:'डेमो रीसेट', title:'शीतकालीन फसल निगरानी', subtitle:'स्थानीय मौसम, खेत के अवलोकन और कृषि संसाधन एक जगह।', report:'रिपोर्ट करें', request:'संसाधन माँगें', location:'क्षेत्र', live:'लाइव पूर्वानुमान', scenario:'डेमो स्थिति', now:'वर्तमान तापमान', humidity:'आर्द्रता', lowest:'न्यूनतम पूर्वानुमान', next:'अगले 24 घंटे', evidence:'शीतकालीन निगरानी', confidence:'डेटा स्रोत', observations:'हालिया वास्तविक रिपोर्ट', region:'क्षेत्र', open:'लंबित अनुरोध', allocated:'आवंटित', available:'उपलब्ध संसाधन', fields:'खेत की रिपोर्ट', recent:'हालिया खेत रिपोर्ट', queue:'संसाधन अनुरोध', view:'सभी देखें', priority:'प्राथमिकता', stock:'स्टॉक', qty:'मात्रा', status:'स्थिति', action:'कार्रवाई', allocate:'आवंटित करें', pending:'लंबित', done:'आवंटित', all:'सभी क्षेत्र', high:'उच्च', medium:'मध्यम', low:'कम', sample:'नमूना', newReport:'खेत की रिपोर्ट दें', newRequest:'संसाधन का अनुरोध करें', crop:'फसल', note:'टिप्पणी', observation:'अवलोकन', resource:'संसाधन', cancel:'रद्द करें', submit:'जमा करें', noReports:'इस क्षेत्र में कोई रिपोर्ट नहीं है।', noActivity:'अभी कोई आवंटन या रिपोर्ट नहीं है।', activity:'हालिया गतिविधि', guidance:'आधिकारिक कृषि सलाह', guideLink:'IMD सलाह देखें', availableNow:'वर्तमान स्टॉक', share:'डेमो लिंक कॉपी करें', noStock:'कम स्टॉक', ready:'तैयार', reportSub:'स्थानीय स्थिति समझने के लिए खेतों से अवलोकन लें।', resourceSub:'प्राथमिकता के अनुसार अनुरोध और सीमित स्टॉक प्रबंधित करें।', fieldPlot:'अवलोकन', demoMode:'नमूना डेटा', forecast:'पूर्वानुमान', village:'क्षेत्र', information:'डेटा विवरण'
  }
};
const en = {overview:'Overview',reports:'Field reports',resources:'Resource desk',workspace:'Winter operations',isolated:'Isolated demo workspace',footer:'A student prototype. Not a substitute for official agricultural advice.',reset:'Reset demo',title:'Winter crop watch',subtitle:'Local weather, field observations and shared farming resources.',report:'Field report',request:'Request resource',location:'Region',live:'Live forecast',scenario:'Demo scenario',now:'Current temperature',humidity:'Humidity',lowest:'Forecast low',next:'Next 24 hours',evidence:'Cold watch',confidence:'Evidence',observations:'Recent live reports',region:'Region',open:'Open requests',allocated:'Allocated requests',available:'Resources available',fields:'Field reports',recent:'Recent field reports',queue:'Resource queue',view:'View all',priority:'Priority',stock:'Stock',qty:'Qty',status:'Status',action:'Action',allocate:'Allocate',pending:'Pending',done:'Allocated',all:'All regions',high:'High',medium:'Medium',low:'Low',sample:'Sample',newReport:'Submit a field report',newRequest:'Request a resource',crop:'Crop',note:'Note',observation:'Observation',resource:'Resource',cancel:'Cancel',submit:'Submit',noReports:'No reports in this region.',noActivity:'No allocation or reporting activity yet.',activity:'Recent activity',guidance:'Official agricultural advice',guideLink:'View IMD advisories',availableNow:'Available now',share:'Copy demo link',noStock:'Insufficient stock',ready:'Ready',reportSub:'Collect field observations and identify what needs a closer look.',resourceSub:'Review requests and allocate limited protection supplies.',fieldPlot:'Observation',demoMode:'Sample data',forecast:'Forecast',village:'Region',information:'Data details'};
const t = key => copy[locale]?.[key] || en[key] || key;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const placeName = key => options?.places[key]?.name || key;
const resourceName = key => options?.items.find(x=>x.id===key)?.label || key;
const urgencyBadge = value => `<span class="badge ${value==='High'?'high':value==='Medium'?'medium':'green'}">${esc(t(value.toLowerCase()))}</span>`;
const marker = demo => demo ? `<span class="badge">${t('sample')}</span>` : '';
const formatAge = stamp => {
  const minutes = Math.max(0,Math.floor((Date.now()-Date.parse(stamp))/60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes/60)}h ago`;
  return new Date(stamp).toLocaleDateString(locale === 'en'?'en-IN':locale==='bn'?'bn-IN':'hi-IN',{month:'short',day:'numeric'});
};
const formatTime = point => point.time.includes('T') ? point.time.split('T')[1].slice(0,5) : point.time.split(' ')[1];

async function api(path, data) {
  const response = await fetch(`/api/${path}`, {
    method: data === undefined ? 'GET' : 'POST',
    headers: { 'X-Workspace-Id': workspaceId, ...(data === undefined ? {} : {'Content-Type':'application/json'}) },
    ...(data === undefined ? {} : {body:JSON.stringify(data)})
  });
  const output = await response.json();
  if (!response.ok) throw new Error(output.error || 'Request failed.');
  return output;
}
function notify(message, error = false) {
  const toast = $('#toast');
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.toggle('error',error);
  toast.hidden = false;
  toastTimer = setTimeout(()=>{toast.hidden=true;},4300);
}
function applyLanguage() {
  document.documentElement.lang = locale;
  $('#language').value=locale;
  document.querySelectorAll('[data-i18n]').forEach(el=>el.textContent=t(el.dataset.i18n));
  document.querySelectorAll('.nav-link').forEach(el=>el.setAttribute('aria-label',t(el.dataset.page)));
  localStorage.setItem('krishi-language',locale);
}
function heading(title, subtitle, actions = '') {
  return `<div class="heading"><div><h1>${title}</h1><p>${subtitle}</p></div><div class="action-row">${actions}</div></div>`;
}
function optionsFor(values, selected) {
  return values.map(([value,label])=>`<option value="${esc(value)}"${value===selected?' selected':''}>${esc(label)}</option>`).join('');
}
function stats() {
  const pending = currentState.requests.filter(a=>a.status==='Pending').length;
  const alloc = currentState.requests.length - pending;
  const total = Object.values(currentState.inventory).reduce((a,b)=>a+b,0);
  return `<div class="stats">${[[t('fields'),currentState.reports.length,'▤','Including marked samples'],[t('open'),pending,'◷','Needs review'],[t('allocated'),alloc,'✓','Completed reservations'],[t('available'),total,'◫','Across two resource types']].map(([name,num,icon,sub])=>`<article class="stat"><div class="stat-title">${name}<span class="stat-icon" aria-hidden="true">${icon}</span></div><strong>${num}</strong><small>${sub}</small></article>`).join('')}</div>`;
}
function weatherCard() {
  if (!weather || weatherLoading) return `<article class="panel weather-panel"><div class="weather-head"><div><div class="weather-kicker">${t('forecast')}</div><h2>${esc(placeName(region))}</h2><div class="temp">—<small>°C</small></div></div></div><div class="loading">Fetching weather data…</div></article>`;
  const w = weather;
  const points = w.points.length > 8 ? w.points.filter((_,i)=>i%3===0) : w.points;
  const heights = points.map(p=>Number.isFinite(p.temperature)?p.temperature:0);
  const scale = Math.max(15,...heights.map(Math.abs));
  return `<article class="panel weather-panel"><div class="weather-head"><div><div class="weather-kicker">${t('now')}</div><h2>${esc(w.place)}</h2><div class="temp">${esc(w.currentTemperature)}<small>°C</small></div><div class="weather-detail">${t('humidity')} ${esc(w.currentHumidity)}%</div></div><div class="weather-right"><span class="badge ${w.source==='live'?'live':'scenario'}">${w.source==='live'?'● '+t('live'):'● '+t('demoMode')}</span><div><div class="mini-label">${t('lowest')}</div><strong>${esc(w.minimum)}°C</strong></div><div class="mini-label">${w.source==='live'?'Open-Meteo':'Illustrative values'}</div></div></div><div class="weather-body"><div class="forecast-top"><span class="forecast-title">${t('next')}</span><small>°C · IST</small></div><div class="forecast-chart" role="img" aria-label="Forecast temperature trend">${points.map(p=>`<div class="forecast-col" title="${esc(p.time)}: ${esc(p.temperature)}°C"><b>${esc(p.temperature)}°</b><div class="forecast-bar ${p.temperature<=5?'cold':''}" data-height="${Math.max(15,Math.round(Math.abs(p.temperature)/scale*65))}"></div><small>${esc(formatTime(p))}</small></div>`).join('')}</div><p class="weather-note">${esc(w.reason)}. ${w.source==='live'?'Fetched '+formatAge(w.fetchedAt)+'. Regional data, not an individual field reading.':'No actual cold event is implied.'}</p></div></article>`;
}
function watchCard() {
  const w = weatherLoading ? null : weather;
  const risk = w?.risk || 'Unknown';
  return `<article class="panel watch-panel"><div class="panel-top"><div><h2>${t('evidence')}</h2><p>${cropFocus==='all'?'Explainable temperature watch':esc(cropFocus)+' · temperature watch'}</p></div><span class="badge ${risk==='Elevated'?'high':risk==='Watch'?'medium':'green'}">${esc(risk)}</span></div><div class="watch-level"><div class="watch-symbol" aria-hidden="true">${risk==='Elevated'?'!':risk==='Routine'?'✓':'◷'}</div><div><strong>${esc(risk==='Elevated'?'Elevated watch':risk==='Watch'?'Cold watch':risk==='Routine'?'Routine monitoring':'Waiting for data')}</strong><p>Illustrative temperature bands</p></div></div><div class="evidence"><div class="evidence-row"><span>${t('confidence')}</span><strong>${esc(w?.confidence||'Waiting')}</strong></div><div class="evidence-row"><span>${t('observations')}</span><strong>${w?.recentReports??'—'} / 2h</strong></div><div class="evidence-row"><span>Older reports</span><strong>${w?.staleReports??'—'}</strong></div>${w?.mixedObservations?'<div class="evidence-row"><span>Field evidence</span><strong>Mixed · review needed</strong></div>':''}<div class="evidence-row"><span>Rule used</span><strong>≤ 5°C · ≤ 10°C</strong></div></div><div class="notice"><strong>${t('guidance')}</strong>${cropFocus==='all'?'Choose a crop to focus the evidence.':`For ${esc(cropFocus)}, check local agromet guidance before acting.`} These prototype bands do not establish frost or crop-damage risk.<br><a href="https://mausam.imd.gov.in/" target="_blank" rel="noopener noreferrer">${t('guideLink')} ↗</a></div></article>`;
}
function smallReports() {
  return currentState.reports.slice(0,3).map(r=>`<li class="list-row"><span class="row-icon" aria-hidden="true">▤</span><div class="row-main"><strong>${esc(r.crop)} · ${esc(r.observation)}</strong><small>${esc(placeName(r.place))} · ${esc(formatAge(r.createdAt))}</small></div><div class="row-tail">${urgencyBadge(r.urgency)}<small>${r.demo?t('sample'):'Unverified'}</small></div></li>`).join('') || `<li class="empty">${t('noReports')}</li>`;
}
function smallQueue() {
  return currentState.requests.filter(r=>r.status==='Pending').slice(0,3).map(r=>`<li class="list-row"><span class="row-icon" aria-hidden="true">◫</span><div class="row-main"><strong>${esc(r.crop)} · ${r.quantity} ${esc(resourceName(r.item).toLowerCase())}</strong><small>${esc(placeName(r.place))} · ${t('pending')}</small></div>${urgencyBadge(r.urgency)}</li>`).join('') || '<li class="empty">All requests reviewed.</li>';
}
function overview() {
  return `${heading(t('title'),t('subtitle'),`<button class="secondary" data-action="new-report">+ ${t('report')}</button><button class="primary" data-action="new-request">+ ${t('request')}</button>`)}
  <div class="filters"><div class="filter-left"><label class="filter-label" for="region">${t('location')}</label><select class="select-field" id="region">${optionsFor(Object.entries(options.places).map(([k,v])=>[k,v.name]),region)}</select><label class="filter-label" for="crop-focus">${t('crop')}</label><select class="select-field" id="crop-focus">${optionsFor([['all','All crops'],...options.crops.map(c=>[c,c])],cropFocus)}</select></div><div class="switch" role="group" aria-label="Weather mode"><button data-mode="live" class="${weatherMode==='live'?'selected':''}" aria-pressed="${weatherMode==='live'}">${t('live')}</button><button data-mode="scenario" class="${weatherMode==='scenario'?'selected':''}" aria-pressed="${weatherMode==='scenario'}">${t('scenario')}</button></div></div>
  <div class="grid2">${weatherCard()}${watchCard()}</div>${stats()}
  <div class="lower-grid"><article class="panel"><div class="panel-top"><div><h2>${t('recent')}</h2><p>Community observations · not independently verified</p></div><button class="text-button" data-page="reports">${t('view')} →</button></div><ul class="list">${smallReports()}</ul></article><article class="panel"><div class="panel-top"><div><h2>${t('queue')}</h2><p>Highest reported urgency first</p></div><button class="text-button" data-page="resources">${t('view')} →</button></div><ul class="list">${smallQueue()}</ul></article></div>`;
}
function reportsPage() {
  const reports = currentState.reports.filter(r=>reportFilter==='all'||r.place===reportFilter);
  return `${heading(t('reports'),t('reportSub'),`<button class="primary" data-action="new-report">+ ${t('report')}</button>`)}<div class="filter-strip"><label for="report-filter" class="filter-label">${t('region')}</label><select class="select-field" id="report-filter">${optionsFor([['all',t('all')],...Object.entries(options.places).map(([k,v])=>[k,v.name])],reportFilter)}</select><span class="panel-sub">${reports.length} reports</span></div><div class="report-grid">${reports.map(r=>`<article class="report-card"><div class="report-top"><span class="badge">${esc(placeName(r.place))}</span>${urgencyBadge(r.urgency)}</div><h3>${esc(r.crop)}</h3><p><strong>${esc(r.observation)}</strong></p><p>${esc(r.note||'No additional note.')}</p><div class="meta"><span>${r.demo?'Sample observation':'Unverified community report'}</span><span>${esc(formatAge(r.createdAt))}</span></div></article>`).join('') || `<div class="panel empty">${t('noReports')}</div>`}</div>`;
}
function resourcesPage() {
  return `${heading(t('resources'),t('resourceSub'),`<button class="secondary" data-action="share">${t('share')}</button><button class="primary" data-action="new-request">+ ${t('request')}</button>`)}<div class="two-cols">${options.items.map(item=>`<article class="panel inventory-card"><div class="inventory-icon" aria-hidden="true">◫</div><div><div class="amount">${currentState.inventory[item.id]}</div><div class="amount-label">${esc(item.label)}</div></div><div class="inventory-end"><span class="badge green">${t('availableNow')}</span><br><small>Demo cooperative stock</small></div></article>`).join('')}</div>
  <article class="panel"><div class="panel-top"><div><h2>${t('queue')}</h2><p>Sorted by reported urgency, then oldest request. Allocation requires manual confirmation.</p></div><span class="badge green">${currentState.requests.filter(r=>r.status==='Pending').length} ${t('pending')}</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>${t('crop')} / ${t('region')}</th><th>${t('resource')}</th><th>${t('qty')}</th><th>${t('priority')}</th><th>${t('status')}</th><th>${t('action')}</th></tr></thead><tbody>${currentState.requests.map(r=>{const done=r.status==='Allocated';const shortage=currentState.inventory[r.item]<r.quantity; return `<tr><td><strong>${esc(r.crop)}</strong> ${marker(r.demo)}<br><span class="dim">${esc(placeName(r.place))} · ${esc(formatAge(r.createdAt))}</span></td><td>${esc(resourceName(r.item))}</td><td>${r.quantity}</td><td>${urgencyBadge(r.urgency)}</td><td><span class="badge ${done?'green':'medium'}">${done?t('done'):t('pending')}</span></td><td><button class="small-button" data-action="allocate" data-id="${esc(r.id)}" ${done||shortage?'disabled':''}>${done?'✓ '+t('done'):shortage?t('noStock'):t('allocate')}</button></td></tr>`}).join('')}</tbody></table></div><p class="weather-note">Reservation and stock updates are committed together. On AWS, a DynamoDB version condition rejects conflicting writes. This demo does not deliver real materials.</p></article><article class="panel section-space"><div class="panel-top"><div><h2>${t('activity')}</h2><p>Latest saved workspace changes</p></div><span class="badge">v${currentState.version}</span></div><ul class="list">${currentState.history.slice(0,6).map(h=>`<li class="list-row"><span class="row-icon" aria-hidden="true">✓</span><div class="row-main"><strong>${esc(h.message)}</strong></div><span class="activity-time">${esc(formatAge(h.time))}</span></li>`).join('') || `<li class="empty">${t('noActivity')}</li>`}</ul></article>`;
}
function render() {
  $('#crumb').textContent=t(currentPage);
  document.querySelectorAll('.nav-link').forEach(button=>{
    button.classList.toggle('active',button.dataset.page===currentPage);
    if(button.dataset.page===currentPage)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
  });
  if (!currentState || !options) {pageRoot.innerHTML='<div class="loading">Loading your demo workspace…</div>';return;}
  $('#storage-label').textContent=currentState.storage;
  $('#storage-dot').classList.add('ready');
  pageRoot.innerHTML=currentPage==='overview'?overview():currentPage==='reports'?reportsPage():resourcesPage();
  document.querySelectorAll('[data-height]').forEach(el=>el.style.setProperty('--height',`${Number(el.dataset.height)}px`));
}
async function refreshWeather() {
  const token=++weatherRequest;
  weatherLoading=true; if(currentPage==='overview')render();
  try {
    const result=await api(`weather?location=${encodeURIComponent(region)}&mode=${encodeURIComponent(weatherMode)}&crop=${encodeURIComponent(cropFocus)}`);
    if(token===weatherRequest)weather=result;
  } catch(error) {if(token===weatherRequest){weather=null;notify(error.message,true);}}
  finally {if(token===weatherRequest){weatherLoading=false;if(currentPage==='overview')render();}}
}
async function refreshAll() {
  try {
    [options,currentState]=await Promise.all([api('options'),api('state')]);
    render();await refreshWeather();
  } catch(error) {
    pageRoot.innerHTML=`<div class="error-box">${esc(error.message)}<br>Use the refresh button to retry.</div>`;
    notify(error.message,true);
  }
}
function goto(page) {
  if(!['overview','reports','resources'].includes(page))return;
  currentPage=page;
  if(location.hash.slice(1)!==page) location.hash=page;
  render(); window.scrollTo({top:0,behavior:'instant'});
}
function showForm(kind) {
  const isReport=kind==='report';
  $('#dialog-content').innerHTML=`<div class="dialog-head"><div><h2 id="dialog-title">${t(isReport?'newReport':'newRequest')}</h2><p>${isReport?'Report an observation only. Do not include names or phone numbers.':'Choose a resource for this demo workspace. No actual delivery is arranged.'}</p></div><button type="button" class="icon-button" data-close aria-label="Close">×</button></div><form id="entry-form"><div class="form-grid"><label>${t('region')}<select name="place" required>${optionsFor(Object.entries(options.places).map(([k,v])=>[k,v.name]),region)}</select></label><label>${t('crop')}<select name="crop" required>${optionsFor(options.crops.map(c=>[c,c]),options.crops[0])}</select></label></div>${isReport?`<label>${t('observation')}<select name="observation" required>${optionsFor(options.observations.map(c=>[c,c]),options.observations[0])}</select></label>`:`<div class="form-grid"><label>${t('resource')}<select name="item" required>${optionsFor(options.items.map(c=>[c.id,c.label]),options.items[0].id)}</select></label><label>${t('qty')}<input type="number" name="quantity" min="1" max="20" step="1" value="1" required></label></div>`}<label>${t('priority')}<select name="urgency" required>${optionsFor(['High','Medium','Low'].map(c=>[c,t(c.toLowerCase())]),'Medium')}</select></label>${isReport?`<label>${t('note')} (optional)<textarea name="note" rows="3" maxlength="250" placeholder="What did you observe?"></textarea></label>`:''}<p class="form-error" role="alert" hidden></p><div class="form-actions"><button class="secondary" data-close type="button">${t('cancel')}</button><button type="submit" class="primary">${t('submit')}</button></div></form>`;
  dialog.showModal();
  $('#dialog-content').querySelectorAll('[data-close]').forEach(el=>el.onclick=()=>dialog.close());
  $('#entry-form').addEventListener('submit',async event=>{
    event.preventDefault();
    const form=event.currentTarget;
    const button=form.querySelector('[type=submit]');
    const errorText=form.querySelector('.form-error');
    button.disabled=true;errorText.hidden=true;
    try {
      currentState=await api(kind,Object.fromEntries(new FormData(form)));
      dialog.close();goto(isReport?'reports':'resources');
      notify(isReport?'Field report saved.':'Resource request saved.');
      if(isReport)refreshWeather();
    } catch(error) {errorText.textContent=error.message;errorText.hidden=false;}
    finally {button.disabled=false;}
  });
}
async function allocate(button) {
  button.disabled=true;
  try { currentState=await api('allocate',{id:button.dataset.id});render();notify('Reservation confirmed. Inventory updated.'); }
  catch(error) {notify(error.message,true);try{currentState=await api('state');render();}catch{button.disabled=false;}}
}
async function share() {
  const url=new URL(location.origin);url.searchParams.set('demo',workspaceId);url.hash='resources';
  try {await navigator.clipboard.writeText(url.href);notify('Demo link copied. Anyone with this link can edit this demo.');}
  catch {window.prompt('Share this demo link (anyone with it can edit):',url.href);}
}
document.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.dataset.page)goto(button.dataset.page);
  if(button.dataset.mode){weatherMode=button.dataset.mode;refreshWeather();}
  const action=button.dataset.action;
  if(action==='new-report')showForm('report');
  if(action==='new-request')showForm('request');
  if(action==='allocate')allocate(button);
  if(action==='share')share();
});
document.addEventListener('change',event=>{
  if(event.target.id==='region'){region=event.target.value;refreshWeather();}
  if(event.target.id==='crop-focus'){cropFocus=event.target.value;refreshWeather();}
  if(event.target.id==='report-filter'){reportFilter=event.target.value;render();}
  if(event.target.id==='language'){locale=event.target.value;applyLanguage();render();}
});
$('#refresh').addEventListener('click',refreshAll);
$('#reset-demo').addEventListener('click',async()=>{
  if(!currentState||!confirm('Reset this demo workspace to its original sample data? Your test reports and reservations will be removed.'))return;
  try{currentState=await api('reset',{});render();refreshWeather();notify('Demo reset.');}catch(error){notify(error.message,true);}
});
window.addEventListener('hashchange',()=>{const page=location.hash.slice(1);if(page!==currentPage&&['overview','reports','resources'].includes(page)){currentPage=page;render();}});
applyLanguage();render();refreshAll();
