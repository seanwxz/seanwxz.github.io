'use strict';
function showAppError(msg){
  console.error('Beacon Error:', msg);
  const errEl = document.getElementById('app-error');
  if (errEl) { errEl.style.display = 'block'; errEl.textContent = '加载出错: ' + msg + '。请尝试清除浏览器本地存储后刷新。'; }
}
window.addEventListener('error', function(e) {
  showAppError(e.message);
});
window.addEventListener('unhandledrejection', function(e) {
  const r = e && e.reason;
  showAppError(r && r.message ? r.message : String(r || '未知异步错误'));
});
const SCHEMA=2;
const DEFAULTS={theme:'auto',density:'cozy',accent:'aurora',layout:'grid',openNew:true,favicons:true,effects:true,name:'船长',engine:'google',serverUrl:'./data.json',saveUrl:'./api/data',syncInterval:6};
const PALETTE=['#22d3ee','#14b8a6','#e879f9','#5aa7ff','#ff5d6c','#3ddc97','#ffb224','#8fa3b0'];
const ACCENTS=[['aurora','#22d3ee','极光'],['ocean','#38bdf8','海洋'],['violet','#c084fc','紫罗兰'],['sunset','#fb923c','日落']];
const ENGINES={google:{name:'Google',url:'https://www.google.com/search?q='},bing:{name:'Bing',url:'https://www.bing.com/search?q='},baidu:{name:'百度',url:'https://www.baidu.com/s?wd='},duck:{name:'DuckDuckGo',url:'https://duckduckgo.com/?q='}};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8);}
function clamp(n,a,b){return Math.min(b,Math.max(a,n));}
function pad2(n){return (n<10?'0':'')+n;}
function hashStr(s){let h=0;for(let i=0;i<s.length;i++){h=(h*31+s.charCodeAt(i))|0;}return Math.abs(h);}
function domainOf(u){try{return new URL(u).hostname.replace(/^www\./,'');}catch(e){return String(u||'').replace(/^https?:\/\//,'').split('/')[0];}}
function validColor(c,fb){return /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(String(c||''))?String(c):(fb||'#8fa3b0');}
function okHost(h){return /^[a-zA-Z0-9._-]{1,253}$/.test(h)||/^\[[0-9a-fA-F:]+\]$/.test(h);}
function looksUrl(s){
  s=String(s||'').trim();
  if(/^https?:\/\/\S+$/i.test(s))return true;
  const m=s.match(/^([a-z0-9-]+(?:\.[a-z0-9-]+)*)(:\d+)?(\/\S*)?$/i);
  if(!m)return false;
  return m[1].indexOf('.')>-1||!!m[3]||/^(localhost|nas|router)$/i.test(m[1]);
}
function normUrl(u){
  u=String(u||'').trim().replace(/^["'<]+|["'>]+$/g,'');
  if(!u||/\s/.test(u))return '';
  if(!/^[a-z][a-z0-9+.-]*:/i.test(u)){
    if(!looksUrl(u))return '';
    const priv=/^(localhost|127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(u)||/^[a-z0-9-]+:\d+/i.test(u)||u.indexOf('.')===-1;
    u=(priv?'http://':'https://')+u;
  }
  if(!/^https?:\/\//i.test(u))return '';
  try{const x=new URL(u);return x.href;}catch(e){return '';}
}
function normKey(u){
  try{const x=new URL(u);
    if(x.protocol==='rdp:')return 'rdp://'+(x.username?decodeURIComponent(x.username)+'@':'')+x.host.toLowerCase();
    return (x.origin+x.pathname).replace(/\/+$/,'').toLowerCase()+x.search;
  }catch(e){return String(u||'').toLowerCase();}
}
function rdpUrl(r){return 'rdp://'+(r.user?encodeURIComponent(r.user)+'@':'')+r.host+(r.port&&r.port!==3389?':'+r.port:'');}
function linkAddr(l){
  if(l.type==='rdp'&&l.rdp)return (l.rdp.user?l.rdp.user+'@':'')+l.rdp.host+(l.rdp.port!==3389?':'+l.rdp.port:'');
  return domainOf(l.url);
}
function fmtDate(ts){const t=new Date(ts);return t.getFullYear()+'年'+(t.getMonth()+1)+'月'+t.getDate()+'日';}
function fmtTime(ts){const t=new Date(ts);return pad2(t.getHours())+':'+pad2(t.getMinutes());}
function cssEsc(s){return (window.CSS&&CSS.escape)?CSS.escape(String(s)):String(s).replace(/["\\]/g,'\\$&');}
function safeHref(u){try{var x=new URL(String(u),location.href);return /^https?:$/.test(x.protocol)?x.href:"#";}catch(e){return "#";}}
function emptyData(){return {version:SCHEMA,rev:0,updatedAt:'1970-01-01T00:00:00.000Z',settings:Object.assign({},DEFAULTS),groups:[],links:[],views:[]};}
function normRdp(r,url){
  r=(r&&typeof r==='object')?r:{};
  let host=String(r.host||'').trim();
  if(!host){try{host=new URL(url).hostname;}catch(e){host='';}}
  return {host:host,port:clamp(parseInt(r.port,10)||3389,1,65535),user:String(r.user||''),password:String(r.password||''),admin:!!r.admin,cleanCred:r.cleanCred!==false};
}
function mergeDefaults(d){
  d=(d&&typeof d==='object')?d:{};
  const out={
    version:SCHEMA,rev:(+d.rev||0),
    updatedAt:typeof d.updatedAt==='string'?d.updatedAt:'1970-01-01T00:00:00.000Z',
    settings:Object.assign({},DEFAULTS,(d.settings&&typeof d.settings==='object')?d.settings:{}),
    groups:Array.isArray(d.groups)?d.groups.filter(function(g){return g&&g.id&&g.name;}).map(function(g){
      return {id:String(g.id),name:String(g.name).slice(0,24),color:validColor(g.color),collapsed:!!g.collapsed};}):[],
    links:Array.isArray(d.links)?d.links:[],
    views:Array.isArray(d.views)?d.views.filter(function(v){return v&&v.id&&v.name&&v.state;}).map(function(v){
      return {id:String(v.id),name:String(v.name),state:Object.assign({group:'all',tags:[],sort:'manual',layout:'grid'},v.state)};}) :[]
  };
  const st=out.settings;
  if(['dark','light','auto'].indexOf(st.theme)<0)st.theme='auto';
  if(['cozy','compact','comfy'].indexOf(st.density)<0)st.density='cozy';
  if(['grid','list'].indexOf(st.layout)<0)st.layout='grid';
  st.openNew=!!st.openNew;st.favicons=!!st.favicons;st.effects=!!st.effects;
  st.name=String(st.name||'船长').slice(0,12);
  st.serverUrl=String(st.serverUrl||'./data.json');
  st.saveUrl=String(st.saveUrl||'./api/data');
  const ids={};out.groups.forEach(function(g){ids[g.id]=1;});
  const seen={};
  out.links=out.links.filter(function(l){return l&&l.url;}).map(function(l){
    const url=String(l.url);
    const type=l.type==='rdp'?'rdp':'url';
    const rdp=type==='rdp'?normRdp(l.rdp,url):null;
    if(type==='rdp'&&!rdp.host)return null;
    const key=normKey(type==='rdp'?rdpUrl(rdp):(normUrl(url)||url));
    if(seen[key])return null;
    seen[key]=1;
    return {id:String(l.id||uid()),type:type,rdp:rdp,title:String(l.title||(rdp?rdp.host:domainOf(url))).slice(0,80),url:url,desc:String(l.desc||'').slice(0,300),
      groupId:ids[l.groupId]?l.groupId:'',
      tags:Array.isArray(l.tags)?l.tags.slice(0,8).map(function(t){return String(t).slice(0,16);}):[],pinned:!!l.pinned,
      createdAt:l.createdAt||Date.now(),updatedAt:l.updatedAt||l.createdAt||Date.now()};
  }).filter(Boolean);
  out.settings.syncInterval=clamp(+out.settings.syncInterval||6,2,60);
  if(!ENGINES[out.settings.engine])out.settings.engine='google';
  if(!ACCENTS.some(function(a){return a[0]===out.settings.accent;}))out.settings.accent='aurora';
  return out;
}
const ICONS={
search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
x:'<path d="M18 6L6 18M6 6l12 12"/>',
check:'<path d="M20 6L9 17l-5-5"/>',
panel:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
sideExpanded:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/><path d="M12.5 9h6M12.5 13h4"/>',
sideRail:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4v16"/><path d="M12 9h6M12 13h4" opacity=".45"/>',
sideOff:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/><path d="M3 3l18 18"/>',
sliders:'<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
moon:'<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
list:'<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="3.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="3.5" cy="18" r="1.2" fill="currentColor" stroke="none"/>',
pin:'<path d="M9 4h6l-1 7 3 3v2H7v-2l3-3z"/><path d="M12 16v6"/>',
edit:'<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',
trash:'<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/>',
copy:'<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
external:'<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
more:'<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
grip:'<circle cx="9" cy="5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="5" r="1.3" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="9" cy="19" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="19" r="1.3" fill="currentColor" stroke="none"/>',
chevD:'<path d="M6 9l6 6 6-6"/>',
chevR:'<path d="M9 6l6 6-6 6"/>',
chevL:'<path d="M15 6l-6 6 6 6"/>',
home:'<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
folder:'<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
tag:'<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.83z"/><circle cx="7" cy="7" r="1" fill="currentColor" stroke="none"/>',
bookmark:'<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
server:'<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01M6 18h.01"/>',
refresh:'<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
cloud:'<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9z"/>',
alert:'<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
info:'<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
link:'<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
dice:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" stroke="none"/>',
inbox:'<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
checkSquare:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8.5 12.5l2.5 2.5 5-5.5"/>',
keyboard:'<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h.01M18 14h.01M9 14h6"/>',
monitor:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a15 15 0 0 1 4 9 15 15 0 0 1-4 9 15 15 0 0 1-4-9 15 15 0 0 1 4-9z"/>',
zap:'<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>',
layers:'<path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5M2 12l10 5 10-5"/>',
arrowUp:'<path d="M12 19V5M5 12l7-7 7 7"/>',
arrowDown:'<path d="M12 5v14M19 12l-7 7-7-7"/>',
command:'<path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3z"/>',
key:'<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L21 2M15 8l3 3M18 5l3 3"/>',
shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
eyeOff:'<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-6.5 0-10-7-10-7a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><path d="M1 1l22 22"/>',
conflict:'<path d="M12 3v6M12 9H6l-3 3 3 3h6M12 9h6l3 3-3 3h-6"/><path d="M12 15v6"/>'
};
function ic(name,s,cls){
  s=s||16;
  return '<svg class="ic '+(cls||'')+'" width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONS[name]||'')+'</svg>';
}
function logoSVG(s){
  return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 48 48" fill="none" aria-hidden="true">'
  +'<circle cx="24" cy="14" r="11" fill="var(--amber)" opacity=".14"/>'
  +'<path d="M24 4l6.5 5.5h-13z" fill="var(--amber)"/>'
  +'<rect x="19" y="9.5" width="10" height="7.5" rx="1.5" fill="var(--amber)"/>'
  +'<path d="M20 17h8l3.2 25H16.8z" fill="var(--cyan)" opacity=".92"/>'
  +'<path d="M18.6 27h10.8l.8 6H17.8z" fill="var(--bg1)" opacity=".55"/>'
  +'<path d="M4 12l10 3.2M44 12l-10 3.2" stroke="var(--amber)" stroke-width="2.6" stroke-linecap="round" opacity=".85"/>'
  +'<path d="M10 43.5h28" stroke="var(--teal)" stroke-width="3" stroke-linecap="round"/></svg>';
}
const LS_KEY='beacon:data:v1';
const SIDE_KEY='beacon:side';
const SIDE_MODE_KEY='beacon:sidebar-mode';
const SIDE_LAST_KEY='beacon:sidebar-last';
const SIDE_MODES=['expanded','rail','hidden'];
const SIDE_LABELS={expanded:'完整展开',rail:'图标栏',hidden:'隐藏'};
const AGENT_KEY='beacon:agent';
const $=function(s){return document.querySelector(s);};
const $$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s));};
let data=null;
const ui={query:'',group:'all',tags:new Set(),sort:'manual',bulk:false,sel:new Set(),activeView:null,
drawer:null,modal:false,drag:null,linkEdit:null,linkType:'url',linkTab:'single',formTags:[],editGroupId:null,moveIds:[],confirmFn:null,lastFocus:null,settingsTab:'general',justDragged:false,revealPw:false};
const cmdk={open:false,q:'',idx:0,items:[]};
const undoStack=[];
let bc=null;
/* 侧栏状态唯一来源见 setSide()：html[data-side] = expanded | rail | hidden | peek | drawer */
let _lastVisible='expanded';
let _qCache={q:null,t:[]};
function agentCfg(){
  try{const c=JSON.parse(localStorage.getItem(AGENT_KEY)||'{}');
    return {url:String(c.url||'http://127.0.0.1:8790').trim(),token:String(c.token||'').trim()};
  }catch(e){return {url:'http://127.0.0.1:8790',token:''};}
}
function saveAgentCfg(c){try{localStorage.setItem(AGENT_KEY,JSON.stringify(c));}catch(e){}}
function termsFrom(q){q=String(q||'').trim().toLowerCase();if(!q)return [];return q.split(/\s+/).filter(Boolean);}
function terms(){
  const q=ui.query.trim().toLowerCase();
  if(_qCache.q===q)return _qCache.t;
  const t=termsFrom(q);_qCache={q:q,t:t};return t;
}
function load(){
  try{
    const raw=localStorage.getItem(LS_KEY);
    if(raw){const d=JSON.parse(raw);if(d&&Array.isArray(d.links))return mergeDefaults(d);}
  }catch(e){console.warn('Local cache parse error, starting empty.', e);}
  return emptyData();
}
let _persistT=null,_sizeCache={rev:-1,val:'0'};
function persistNow(){try{localStorage.setItem(LS_KEY,JSON.stringify(data));}catch(e){toast('本地缓存写入失败（空间不足？）',{type:'error'});}}
function persist(){clearTimeout(_persistT);_persistT=setTimeout(persistNow,150);}
function flushPersist(){if(_persistT){clearTimeout(_persistT);_persistT=null;persistNow();}}
function jsonSize(){if(_sizeCache.rev===data.rev)return _sizeCache.val;try{_sizeCache={rev:data.rev,val:(new Blob([JSON.stringify(data)]).size/1024).toFixed(1)};}catch(e){_sizeCache={rev:data.rev,val:'0'};}return _sizeCache.val;}
function pushUndo(label){undoStack.push({snap:JSON.stringify(data),label:label||'上一步操作'});if(undoStack.length>30)undoStack.shift();updateUndoBtn();}
function updateUndoBtn(){
  const b=$('#footUndo');if(!b)return;
  const has=undoStack.length>0;
  b.disabled=!has;b.setAttribute('aria-disabled',has?'false':'true');
  b.title=has?('撤销：'+undoStack[undoStack.length-1].label+'（Ctrl Z）'):'没有可撤销的操作';
}
function afterMutate(){persist();Sync.schedulePush();broadcast();}
function commit(fn,opts){
  opts=opts||{};
  if(opts.undoable)pushUndo(opts.label);
  fn(data);
  data.rev=(data.rev||0)+1;
  data.updatedAt=new Date().toISOString();
  afterMutate();pruneSel();
  if(opts.render!==false)renderAll();else{updateUndoBtn();renderSyncBits();}
  if(opts.label)toast(opts.label,{type:opts.type||'success',action:opts.undoable?{label:'撤销',fn:undo}:null,duration:opts.undoable?6000:3000});
}
function undo(){
  const u=undoStack.pop();updateUndoBtn();
  if(!u){toast('没有可撤销的操作',{type:'info'});return;}
  const keepRev=data.rev;
  data=mergeDefaults(JSON.parse(u.snap));
  data.rev=keepRev+1;data.updatedAt=new Date().toISOString();
  if(ui.group!=='all'&&ui.group!=='pinned'&&ui.group!=='ungrouped'&&!getGroup(ui.group))ui.group='all';
  afterMutate();pruneSel();renderAll();
  toast('已撤销：'+u.label,{type:'info'});
}
function pruneSel(){const ids={};data.links.forEach(function(l){ids[l.id]=1;});ui.sel.forEach(function(id){if(!ids[id])ui.sel.delete(id);});}
function adopt(remote,silent){data=mergeDefaults(remote);persist();pruneSel();renderAll();if(!silent)toast('已同步来自其他设备的更改',{type:'info'});}
function broadcast(){try{if(bc)bc.postMessage({t:'data',updatedAt:data.updatedAt,payload:data});}catch(e){}}
function initChannel(){
  try{
    bc=new BroadcastChannel('beacon-sync');
    bc.onmessage=function(ev){const m=ev.data;if(m&&m.t==='data'&&m.payload&&m.updatedAt>data.updatedAt&&!Sync.dirty&&!Sync.conflict)adopt(m.payload,true);};
  }catch(e){bc=null;}
  window.addEventListener('storage',function(ev){
    if(ev.key!==LS_KEY||!ev.newValue)return;
    try{const d=JSON.parse(ev.newValue);if(d&&d.updatedAt>data.updatedAt&&!Sync.dirty&&!Sync.conflict)adopt(d,true);}catch(e){}
  });
}
const Sync={
  mode:'local',status:'busy',dirty:false,lastSync:null,lastRemote:null,baseRev:0,conflict:false,
  pollT:null,pushT:null,retryT:null,retryDelay:8000,polling:false,
  url(){return String(data.settings.serverUrl||'./data.json').trim();},
  saveUrl(){return String(data.settings.saveUrl||'./api/data').trim();},
  async fetchRemote(){
    const ctl=new AbortController();
    const timer=setTimeout(function(){ctl.abort();},4000);
    try{
      const r=await fetch(this.url(),{cache:'no-store',signal:ctl.signal});
      if(!r.ok)throw new Error('http');
      const j=await r.json();
      if(!j||!Array.isArray(j.links))throw new Error('shape');
      return j;
    }catch(e){return null;}
    finally{clearTimeout(timer);}
  },
  async init(){
    this.stopTimers();this.setStatus('busy');
    const remote=await this.fetchRemote();
    if(remote){
      this.mode='server';this.lastRemote=remote.updatedAt;this.retryDelay=8000;
      if(!data.updatedAt||remote.updatedAt>data.updatedAt){
        adopt(remote,true);this.setStatus('ok');this.lastSync=Date.now();this.baseRev=data.rev;
        if(remote.links.length)toast('已从服务器加载 data.json（'+remote.links.length+' 个站点）',{type:'info'});
      }else if(data.updatedAt>remote.updatedAt){this.dirty=true;await this.push();}
      else{this.setStatus('ok');this.lastSync=Date.now();this.baseRev=data.rev;}
      this.startPoll();
    }else{this.mode='local';this.setStatus('warn');localHint();}
    renderSyncBits();
  },
  async push(force){
    if(this.mode!=='server')return false;
    this.setStatus('busy');
    try{
      const ctl=new AbortController();
      const tmr=setTimeout(function(){ctl.abort();},4000);
      let r;
      try{r=await fetch(this.saveUrl(),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:ctl.signal});}
      finally{clearTimeout(tmr);}
      if(!r.ok)throw new Error('http');
      this.dirty=false;this.lastSync=Date.now();this.lastRemote=data.updatedAt;this.baseRev=data.rev;this.retryDelay=8000;
      this.setStatus('ok');return true;
    }catch(e){this.dirty=true;this.setStatus('err');this.scheduleRetry();return false;}
  },
  schedulePush(){
    if(this.mode!=='server')return;
    this.dirty=true;clearTimeout(this.pushT);
    const self=this;this.pushT=setTimeout(function(){self.push();},700);
  },
  scheduleRetry(){
    clearTimeout(this.retryT);
    const self=this;this.retryT=setTimeout(function(){self.push();},this.retryDelay);
    this.retryDelay=Math.min(this.retryDelay*2,30000);
  },
  async poll(){
    if(this.polling||this.conflict)return;
    this.polling=true;
    try{
      const remote=await this.fetchRemote();
      if(!remote){if(this.mode==='server')this.setStatus('err');return;}
      if(remote.updatedAt!==this.lastRemote){
        if(this.dirty&&(+remote.rev||0)!==this.baseRev){
          this.conflict=true;this.setStatus('conflict');
          clearInterval(this.pollT);clearTimeout(this.pushT);
          toast('其他设备也有更新，你还有未同步修改',{type:'warn',duration:9000,action:{label:'查看选项',fn:openConflictModal}});
          return;
        }
        this.lastRemote=remote.updatedAt;
        if(!this.dirty&&remote.updatedAt>data.updatedAt){adopt(remote);this.lastSync=Date.now();this.baseRev=data.rev;}
      }
      if(!this.dirty)this.setStatus('ok');
    }finally{this.polling=false;}
  },
  async resolveConflict(mode){
    this.conflict=false;
    if(mode==='local'){await this.push(true);}
    else if(mode==='remote'){await this.forcePull();return;}
    this.setStatus(this.mode==='server'?'busy':'warn');
    this.lastRemote=data.updatedAt;this.baseRev=data.rev;
    if(this.mode==='server')this.startPoll();
    renderSyncBits();
  },
  startPoll(){
    clearInterval(this.pollT);
    const self=this;
    this.pollT=setInterval(function(){if(document.visibilityState==='visible')self.poll();},clamp(+data.settings.syncInterval||6,2,60)*1000);
  },
  stopTimers(){clearInterval(this.pollT);clearTimeout(this.pushT);clearTimeout(this.retryT);},
  restart(){this.dirty=false;this.init();},
  async manual(){
    if(this.mode==='local'){await this.init();toast(this.mode==='server'?'已连接服务器，同步完成':'仍未检测到 data.json 服务，保持本地模式',{type:this.mode==='server'?'success':'warn'});return;}
    const ok=await this.push();
    if(ok)await this.poll();
    toast(ok?'同步完成':'无法连接服务器，稍后自动重试',{type:ok?'success':'error'});
  },
  async probe(){
    this.setStatus('busy');
    const remote=await this.fetchRemote();
    if(remote){this.mode='server';this.setStatus('ok');this.startPoll();toast('连接成功：读取到 '+remote.links.length+' 个站点',{type:'success'});}
    else{this.setStatus(this.mode==='server'?'err':'warn');toast('无法读取 '+this.url()+'，请检查地址或参考部署指南',{type:'error',duration:6000});}
    renderSyncBits();
  },
  async forcePull(){
    this.setStatus('busy');
    const remote=await this.fetchRemote();
    if(remote){
      this.mode='server';this.lastRemote=remote.updatedAt;this.dirty=false;
      adopt(remote,true);this.lastSync=Date.now();this.setStatus('ok');this.startPoll();
      toast('已从服务器重新加载 data.json',{type:'success'});
    }else{
      this.setStatus(this.mode==='server'?'err':'warn');
      toast('无法读取 '+this.url()+'，请检查服务是否运行',{type:'error'});
    }
    renderSyncBits();
  },
  setStatus(s){this.status=s;renderSyncBits();},
  flushBeacon(){
    flushPersist();
    if(this.mode==='server'&&this.dirty&&navigator.sendBeacon){
      try{navigator.sendBeacon(this.saveUrl(),new Blob([JSON.stringify(data)],{type:'application/json'}));}catch(e){}
    }
  }
};
function openConflictModal(){
  openModal({title:'同步冲突',icon:'conflict',
  body:'<p style="font-size:13px;color:var(--dim);line-height:1.7">其他设备刚刚更新了 <b>data.json</b>，而你在本机也有尚未同步的修改。为避免数据丢失，请选择一个处理方式：</p>'
  +'<div class="radio-list" style="margin-top:12px">'
  +'<label><input type="radio" name="cf" value="local" checked><i class="dot" style="--c:var(--teal)"></i><span><b>保留本地并覆盖远端</b><br><small style="color:var(--faint)">用当前浏览器的数据覆盖服务器，其他设备的新改动将被替换</small></span></label>'
  +'<label><input type="radio" name="cf" value="remote"><i class="dot" style="--c:var(--blue)"></i><span><b>先导出备份，再拉取远端</b><br><small style="color:var(--faint)">先把本地数据导出成文件，再用服务器数据覆盖本机</small></span></label>'
  +'<label><input type="radio" name="cf" value="later"><i class="dot" style="--c:var(--amber)"></i><span><b>稍后处理</b><br><small style="color:var(--faint)">保持当前状态，暂不自动合并；顶部状态会持续提醒</small></span></label>'
  +'</div>',
  footer:'<button class="btn" data-action="conflict-export">'+ic('download',14)+' 先导出本地备份</button><button class="btn primary" data-action="conflict-decide">确定</button>',
  onMount:function(){
    const btn=$('#modalRoot [data-action="conflict-export"]');
    if(btn)btn.addEventListener('click',function(){exportJSON();toast('已导出本地备份，可安全选择处理方式',{type:'info'});});
    const ok=$('#modalRoot [data-action="conflict-decide"]');
    if(ok)ok.addEventListener('click',function(){
      const el=document.querySelector('input[name="cf"]:checked');
      const mode=el?el.value:'later';
      closeModal();
      if(mode==='later'){toast('已暂缓处理，同步处于暂停状态',{type:'warn',duration:5000});return;}
      if(mode==='remote'){exportJSON();Sync.resolveConflict('remote');}
      else Sync.resolveConflict('local');
    });
  }});
}
let hintShown=false;
function localHint(){
  if(hintShown)return;hintShown=true;
  try{if(sessionStorage.getItem('beacon:hint'))return;sessionStorage.setItem('beacon:hint','1');}catch(e){}
  toast('未检测到 data.json 服务，已进入本地模式（数据缓存在本浏览器）。运行 node server.js 即可多设备同步。',{type:'warn',duration:9000,action:{label:'部署指南',fn:function(){openSettings('deploy');}}});
}
async function copyText(t){
  try{await navigator.clipboard.writeText(t);return true;}
  catch(e){
    try{
      const ta=document.createElement('textarea');
      ta.value=t;ta.style.cssText='position:fixed;opacity:0';
      document.body.appendChild(ta);ta.select();
      const ok=document.execCommand('copy');ta.remove();return ok;
    }catch(e2){return false;}
  }
}
function download(name,content,type){
  const blob=new Blob([content],{type:type||'application/octet-stream'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=name;
  document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},400);
}
const toastHistory=[];
function toast(msg,opts){
  opts=opts||{};
  const type=opts.type||'success',duration=opts.duration||(type==='error'?8000:(type==='warn'?6000:4200));
  toastHistory.push({type:type,msg:String(msg),time:Date.now()});
  if(toastHistory.length>20)toastHistory.shift();
  const icons={success:'check',info:'info',warn:'alert',error:'alert'};
  const el=document.createElement('div');
  el.className='toast '+type;el.style.setProperty('--dur',duration+'ms');
  el.innerHTML=ic(icons[type],16)+'<span>'+esc(msg)+'</span>'
  +(opts.action?'<button class="t-act">'+esc(opts.action.label)+'</button>':'')
  +'<button class="t-x" aria-label="关闭">'+ic('x',12)+'</button><i class="t-bar"></i>';
  const box=$('#toasts');box.appendChild(el);
  if(type==='error'||type==='warn'){const ae=$('#toastErrors');if(ae)ae.textContent=msg;}
  while(box.children.length>4)box.firstChild.remove();
  const kill=function(){el.classList.add('out');setTimeout(function(){el.remove();},220);};
  const t=setTimeout(kill,duration);
  el.querySelector('.t-x').addEventListener('click',function(){clearTimeout(t);kill();});
  if(opts.action)el.querySelector('.t-act').addEventListener('click',function(){clearTimeout(t);kill();opts.action.fn();});
}
function getGroup(id){return data.groups.find(function(g){return g.id===id;})||null;}
function linkById(id){return data.links.find(function(l){return l.id===id;})||null;}
function groupName(gid){const g=getGroup(gid);return g?g.name:'未分组';}
function allTags(){
  const m=new Map();
  data.links.forEach(function(l){l.tags.forEach(function(t){m.set(t,(m.get(t)||0)+1);});});
  return Array.from(m.entries()).sort(function(a,b){return b[1]-a[1];});
}
function scoreOf(l,qs){
  if(!qs||!qs.length)return 0;
  const title=l.title.toLowerCase(),url=l.url.toLowerCase(),desc=l.desc.toLowerCase();
  const tags=l.tags.map(function(t){return t.toLowerCase();});
  const gname=groupName(l.groupId).toLowerCase();
  const dom=linkAddr(l).toLowerCase();
  let total=0;
  for(let i=0;i<qs.length;i++){
    const q=qs[i];let s=0;
    if(title===q)s=10;
    else if(title.indexOf(q)===0)s=7;
    else if(title.indexOf(q)>-1)s=5;
    if(!s){
      if(dom.indexOf(q)===0)s=4;
      else if(dom.indexOf(q)>-1)s=3;
      else if(tags.some(function(t){return t.indexOf(q)>-1;}))s=3;
      else if(url.indexOf(q)>-1)s=2;
      else if(desc.indexOf(q)>-1)s=1;
      else if(gname.indexOf(q)>-1)s=1;
    }
    if(!s)return 0;
    total+=s;
  }
  return total;
}
function sortArr(arr){
  const a=arr.slice();
  switch(ui.sort){
    case 'added':a.sort(function(x,y){return y.createdAt-x.createdAt;});break;
    case 'name':a.sort(function(x,y){return x.title.localeCompare(y.title,'zh-CN');});break;
  }
  return a;
}
function visible(){
  let arr;
  if(ui.group==='pinned')arr=data.links.filter(function(l){return l.pinned;});
  else if(ui.group==='ungrouped')arr=data.links.filter(function(l){return !l.groupId;});
  else if(ui.group!=='all')arr=data.links.filter(function(l){return l.groupId===ui.group;});
  else arr=data.links.slice();
  if(ui.tags.size)arr=arr.filter(function(l){for(const t of ui.tags){if(l.tags.indexOf(t)===-1)return false;}return true;});
  const qs=terms();
  if(qs.length){
    const scored=[];
    arr.forEach(function(l){const s=scoreOf(l,qs);if(s>0)scored.push([s,l]);});
    scored.sort(function(a,b){return b[0]-a[0];});
    return scored.map(function(x){return x[1];});
  }
  return sortArr(arr);
}
function grouped(){return ui.group==='all'&&!terms().length&&ui.tags.size===0&&ui.sort==='manual';}
function filtersActive(){return !!(terms().length||ui.tags.size||ui.group!=='all'||ui.sort!=='manual');}
function hl(text,q){
  const t=String(text==null?'':text);
  const qs=q!=null?termsFrom(q):terms();
  if(!qs.length)return esc(t);
  const lower=t.toLowerCase();
  const ranges=[];
  qs.forEach(function(q){
    let idx=0;
    while((idx=lower.indexOf(q,idx))>-1){ranges.push([idx,idx+q.length]);idx+=q.length;}
  });
  if(!ranges.length)return esc(t);
  ranges.sort(function(a,b){return a[0]-b[0];});
  const merged=[];
  ranges.forEach(function(r){
    const last=merged[merged.length-1];
    if(last&&r[0]<=last[1])last[1]=Math.max(last[1],r[1]);
    else merged.push(r.slice());
  });
  let res='',pos=0;
  merged.forEach(function(r){res+=esc(t.slice(pos,r[0]))+'<mark>'+esc(t.slice(r[0],r[1]))+'</mark>';pos=r[1];});
  res+=esc(t.slice(pos));
  return res;
}
const failedFav=new Set();
function favUrl(u){try{const x=new URL(u);if(!/^https?:$/.test(x.protocol))return '';return x.origin+'/favicon.ico';}catch(e){return '';}}
function favHTML(l){
  if(l.type==='rdp'&&l.rdp){
    const hue=hashStr(l.rdp.host)%360;
    return '<div class="fav rdp-fav" style="--fh:'+hue+'">'+ic('monitor',18)+'</div>';
  }
  const dom=domainOf(l.url),hue=hashStr(dom)%360;
  const mono=esc((l.title||dom).trim().charAt(0).toUpperCase()||'?');
  let img='';
  if(data.settings.favicons&&!failedFav.has(dom)){const fu=favUrl(l.url);if(fu)img='<img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-fav="'+esc(dom)+'" src="'+esc(fu)+'">';}
  return '<div class="fav" style="--fh:'+hue+'"><span>'+mono+'</span>'+img+'</div>';
}
function cardHTML(l,i){
  const sel=ui.sel.has(l.id);
  const canDrag=ui.sort==='manual'&&!ui.bulk&&!terms().length;
  const isRdp=l.type==='rdp';
  const tags=l.tags.slice(0,3).map(function(t){
    return '<button class="tag'+(ui.tags.has(t)?' on':'')+'" data-action="tag" data-tag="'+esc(t)+'" title="按标签筛选">#'+esc(t)+'</button>';
  }).join('');
  return '<article class="card'+(l.pinned?' pinned':'')+(sel?' selected':'')+(isRdp?' rdp':'')+'" style="--i:'+Math.min(i,8)+'" data-id="'+esc(l.id)+'" draggable="'+canDrag+'" tabindex="0" aria-label="'+esc(l.title)+(l.pinned?'，已置顶':'')+(isRdp?'，远程桌面':'')+(sel?'，已选中':'')+'">'
  +'<label class="check" title="选择"><input type="checkbox" data-check="'+esc(l.id)+'"'+(sel?' checked':'')+'><span>'+ic('check',12)+'</span></label>'
  +(l.pinned?'<span class="pin-flag" title="已置顶">'+ic('pin',13)+'</span>':'')
  +'<div class="card-head">'+favHTML(l)
  +'<div class="card-tt"><a class="title" href="'+(isRdp?'#':esc(safeHref(l.url)))+'" target="_blank" rel="noopener" data-open="'+esc(l.id)+'">'+hl(l.title)+'</a>'
  +'<span class="domain">'+hl(linkAddr(l))+(isRdp?'<span class="rdp-badge">RDP</span>':'')+'</span></div>'
  +'<button class="icon-btn sm kebab" data-action="card-menu" data-id="'+esc(l.id)+'" aria-label="更多操作">'+ic('more',15)+'</button></div>'
  +(l.desc?'<p class="desc">'+hl(l.desc)+'</p>':'')
  +(tags?'<div class="card-foot"><div class="tags">'+tags+'</div></div>':'')
  +'</article>';
}
function gridHTML(links){return '<div class="grid'+(data.settings.layout==='list'?' list':'')+'">'+links.map(function(l,i){return cardHTML(l,i);}).join('')+'</div>';}
function pinnedSectionHTML(pinned){
  return '<section class="group pinned-sec reveal" data-section="__pinned">'
  +'<div class="group-head"><span style="width:18px"></span><span style="color:var(--amber);display:flex">'+ic('pin',15)+'</span>'
  +'<h3>置顶</h3><span class="gcount">'+pinned.length+'</span><span class="spacer"></span></div>'
  +'<div class="group-body" data-dropgroup="__pinned">'+gridHTML(pinned)+'</div></section>';
}
function sectionHTML(g,idx){
  const links=data.links.filter(function(l){return l.groupId===g.id&&!l.pinned;});
  return '<section class="group reveal'+(g.collapsed?' collapsed':'')+'" data-section="'+esc(g.id)+'" style="--i:'+Math.min(idx+1,10)+'">'
  +'<div class="group-head" data-ghead="'+esc(g.id)+'">'
  +'<span class="grip" draggable="true" data-gdrag="'+esc(g.id)+'" title="拖拽排序分组">'+ic('grip',14)+'</span>'
  +'<i class="dot" style="--c:'+esc(g.color)+'"></i><h3>'+esc(g.name)+'</h3><span class="gcount">'+links.length+'</span><span class="spacer"></span>'
  +'<button class="icon-btn sm" data-action="add" data-group="'+esc(g.id)+'" title="在此分组新增站点">'+ic('plus',14)+'</button>'
  +'<button class="icon-btn sm" data-action="group-menu" data-id="'+esc(g.id)+'" title="分组操作">'+ic('more',14)+'</button>'
  +'<button class="icon-btn sm chev" data-action="collapse" data-id="'+esc(g.id)+'" title="折叠 / 展开">'+ic('chevD',14)+'</button></div>'
  +(g.collapsed?'':'<div class="group-body" data-dropgroup="'+esc(g.id)+'">'
  +(links.length?gridHTML(links):'<div class="dropzone">'+ic('inbox',16)+'<span>空分组 — 拖拽站点到这里，或</span><button data-action="add" data-group="'+esc(g.id)+'">添加站点</button></div>')
  +'</div>')+'</section>';
}
function ungroupedSectionHTML(links){
  return '<section class="group reveal" data-section="__ungrouped">'
  +'<div class="group-head"><span style="width:18px"></span><i class="dot" style="--c:var(--slate)"></i>'
  +'<h3>未分组</h3><span class="gcount">'+links.length+'</span><span class="spacer"></span>'
  +'<button class="icon-btn sm" data-action="add" title="新增站点">'+ic('plus',14)+'</button></div>'
  +'<div class="group-body" data-dropgroup="__ungrouped">'+gridHTML(links)+'</div></section>';
}
function emptyArt(){return '<div class="art">'+logoSVG(104)+'</div>';}
function emptyAllHTML(){
  return '<div class="empty reveal">'+emptyArt()+'<h3>你的书签，收好了</h3><p>先添加第一个网址或远程桌面，也可以从浏览器书签批量导入。想跨设备同步时，再开启服务就好。</p>'
  +'<div class="row"><button class="btn primary" data-action="add">'+ic('plus',15)+' 新增站点</button>'
  +'<button class="btn" data-action="import">'+ic('upload',15)+' 导入书签 / JSON</button>'
  +'<button class="btn ghost" data-action="deploy-guide">'+ic('server',15)+' 部署指南</button></div></div>';
}
function emptySearchHTML(){
  const q=ui.query.trim();
  const engines=Object.keys(ENGINES).map(function(k){
    return '<button class="btn ghost sm" data-action="engine" data-engine="'+k+'">'+ic('globe',14)+' '+ENGINES[k].name+'</button>';
  }).join('');
  return '<div class="empty reveal">'+emptyArt()+'<h3>没有找到「'+esc(q)+'」</h3><p>试试其他关键词，把它添加为新站点，或直接去网页搜索。</p>'
  +'<div class="row"><button class="btn primary" data-action="add-from-query">'+ic('plus',15)+' 添加为站点</button>'
  +'<button class="btn" data-action="clear-filters">'+ic('x',15)+' 清除筛选</button></div>'
  +'<div class="row">'+engines+'</div></div>';
}
function emptyFilterHTML(){
  const g=getGroup(ui.group);
  return '<div class="empty reveal">'+emptyArt()+'<h3>这里还没有站点</h3><p>'+(g?'「'+esc(g.name)+'」分组是空的。':'当前筛选条件下没有匹配的站点。')+'</p>'
  +'<div class="row"><button class="btn primary" data-action="add"'+(g?' data-group="'+esc(g.id)+'"':'')+'>'+ic('plus',15)+' 新增站点</button>'
  +(filtersActive()?'<button class="btn" data-action="clear-filters">'+ic('x',15)+' 清除筛选</button>':'')+'</div></div>';
}
function renderContent(){
  const box=$('#content');
  if(box)box.classList.toggle('no-anim',terms().length>0);
  const arr=visible();
  let html='';
  if(!data.links.length)html=emptyAllHTML();
  else if(terms().length&&!arr.length)html=emptySearchHTML();
  else if(grouped()){
    const pinned=data.links.filter(function(l){return l.pinned;});
    const ung=data.links.filter(function(l){return !l.groupId&&!l.pinned;});
    html=(pinned.length?pinnedSectionHTML(pinned):'')+data.groups.map(function(g,i){return sectionHTML(g,i);}).join('')+(ung.length?ungroupedSectionHTML(ung):'');
  }else{html=arr.length?gridHTML(arr):emptyFilterHTML();}
  $('#content').innerHTML=html;
}
function renderSidebar(){
  const counts={};data.links.forEach(function(l){counts[l.groupId]=(counts[l.groupId]||0)+1;});
  const pinnedN=data.links.filter(function(l){return l.pinned;}).length;
  const ungN=counts['']||0;
  const railMode=getSidebarMode()==='rail';
  function item(action,attrs,icon,name,count,on){
    const tip=esc(name)+(count!=null?' · '+count:'');
    const label=esc(name)+(count!=null?'，'+count+' 个站点':'');
    return '<button class="side-item'+(on?' on':'')+'" data-action="'+action+'" data-tip="'+tip+'" aria-label="'+label+'"'+(on?' aria-current="true"':'')+' '+attrs+'>'
      +'<i class="si-ic">'+icon+'</i><span>'+esc(name)+'</span>'+(count!=null?'<em>'+count+'</em>':'')+'</button>';
  }
  let html='<div class="side-peek-bar"><span>临时预览 · 不影响侧栏固定状态</span>'
  +'<button class="btn primary" data-action="side-pin" title="把侧栏固定为常驻展开">'+ic('pin',13)+' 固定展开</button></div>'
  +'<div class="side-top"><b>浏览</b><span class="side-top-actions">'
  /* 隐藏按钮排在折叠按钮左侧：静态时透明，头部悬停才浮现，折叠按钮始终贴在右端不漂移 */
  +'<button class="icon-btn sm side-hide-btn" data-action="side-hide" data-tip="取消固定 · 隐藏侧栏 (S)" aria-label="取消固定并隐藏侧栏">'+ic('sideOff',15)+'</button>'
  +'<button class="icon-btn sm side-rail-btn" data-action="side-rail" data-tip="'+(railMode?'展开完整侧栏':'收起为图标栏')+' (Shift+S)" aria-label="'+(railMode?'展开完整侧栏':'收起为图标栏')+'">'+ic(railMode?'sideExpanded':'sideRail',15)+'</button>'
  +'<button class="icon-btn sm side-close" data-action="sidebar-close" aria-label="关闭侧栏">'+ic('x',16)+'</button>'
  +'</span></div>'
  +'<nav class="side-sec" aria-label="快速导航">'
  +item('nav','data-group="all"',ic('home',16),'全部站点',data.links.length,ui.group==='all')
  +item('nav','data-group="pinned"',ic('pin',16),'置顶站点',pinnedN,ui.group==='pinned')
  +(ungN?item('nav','data-group="ungrouped" data-gdrop="__ungrouped"',ic('inbox',16),'未分组',ungN,ui.group==='ungrouped'):'')
  +'</nav>'
  +'<div class="side-head"><span>分组</span><button class="icon-btn sm" data-action="add-group" data-tip="新建分组" aria-label="新建分组">'+ic('plus',13)+'</button></div><nav class="side-sec">'
  +(data.groups.length?data.groups.map(function(g){
    return item('nav','data-group="'+esc(g.id)+'" data-gdrop="'+esc(g.id)+'"','<i class="dot" style="--c:'+esc(g.color)+'"></i>',g.name,counts[g.id]||0,ui.group===g.id);
  }).join(''):'<p class="side-empty" style="font-size:11.5px;color:var(--faint);padding:2px 10px">还没有分组，点 + 新建</p>')+'</nav>'
  +'<div class="side-head"><span>标签</span></div><div class="side-tags">'
  +(allTags().slice(0,14).map(function(e){
    return '<button class="tag'+(ui.tags.has(e[0])?' on':'')+'" data-action="tag" data-tag="'+esc(e[0])+'" data-tip="右键管理标签">#'+esc(e[0])+'</button>';
  }).join('')||'<span class="side-empty" style="font-size:11.5px;color:var(--faint);padding:2px 2px">暂无标签</span>')+'</div>'
  +'<div class="side-head"><span>视图</span><button class="icon-btn sm" data-action="view-save" data-tip="保存当前筛选为视图" aria-label="保存当前筛选为视图">'+ic('plus',13)+'</button></div><nav class="side-sec">'
  +(data.views.length?data.views.map(function(v){
    return '<div class="side-view"><button class="side-item'+(ui.activeView===v.id?' on':'')+'" data-action="view-apply" data-id="'+esc(v.id)+'" data-tip="视图：'+esc(v.name)+'" aria-label="打开视图：'+esc(v.name)+'"'+(ui.activeView===v.id?' aria-current="true"':'')+'>'+ic('bookmark',14)+'<span>'+esc(v.name)+'</span></button>'
    +'<button class="icon-btn sm" data-action="view-del" data-id="'+esc(v.id)+'" data-tip="删除视图" aria-label="删除视图：'+esc(v.name)+'">'+ic('x',12)+'</button></div>';
  }).join(''):'<p class="side-empty" style="font-size:11.5px;color:var(--faint);padding:2px 10px">把常用筛选保存成一键视图</p>')
  +'</nav><div class="side-sync" id="sideSync"></div>';
  $('#sidebar').innerHTML=html;
}
function groupSelectOptions(){
  let h='<option value="all"'+(ui.group==='all'?' selected':'')+'>全部站点</option>'
  +'<option value="pinned"'+(ui.group==='pinned'?' selected':'')+'>置顶站点</option>'
  +'<option value="ungrouped"'+(ui.group==='ungrouped'?' selected':'')+'>未分组</option>';
  h+=data.groups.map(function(g){return '<option value="'+esc(g.id)+'"'+(ui.group===g.id?' selected':'')+'>'+esc(g.name)+'</option>';}).join('');
  return h;
}
function renderToolbar(){
  const arr=visible();
  const q=ui.query.trim();
  let title='全部站点';
  if(q&&ui.group!=='all'){
    const g=getGroup(ui.group);
    const scope=ui.group==='pinned'?'置顶':ui.group==='ungrouped'?'未分组':(g?g.name:'当前分组');
    title='「'+scope+'」内搜索「'+q+'」';
  }
  else if(q)title='搜索「'+q+'」';
  else if(ui.group==='pinned')title='置顶站点';
  else if(ui.group==='ungrouped')title='未分组';
  else if(ui.group!=='all'){const g=getGroup(ui.group);title=g?g.name:'全部站点';}
  const count=grouped()?data.links.length:arr.length;
  const sorts=[['manual','手动排序'],['added','最近添加'],['name','名称 A→Z']];
  const inSearch=q.length>0;
  const tags=allTags().slice(0,16);
  $('#toolbar').innerHTML=
  '<div class="tb-row"><div class="tb-title"><h2>'+esc(title)+'</h2><span class="count">'+count+' 个站点</span></div>'
  +'<div class="tb-controls">'
  +'<span class="sel-wrap tb-group"><select class="tb-select" id="groupSelect" aria-label="分组筛选">'+groupSelectOptions()+'</select></span>'
  +'<span class="sel-wrap"><select class="tb-select" id="sortSelect" aria-label="排序方式"'+(inSearch?' disabled title="搜索结果按匹配度排序"':'')+'>'
  +(inSearch?'<option selected>按匹配度</option>':sorts.map(function(s){
    return '<option value="'+s[0]+'"'+(ui.sort===s[0]?' selected':'')+'>'+s[1]+'</option>';}).join(''))+'</select></span>'
  +'<span class="seg" role="group" aria-label="布局">'
  +'<button data-action="layout" data-layout="grid" class="'+(data.settings.layout==='grid'?'on':'')+'" title="网格视图">'+ic('grid',14)+'</button>'
  +'<button data-action="layout" data-layout="list" class="'+(data.settings.layout==='list'?'on':'')+'" title="列表视图">'+ic('list',14)+'</button></span>'
  +'<button class="icon-btn'+(ui.bulk?' on':'')+'" data-action="bulk" title="批量管理 (B)">'+ic('checkSquare',16)+'</button>'
  +'<button class="icon-btn" data-action="view-save" title="保存当前视图">'+ic('bookmark',16)+'</button>'
  +'</div></div>'
  +(tags.length?'<div class="tagrow">'+ic('tag',13)+'<div class="tagrow-scroll">'
  +tags.map(function(e){return '<button class="tag'+(ui.tags.has(e[0])?' on':'')+'" data-action="tag" data-tag="'+esc(e[0])+'" title="右键管理标签">#'+esc(e[0])+' <span style="opacity:.55">'+e[1]+'</span></button>';}).join('')
  +'</div>'+(filtersActive()?'<button class="clear-filters" data-action="clear-filters">'+ic('x',12)+' 清除筛选</button>':'')
  +'</div>':'');
}
function renderSelBar(){
  const n=ui.sel.size;
  if(!n){$('#selBar').innerHTML='';return;}
  const allPinned=Array.from(ui.sel).every(function(id){const l=linkById(id);return l&&l.pinned;});
  $('#selBar').innerHTML='<div class="sel-pill"><span>已选 <b>'+n+'</b> 项</span>'
  +'<button class="btn ghost sm" data-action="sel-all">'+ic('checkSquare',14)+' 全选当前</button><span class="vr"></span>'
  +'<span class="sel-wrap"><select class="tb-select" id="selMove"><option value="__none">移动到分组…</option><option value="__ungrouped">未分组</option>'
  +data.groups.map(function(g){return '<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>';}).join('')+'</select></span>'
  +'<button class="btn ghost sm" data-action="sel-tag">'+ic('tag',14)+' 加标签</button>'
  +'<button class="btn ghost sm" data-action="sel-pin">'+ic('pin',14)+' '+(allPinned?'取消置顶':'置顶')+'</button>'
  +'<button class="btn danger sm" data-action="sel-del">'+ic('trash',14)+' 删除</button><span class="vr"></span>'
  +'<button class="btn sm" data-action="sel-done">'+ic('x',14)+' 完成</button></div>';
}
const STATUS_META={
  ok:{icon:'cloud',text:function(){return '已同步 '+(Sync.lastSync?fmtTime(Sync.lastSync):'');}},
  busy:{icon:'refresh',text:function(){return '同步中…';}},
  warn:{icon:'server',text:function(){return '本地模式';}},
  err:{icon:'alert',text:function(){return '同步失败';}},
  conflict:{icon:'conflict',text:function(){return '有未同步修改';}}
};
function renderSyncBits(){
  const meta=STATUS_META[Sync.status]||STATUS_META.warn;
  const chip=$('#syncChip');
  if(chip){
    chip.className='sync-chip '+Sync.status;
    chip.innerHTML='<span class="dot"></span>'+ic(meta.icon,14,Sync.status==='busy'?'spin':'')+'<span class="hide-sm">'+meta.text()+'</span>';
    chip.title=Sync.mode==='server'?'服务器实时同步 · 点击查看设置':'本地模式 · 点击查看部署指南';
  }
  const ss=$('#sideSync');
  if(ss){
    const modeText=Sync.mode==='server'
      ?(Sync.status==='ok'?'服务器已同步':Sync.status==='busy'?'正在连接服务器':Sync.status==='err'?'服务器连接失败':'服务器同步')
      :'本地浏览器缓存';
    ss.innerHTML='<span class="ss-ic '+Sync.status+'">'+ic(meta.icon,16,Sync.status==='busy'?'spin':'')+'</span>'
    +'<div class="ss-tt"><b>'+modeText+'</b><span>data.json · '+jsonSize()+' KB</span></div>'
    +'<button class="icon-btn sm" data-action="sync-now" title="立即同步">'+ic('refresh',14)+'</button>';
  }
  const fm=$('#footMode');
  if(fm){
    const foot={ok:'已同步',busy:'同步中',warn:'本地模式',err:'同步失败',conflict:'冲突待处理'}[Sync.status]||'本地模式';
    fm.textContent='● '+foot+' · 数据源 data.json';
    fm.title=Sync.mode==='server'?('服务器同步 · '+(Sync.lastSync?'上次 '+fmtTime(Sync.lastSync):'等待首次同步')):'数据仅保存在本浏览器';
  }
  const fs=$('#footSize');if(fs)fs.textContent='data.json '+jsonSize()+' KB · rev '+data.rev;
  const box=$('#syncStatusBox');
  if(box){
    const pill={ok:['ok','已连接'],busy:['busy','连接中'],warn:['warn','本地模式'],err:['err','连接失败'],conflict:['warn','冲突待处理']}[Sync.status]||['warn','本地模式'];
    box.innerHTML=
    '<div class="r"><span>状态</span><b><span class="pill '+pill[0]+'">'+ic(meta.icon,12)+' '+pill[1]+'</span></b></div>'
    +'<div class="r"><span>数据文件</span><b>'+esc(Sync.url())+'</b></div>'
    +'<div class="r"><span>保存接口</span><b>'+esc(Sync.saveUrl())+'</b></div>'
    +'<div class="r"><span>最近同步</span><b>'+(Sync.lastSync?fmtTime(Sync.lastSync):'—')+'</b></div>'
    +'<div class="r"><span>数据修订</span><b>rev '+data.rev+' · '+data.links.length+' 站点 · '+jsonSize()+' KB</b></div>';
  }
}
function resolvedTheme(){
  const t=data.settings.theme;
  if(t==='auto')return window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';
  return t==='light'?'light':'dark';
}
function applyPrefs(){
  const th=resolvedTheme();
  document.documentElement.dataset.theme=th;
  document.documentElement.dataset.density=data.settings.density==='compact'?'compact':(data.settings.density==='comfy'?'comfy':'cozy');
  document.documentElement.dataset.accent=data.settings.accent||'aurora';
  document.body.classList.toggle('no-fx',!data.settings.effects);
  document.body.classList.toggle('bulk',ui.bulk);
  try{localStorage.setItem('beacon:theme',data.settings.theme);}catch(e){}
  const tb=$('#themeBtn');
  if(tb)tb.innerHTML=ic(th==='dark'?'moon':'sun',18);
  const mc=document.querySelector('meta[name="theme-color"]');
  if(mc)mc.setAttribute('content',th==='dark'?'#0a141d':'#f3f1ea');
}
function renderAll(){
  applyPrefs();renderSidebar();renderToolbar();renderContent();renderSelBar();renderSyncBits();updateUndoBtn();updateSideBtn();
  $('#sClear').hidden=!ui.query;
  if(ui.drawer){if(linkById(ui.drawer))renderDrawer(ui.drawer);else closeDrawer();}
}
function tick(){
  const t=new Date();
  $('#clockHM').innerHTML=pad2(t.getHours())+'<span class="colon">:</span>'+pad2(t.getMinutes());
  $('#clockS').textContent=pad2(t.getSeconds());
  const wk=['日','一','二','三','四','五','六'][t.getDay()];
  $('#dateline').textContent=fmtDate(t)+' · 星期'+wk;
  const h=t.getHours();
  const g=h<5?'夜深了':h<11?'早上好':h<13?'中午好':h<18?'下午好':'晚上好';
  $('#greet').innerHTML=g+'，<b>'+esc(data.settings.name||'船长')+'</b> ⚓ 欢迎回港';
}
function openDrawer(id){ui.drawer=id;ui.revealPw=false;renderDrawer(id);}
function closeDrawer(){ui.drawer=null;$('#drawerRoot').innerHTML='';}
function credRow(k,v,actions){
  return '<div class="cred"><span class="k">'+k+'</span><span class="v">'+v+'</span>'+(actions||'')+'</div>';
}
function renderDrawer(id){
  const l=linkById(id);if(!l){closeDrawer();return;}
  const g=getGroup(l.groupId);
  const isRdp=l.type==='rdp';
  let mid='';
  if(isRdp){
    const r=l.rdp;
    mid='<div class="d-actions"><button class="btn primary" data-action="rdp-connect" data-id="'+esc(l.id)+'">'+ic('monitor',15)+' 连接远程桌面</button>'
    +'<button class="btn" data-action="rdp-download" data-id="'+esc(l.id)+'">'+ic('download',15)+' 下载 .rdp</button></div>'
    +'<div class="d-sec"><div class="lbl">'+ic('monitor',12)+' 连接信息</div>'
    +credRow('主机',esc(r.host),'<button class="icon-btn sm" data-action="rdp-copy-addr" data-id="'+esc(l.id)+'" title="复制地址">'+ic('copy',13)+'</button>')
    +credRow('端口',String(r.port),'')
    +credRow('账户',esc(r.user||'—'),r.user?'<button class="icon-btn sm" data-action="rdp-copy-user" data-id="'+esc(l.id)+'" title="复制账户">'+ic('copy',13)+'</button>':'')
    +credRow('密码',r.password?(ui.revealPw?esc(r.password):'••••••••'):'<span style="color:var(--faint)">未保存，连接时输入</span>',
      r.password?'<button class="icon-btn sm" data-action="rdp-reveal" aria-label="'+(ui.revealPw?'隐藏密码':'显示密码')+'" title="显示 / 隐藏">'+ic(ui.revealPw?'eyeOff':'eye',13)+'</button><button class="icon-btn sm" data-action="rdp-copy-pass" data-id="'+esc(l.id)+'" title="复制密码">'+ic('key',13)+'</button>':'')
    +credRow('选项',(r.admin?'管理员会话':'普通会话')+' · '+(r.cleanCred?'连接后清除凭据':'保留凭据'),'')
    +'</div>'
    +'<p class="note">'+ic('shield',14)+'<span>一键登录需要本机运行 agent.js 助手（设置 → 远程桌面）。未安装助手时将下载 .rdp 文件，账户已预填。</span></p>';
  }else{
    mid='<div class="d-url">'+esc(l.url)+'</div>'
    +'<div class="d-actions"><button class="btn primary" data-action="open" data-id="'+esc(l.id)+'">'+ic('external',15)+' 打开站点</button>'
    +'<button class="btn" data-action="copy" data-id="'+esc(l.id)+'">'+ic('copy',15)+' 复制链接</button></div>';
  }
  $('#drawerRoot').innerHTML='<div class="scrim" data-action="drawer-close"></div>'
  +'<aside class="drawer" role="dialog" aria-modal="true" aria-label="站点详情">'
  +'<div class="drawer-head"><span class="lbl">'+(isRdp?'远程桌面详情':'站点详情')+'</span><button class="icon-btn" data-action="drawer-close" aria-label="关闭">'+ic('x',18)+'</button></div>'
  +'<div class="d-hero">'+favHTML(l)+'<div><h3>'+esc(l.title)+(l.pinned?' <span style="color:var(--amber)">'+ic('pin',14)+'</span>':'')+'</h3>'
  +'<span class="d-domain">'+ic(isRdp?'monitor':'globe',12)+' '+esc(linkAddr(l))+'</span></div></div>'
  +mid
  +'<div class="d-meta">'
  +'<div class="m"><span>分组</span><b style="color:'+cssEsc(g?g.color:'inherit')+'">'+esc(groupName(l.groupId))+'</b></div>'
  +'<div class="m"><span>添加时间</span><b>'+fmtDate(l.createdAt)+'</b></div></div>'
  +(l.desc?'<div class="d-sec"><div class="lbl">'+ic('info',12)+' 备注</div><p class="d-desc">'+esc(l.desc)+'</p></div>':'')
  +(l.tags.length?'<div class="d-sec"><div class="lbl">'+ic('tag',12)+' 标签</div><div class="d-tags">'
  +l.tags.map(function(t){return '<button class="tag'+(ui.tags.has(t)?' on':'')+'" data-action="tag" data-tag="'+esc(t)+'">#'+esc(t)+'</button>';}).join('')+'</div></div>':'')
  +'<div class="d-foot"><button class="btn" data-action="edit" data-id="'+esc(l.id)+'">'+ic('edit',14)+' 编辑</button>'
  +'<button class="btn" data-action="pin" data-id="'+esc(l.id)+'">'+ic('pin',14)+' '+(l.pinned?'取消置顶':'置顶')+'</button>'
  +'<button class="btn danger" data-action="del" data-id="'+esc(l.id)+'">'+ic('trash',14)+' 删除</button></div>'
  +'</aside>';
}
function closeMenu(){$('#ctxRoot').style.display='none';$('#ctxRoot').innerHTML='';}
function showMenu(items,x,y){
  const root=$('#ctxRoot');
  root.innerHTML='<div class="ctx" role="menu">'+items.map(function(it,i){
    if(it.sep)return '<div class="sep"></div>';
    return '<button data-mi="'+i+'" class="'+(it.danger?'danger':'')+'"'+(it.disabled?' disabled':'')+'>'+ic(it.icon||'chevR',15)+' '+esc(it.label)+'</button>';
  }).join('')+'</div>';
  root.style.display='block';
  const menu=root.firstElementChild;
  const r=menu.getBoundingClientRect();
  root.style.left=clamp(x,8,window.innerWidth-r.width-8)+'px';
  root.style.top=clamp(y,8,window.innerHeight-r.height-8)+'px';
  menu.addEventListener('click',function(ev){
    const b=ev.target.closest('[data-mi]');
    if(!b)return;
    const it=items[+b.dataset.mi];
    closeMenu();
    if(it&&it.fn)it.fn();
  });
}
function cardMenuItems(id){
  const l=linkById(id);if(!l)return [];
  const common=[
    {icon:'info',label:'查看详情',fn:function(){openDrawer(id);}},
    {sep:true},
    {icon:'pin',label:l.pinned?'取消置顶':'置顶到首页',fn:function(){togglePin(id);}},
    {icon:'edit',label:'编辑',fn:function(){openLinkModal(id);}},
    {icon:'folder',label:'移动到分组…',fn:function(){openMoveModal([id]);}},
    {icon:'arrowUp',label:'上移',fn:function(){nudge(id,-1);}},
    {icon:'arrowDown',label:'下移',fn:function(){nudge(id,1);}},
    {sep:true},
    {icon:'trash',label:'删除',danger:true,fn:function(){deleteLinks([id]);}}
  ];
  if(l.type==='rdp'){
    const head=[
      {icon:'monitor',label:'连接远程桌面',fn:function(){launchRdp(l);}},
      {icon:'download',label:'下载 .rdp 文件',fn:function(){rdpFallback(l,true);}},
      {icon:'copy',label:'复制地址',fn:function(){copyText(linkAddr(l)).then(function(ok){toast(ok?'地址已复制':'复制失败',{type:ok?'info':'error',duration:2000});});}}
    ];
    if(l.rdp.password)head.push({icon:'key',label:'复制密码',fn:function(){copyText(l.rdp.password).then(function(ok){toast(ok?'密码已复制':'复制失败',{type:ok?'info':'error',duration:2000});});}});
    return head.concat(common);
  }
  return [
    {icon:'external',label:'打开站点',fn:function(){openLink(id);}},
    {icon:'globe',label:'强制新标签页打开',fn:function(){openLink(id,true);}},
    {icon:'copy',label:'复制链接',fn:function(){copyLink(id);}}
  ].concat(common);
}
function tagMenu(tag,x,y){
  const n=data.links.filter(function(l){return l.tags.indexOf(tag)>-1;}).length;
  showMenu([
    {icon:'tag',label:ui.tags.has(tag)?('取消筛选 #'+tag):('筛选 #'+tag),fn:function(){
      if(ui.tags.has(tag))ui.tags.delete(tag);else ui.tags.add(tag);
      ui.activeView=null;renderAll();
    }},
    {icon:'edit',label:'重命名标签',fn:function(){openTagRename(tag);}},
    {sep:true},
    {icon:'trash',label:'从 '+n+' 个站点移除',danger:true,fn:function(){removeTag(tag);}}
  ],x,y);
}
function openTagRename(old){
  openModal({title:'重命名标签',icon:'tag',
  body:'<form id="trForm" class="form"><div class="field"><label>新名称</label><input id="trName" maxlength="12" value="'+esc(old)+'" autofocus></div><p class="form-err" id="trErr" hidden></p></form>',
  footer:'<button class="btn" data-action="modal-close">取消</button><button class="btn primary" type="submit" form="trForm">保存</button>',
  onMount:function(){$('#trForm').addEventListener('submit',function(ev){
    ev.preventDefault();
    const nn=$('#trName').value.trim().replace(/^#/,'');
    if(!nn){formErr('#trErr','请输入名称');return;}
    if(nn===old){closeModal();return;}
    if(ui.tags.has(old)){ui.tags.delete(old);ui.tags.add(nn);}
    closeModal();
    commit(function(d){
      d.links.forEach(function(l){
        const i=l.tags.indexOf(old);
        if(i>-1){if(l.tags.indexOf(nn)===-1)l.tags[i]=nn;else l.tags.splice(i,1);}
      });
    },{undoable:true,label:'标签已重命名为 #'+nn});
  });}});
}
function removeTag(tag){
  const n=data.links.filter(function(l){return l.tags.indexOf(tag)>-1;}).length;
  ui.tags.delete(tag);
  commit(function(d){d.links.forEach(function(l){const i=l.tags.indexOf(tag);if(i>-1)l.tags.splice(i,1);});},
  {undoable:true,label:'已从 '+n+' 个站点移除 #'+tag});
}
function openModal(opts){
  ui.modal=true;ui.lastFocus=document.activeElement;
  document.body.classList.add('modal-open');
  const root=$('#modalRoot');
  root.innerHTML='<div class="scrim" data-action="modal-close"></div>'
  +'<div class="modal'+(opts.wide?' wide':'')+'" role="dialog" aria-modal="true" aria-label="'+esc(opts.title)+'">'
  +'<header><h3>'+ic(opts.icon||'info',17)+' '+esc(opts.title)+'</h3><button class="icon-btn" data-action="modal-close" aria-label="关闭">'+ic('x',18)+'</button></header>'
  +'<div class="modal-body">'+opts.body+'</div>'
  +(opts.footer?'<footer>'+opts.footer+'</footer>':'')+'</div>';
  root.classList.add('open');
  if(opts.onMount)opts.onMount();
  const f=root.querySelector('[autofocus]')||root.querySelector('input,select,textarea')||root.querySelector('.modal header .icon-btn');
  if(f)setTimeout(function(){f.focus();},60);
}
function closeModal(){
  if(!ui.modal)return;
  ui.modal=false;ui.confirmFn=null;
  const root=$('#modalRoot');root.classList.remove('open');root.innerHTML='';
  if(!cmdk.open)document.body.classList.remove('modal-open');
  if(ui.lastFocus&&ui.lastFocus.isConnected){try{ui.lastFocus.focus();}catch(e){}}
}
function openConfirm(opts){
  ui.confirmFn=opts.fn;
  openModal({title:opts.title,icon:'alert',
  body:'<p style="font-size:13px;color:var(--dim);line-height:1.7">'+opts.msg+'</p>',
  footer:'<button class="btn" data-action="modal-close">取消</button><button class="btn '+(opts.danger?'danger':'primary')+'" data-action="confirm-ok">'+esc(opts.ok||'确定')+'</button>'});
}
function groupOptions(sel){
  return '<option value=""'+(sel===''?' selected':'')+'>未分组</option>'
  +data.groups.map(function(g){return '<option value="'+esc(g.id)+'"'+(g.id===sel?' selected':'')+'>'+esc(g.name)+'</option>';}).join('');
}
function openLinkModal(editId,prefill){
  prefill=prefill||{};
  const l=editId?linkById(editId):null;
  ui.linkEdit=l?l.id:null;ui.linkTab='single';ui.formTags=l?l.tags.slice():[];
  ui.linkType=l?(l.type||'url'):(prefill.type||'url');
  const gid=l?l.groupId:(prefill.group&&getGroup(prefill.group)?prefill.group:(getGroup(ui.group)?ui.group:''));
  const r=l&&l.rdp?l.rdp:{host:'',port:3389,user:'',password:'',admin:false,cleanCred:true};
  const tabs=l?'':'<div class="mini-tabs"><button class="on" data-action="ltab" data-tab="single">'+ic('link',13)+' 单个站点</button>'
  +'<button data-action="ltab" data-tab="batch">'+ic('layers',13)+' 批量粘贴</button></div>';
  const typeSeg=l?'':'<div class="seg-big" id="typeSeg" style="margin-bottom:14px">'
  +'<button data-action="link-type" data-type="url" class="'+(ui.linkType==='url'?'on':'')+'">'+ic('link',14)+' 网址</button>'
  +'<button data-action="link-type" data-type="rdp" class="'+(ui.linkType==='rdp'?'on':'')+'">'+ic('monitor',14)+' 远程桌面</button></div>';
  const urlFields='<div id="urlFields"'+(ui.linkType==='url'?'':' hidden')+' style="display:flex;flex-direction:column;gap:13px">'
  +'<div class="link-preview" id="linkPreview"></div>'
  +'<div class="field"><label>网址 *</label><input id="fUrl" placeholder="https://example.com 或 192.168.1.10:8096" value="'+esc(l&&l.type!=='rdp'?l.url:(prefill.url||''))+'"'+(ui.linkType==='url'?' autofocus':'')+'></div></div>';
  const rdpFields='<div id="rdpFields"'+(ui.linkType==='rdp'?'':' hidden')+' style="display:flex;flex-direction:column;gap:13px">'
  +'<div class="link-preview" id="rdpPreview"></div>'
  +'<div class="field-row"><div class="field" style="flex:2"><label>IP / 主机名 *</label><input id="rHost" placeholder="192.168.1.20 或 pc.example.lan" value="'+esc(r.host)+'"'+(ui.linkType==='rdp'?' autofocus':'')+' spellcheck="false"></div>'
  +'<div class="field" style="flex:1"><label>端口</label><input id="rPort" type="number" min="1" max="65535" value="'+r.port+'"></div></div>'
  +'<div class="field-row"><div class="field"><label>账户</label><input id="rUser" placeholder="Administrator 或 DOMAIN\\user" value="'+esc(r.user)+'" spellcheck="false"></div>'
  +'<div class="field"><label>密码</label><div class="pw-row"><input id="rPass" type="password" placeholder="留空则连接时输入" value="'+esc(r.password)+'"><button type="button" class="icon-btn sm" data-action="rdp-form-reveal" aria-label="显示或隐藏密码" title="显示 / 隐藏密码">'+ic('eye',14)+'</button></div>'
  +'<p class="note" style="font-size:11px">'+ic('alert',13)+'<span>密码将明文写入 data.json 并随导出文件一起保存，仅建议在受信任环境使用。</span></p></div></div>'
  +'<label class="switch-row"><span>'+ic('shield',15)+' 管理员会话（/admin）</span><span class="switch"><input type="checkbox" id="rAdmin"'+(r.admin?' checked':'')+'><i></i></span></label>'
  +'<label class="switch-row"><span>'+ic('key',15)+' 连接后自动清除本机凭据</span><span class="switch"><input type="checkbox" id="rClean"'+(r.cleanCred?' checked':'')+'><i></i></span></label></div>';
  const single='<div id="panelSingle"><form id="linkForm" class="form">'
  +typeSeg+urlFields+rdpFields
  +'<div class="field"><label>标题</label><input id="fTitle" placeholder="留空则使用域名 / 主机名" maxlength="80" value="'+esc(l?l.title:(prefill.title||''))+'"></div>'
  +'<div class="field-row"><div class="field"><label>分组</label><select id="fGroup">'+groupOptions(gid)+'<option value="__new">＋ 新建分组…</option></select></div>'
  +'<div class="field" id="newGroupField" hidden><label>新分组名称</label><input id="fNewGroup" maxlength="12" placeholder="例如：学习"></div></div>'
  +'<div class="field"><label>标签（回车添加，最多 8 个）</label><div class="tagbox" id="tagBox"></div></div>'
  +'<div class="field"><label>备注</label><textarea id="fDesc" rows="2" maxlength="300" placeholder="一句话描述…">'+esc(l?l.desc:'')+'</textarea></div>'
  +'<label class="switch-row"><span>'+ic('pin',15)+' 置顶到首页</span><span class="switch"><input type="checkbox" id="fPinned"'+(l&&l.pinned?' checked':'')+'><i></i></span></label>'
  +'<p class="form-err" id="formErr" hidden></p></form></div>';
  const batch=l?'':'<div id="panelBatch" hidden><form id="batchForm" class="form">'
  +'<div class="field"><label>每行一条链接（支持网址与 rdp://）</label><textarea id="bText" rows="7" placeholder="https://example.com\n标题 | https://example.com | #标签1 #标签2\n标题 | rdp://user:password@192.168.1.20:3389"></textarea></div>'
  +'<p class="batch-hint" id="bHint">支持纯网址、「标题 | 网址 | #标签」，以及 rdp://账户:密码@主机:端口</p>'
  +'<div class="field"><label>导入到分组</label><select id="bGroup">'+groupOptions(gid)+'</select></div>'
  +'<div class="btn-row"><button type="button" class="btn sm" data-action="import">'+ic('upload',14)+' 从浏览器书签文件导入…</button></div>'
  +'<p class="form-err" id="bErr" hidden></p></form></div>';
  openModal({title:l?'编辑站点':'新增站点',icon:l?'edit':'plus',body:tabs+single+batch,
  footer:'<button class="btn" data-action="modal-close">取消</button><button class="btn primary" type="submit" form="linkForm" id="linkSubmit">'+(l?'保存修改':'添加站点')+'</button>',
  onMount:bindLinkForm});
  updateLinkPreview();
}
function switchLinkType(t){
  ui.linkType=t;
  $$('#modalRoot #typeSeg button').forEach(function(b){b.classList.toggle('on',b.dataset.type===t);});
  const u=$('#urlFields'),r=$('#rdpFields');
  if(u)u.hidden=t!=='url';
  if(r)r.hidden=t!=='rdp';
  updateLinkPreview();
  const f=t==='url'?$('#fUrl'):$('#rHost');
  if(f)f.focus();
}
function switchLinkTab(tab){
  ui.linkTab=tab;
  $$('#modalRoot .mini-tabs button').forEach(function(b){b.classList.toggle('on',b.dataset.tab===tab);});
  const s=$('#panelSingle'),b=$('#panelBatch'),ts=$('#typeSeg');
  if(s)s.hidden=tab!=='single';if(b)b.hidden=tab!=='batch';if(ts)ts.hidden=tab!=='single';
  const btn=$('#linkSubmit');
  if(btn){btn.textContent=tab==='batch'?'批量添加':'添加站点';btn.setAttribute('form',tab==='batch'?'batchForm':'linkForm');}
}
function renderFormTags(){
  const box=$('#tagBox');if(!box)return;
  box.innerHTML=ui.formTags.map(function(t){
    return '<span class="tchip">#'+esc(t)+'<button type="button" data-action="tag-del" data-tag="'+esc(t)+'" aria-label="移除标签">'+ic('x',11)+'</button></span>';
  }).join('')+'<input id="fTag" placeholder="'+(ui.formTags.length?'继续添加…':'输入后回车添加')+'" maxlength="12">';
  const inp=$('#fTag');
  inp.addEventListener('keydown',function(ev){
    if(ev.key==='Enter'||ev.key===','){
      ev.preventDefault();
      const v=inp.value.trim().replace(/^#/,'');
      if(v&&ui.formTags.indexOf(v)===-1&&ui.formTags.length<8){ui.formTags.push(v);renderFormTags();}
      else inp.value='';
    }else if(ev.key==='Backspace'&&!inp.value&&ui.formTags.length){ui.formTags.pop();renderFormTags();}
  });
}
function updateLinkPreview(){
  if(ui.linkType==='rdp'){
    const pv=$('#rdpPreview');if(!pv)return;
    const host=($('#rHost')&&$('#rHost').value.trim())||'192.168.1.20';
    const port=parseInt($('#rPort')&&$('#rPort').value,10)||3389;
    const user=($('#rUser')&&$('#rUser').value.trim())||'';
    const title=($('#fTitle')&&$('#fTitle').value.trim())||host;
    pv.innerHTML=favHTML({type:'rdp',rdp:{host:host}})+'<div class="tt"><b>'+esc(title)+'</b><span>'+esc((user?user+'@':'')+host+(port!==3389?':'+port:''))+'</span></div>';
    return;
  }
  const pv=$('#linkPreview');if(!pv)return;
  const url=normUrl($('#fUrl').value)||'https://example.com';
  const title=$('#fTitle').value.trim()||domainOf(url);
  pv.innerHTML=favHTML({type:'url',url:url,title:title})+'<div class="tt"><b>'+esc(title)+'</b><span>'+esc(domainOf(url))+'</span></div>';
}
const FORM_ERR_FIELD={'#formErr':['#fUrl','#rHost'],'#bErr':['#bText'],'#gErr':['#gName'],'#vErr':['#vName'],'#trErr':['#trName'],'#btErr':['#btTag']};
function formErr(id,msg){
  const el=$(id);if(!el)return;
  el.hidden=!msg;el.innerHTML=msg?ic('alert',13)+' '+esc(msg):'';
  if(msg)el.setAttribute('role','alert');else el.removeAttribute('role');
  const fields=FORM_ERR_FIELD[id]||[];
  fields.forEach(function(sel){
    const inp=$(sel);if(!inp)return;
    const field=inp.closest('.field');
    if(msg){inp.setAttribute('aria-invalid','true');if(field)field.classList.add('invalid');inp.setAttribute('aria-describedby',el.id||'');}
    else{inp.removeAttribute('aria-invalid');if(field)field.classList.remove('invalid');inp.removeAttribute('aria-describedby');}
  });
  if(msg){const first=$(fields[0]);if(first)try{first.focus();}catch(e){}}
}
function bindLinkForm(){
  renderFormTags();
  const box=$('#tagBox');
  if(box)box.addEventListener('click',function(ev){if(ev.target===box){const i=$('#fTag');if(i)i.focus();}});
  const form=$('#linkForm');
  if(form){
    form.addEventListener('submit',saveLink);
    ['fUrl','fTitle','rHost','rPort','rUser'].forEach(function(id){
      const el=$('#'+id);if(el)el.addEventListener('input',updateLinkPreview);
    });
    $('#fGroup').addEventListener('change',function(){
      $('#newGroupField').hidden=this.value!=='__new';
      if(this.value==='__new')$('#fNewGroup').focus();
    });
  }
  const bf=$('#batchForm');
  if(bf){
    bf.addEventListener('submit',saveBatch);
    $('#bText').addEventListener('input',function(){
      const p=parseBatchLines(this.value);
      $('#bHint').innerHTML=this.value.trim()?('识别到 <b>'+p.ok.length+'</b> 条有效链接'+(p.bad.length?'，<span style="color:var(--coral)">'+p.bad.length+' 行无法识别</span>':'')):'支持纯网址、「标题 | 网址 | #标签」，以及 rdp://账户:密码@主机:端口';
    });
  }
}
function parseRdpToken(tok){
  try{
    const x=new URL(tok);
    if(x.protocol!=='rdp:'||!x.hostname)return null;
    return {host:x.hostname,port:clamp(parseInt(x.port,10)||3389,1,65535),user:decodeURIComponent(x.username||''),password:decodeURIComponent(x.password||''),admin:false,cleanCred:true};
  }catch(e){return null;}
}
function parseBatchLines(text){
  const ok=[],bad=[];
  String(text||'').split(/\r?\n/).forEach(function(raw){
    const line=raw.trim();
    if(!line||line.charAt(0)==='#')return;
    const parts=line.split('|').map(function(p){return p.trim();});
    const tags=[];const re=/#([^\s#|]{1,12})/g;let m;
    while((m=re.exec(line))&&tags.length<8){if(tags.indexOf(m[1])===-1)tags.push(m[1]);}
    const rdpTok=line.match(/rdp:\/\/\S+/i);
    if(rdpTok){
      const r=parseRdpToken(rdpTok[0]);
      if(r){
        const title=parts[0]&&parts[0]!==rdpTok[0]?parts[0]:r.host;
        ok.push({type:'rdp',title:title,rdp:r,tags:tags});
      }else bad.push(line);
      return;
    }
    let url='',title='';
    if(parts.length>=2&&looksUrl(parts[1])){url=normUrl(parts[1]);title=parts[0];}
    else if(looksUrl(parts[0])){url=normUrl(parts[0]);title='';}
    if(!url){bad.push(line);return;}
    ok.push({type:'url',url:url,title:title||domainOf(url),tags:tags});
  });
  return {ok:ok,bad:bad};
}
function saveLink(ev){
  ev.preventDefault();
  const isRdp=ui.linkType==='rdp';
  let url,rdp=null,defTitle;
  if(isRdp){
    const host=$('#rHost').value.trim();
    if(!okHost(host)){formErr('#formErr','请输入合法的 IP 或主机名，例如 192.168.1.20');return;}
    const port=clamp(parseInt($('#rPort').value,10)||3389,1,65535);
    const user=$('#rUser').value.trim(),pass=$('#rPass').value;
    if(/[\r\n]/.test(user)||/[\r\n]/.test(pass)){formErr('#formErr','账户或密码含非法换行字符');return;}
    rdp={host:host,port:port,user:user,password:pass,admin:$('#rAdmin').checked,cleanCred:$('#rClean').checked};
    url=rdpUrl(rdp);defTitle=host;
  }else{
    url=normUrl($('#fUrl').value);
    if(!url){formErr('#formErr','请输入有效的 http(s) 网址，例如 https://example.com 或 192.168.1.10:5000');return;}
    defTitle=domainOf(url);
  }
  const title=$('#fTitle').value.trim()||defTitle;
  const desc=$('#fDesc').value.trim();
  const pinned=$('#fPinned').checked;
  let gid=$('#fGroup').value,newName='';
  if(gid==='__new'){
    newName=$('#fNewGroup').value.trim();
    if(!newName){formErr('#formErr','请填写新分组的名称');return;}
  }
  const dup=data.links.find(function(x){return normKey(x.url)===normKey(url)&&x.id!==ui.linkEdit;});
  if(dup){formErr('#formErr','该地址已存在：「'+dup.title+'」');return;}
  const editing=ui.linkEdit;
  closeModal();
  commit(function(d){
    if(gid==='__new'){gid=uid();d.groups.push({id:gid,name:newName,color:PALETTE[d.groups.length%PALETTE.length],collapsed:false});}
    if(editing){
      const x=d.links.find(function(l){return l.id===editing;});
      if(x){x.type=isRdp?'rdp':'url';x.rdp=rdp;x.url=url;x.title=title;x.desc=desc;x.pinned=pinned;x.groupId=gid;x.tags=ui.formTags.slice();x.updatedAt=Date.now();}
    }else{
      const item={id:uid(),type:isRdp?'rdp':'url',rdp:rdp,title:title,url:url,desc:desc,groupId:gid,tags:ui.formTags.slice(),pinned:pinned,createdAt:Date.now(),updatedAt:Date.now()};
      let idx=d.links.findIndex(function(l){return l.groupId===gid;});
      if(idx<0)idx=d.links.length;
      d.links.splice(idx,0,item);
    }
  },{undoable:true,label:editing?('已保存「'+title+'」'):('已添加「'+title+'」')});
}
function saveBatch(ev){
  ev.preventDefault();
  const parsed=parseBatchLines($('#bText').value);
  if(!parsed.ok.length){formErr('#bErr','没有可识别的链接，请检查格式');return;}
  const gid=$('#bGroup').value;
  const keys=existingKeys();const plan=[];let skip=0;
  parsed.ok.forEach(function(p){
    const k=normKey(p.type==='rdp'?rdpUrl(p.rdp):p.url);
    if(keys.has(k)){skip++;return;}
    keys.add(k);plan.push(p);
  });
  if(!plan.length){formErr('#bErr','这些链接都已存在（'+skip+' 条重复）');return;}
  closeModal();
  commit(function(d){plan.forEach(function(p){d.links.push(mkLink(p,gid));});},
  {undoable:true,label:'已批量添加 '+plan.length+' 个站点'+(skip?'（跳过 '+skip+' 条重复）':'')});
}
function openGroupModal(gid){
  ui.editGroupId=gid||null;
  const g=gid?getGroup(gid):null;
  const color=g?g.color:PALETTE[data.groups.length%PALETTE.length];
  openModal({title:g?'编辑分组':'新建分组',icon:'folder',
  body:'<form id="groupForm" class="form">'
  +'<div class="field"><label>分组名称 *</label><input id="gName" maxlength="12" value="'+esc(g?g.name:'')+'" placeholder="例如：学习、摸鱼、智能家居" autofocus></div>'
  +'<div class="field"><label>颜色</label><div class="swatches">'+PALETTE.map(function(c){
    return '<label class="swatch" style="--c:'+c+'"><input type="radio" name="gcolor" value="'+c+'"'+(c===color?' checked':'')+'><i></i></label>';
  }).join('')+'</div></div><p class="form-err" id="gErr" hidden></p></form>',
  footer:'<button class="btn" data-action="modal-close">取消</button><button class="btn primary" type="submit" form="groupForm">'+(g?'保存':'创建分组')+'</button>',
  onMount:function(){$('#groupForm').addEventListener('submit',saveGroup);}});
}
function saveGroup(ev){
  ev.preventDefault();
  const name=$('#gName').value.trim();
  if(!name){formErr('#gErr','请填写分组名称');return;}
  const colorEl=document.querySelector('input[name="gcolor"]:checked');
  const color=colorEl?colorEl.value:PALETTE[0];
  const editing=ui.editGroupId;
  closeModal();
  commit(function(d){
    if(editing){const g=d.groups.find(function(x){return x.id===editing;});if(g){g.name=name;g.color=color;}}
    else d.groups.push({id:uid(),name:name,color:color,collapsed:false});
  },{undoable:true,label:editing?'已更新分组「'+name+'」':'已创建分组「'+name+'」'});
}
function deleteGroup(gid){
  const g=getGroup(gid);if(!g)return;
  const n=data.links.filter(function(l){return l.groupId===gid;}).length;
  if(!n){
    openConfirm({title:'删除分组',danger:true,ok:'删除分组',
    msg:'确定删除空分组「<b>'+esc(g.name)+'</b>」吗？此操作可撤销。',
    fn:function(){
      if(ui.group===gid)ui.group='all';
      commit(function(d){d.groups=d.groups.filter(function(x){return x.id!==gid;});},{undoable:true,label:'已删除分组「'+g.name+'」'});
    }});
    return;
  }
  openModal({title:'删除分组「'+g.name+'」',icon:'trash',
  body:'<form id="dgForm" class="form"><p style="font-size:13px;color:var(--dim)">该分组包含 <b style="color:var(--cyan)">'+n+'</b> 个站点，如何处理？</p>'
  +'<div class="radio-list">'
  +'<label><input type="radio" name="dgMode" value="keep" checked><i class="dot" style="--c:var(--teal)"></i>保留站点，移至「未分组」</label>'
  +'<label><input type="radio" name="dgMode" value="purge"><i class="dot" style="--c:var(--coral)"></i>同时删除这 '+n+' 个站点</label>'
  +'</div></form>',
  footer:'<button class="btn" data-action="modal-close">取消</button><button class="btn danger" type="submit" form="dgForm">删除分组</button>',
  onMount:function(){$('#dgForm').addEventListener('submit',function(ev){
    ev.preventDefault();
    const mode=document.querySelector('input[name="dgMode"]:checked').value;
    closeModal();
    if(ui.group===gid)ui.group='all';
    commit(function(d){
      if(mode==='purge')d.links=d.links.filter(function(l){return l.groupId!==gid;});
      else d.links.forEach(function(l){if(l.groupId===gid)l.groupId='';});
      d.groups=d.groups.filter(function(x){return x.id!==gid;});
    },{undoable:true,label:mode==='purge'?('已删除分组「'+g.name+'」及 '+n+' 个站点'):('已删除分组「'+g.name+'」，站点移至未分组')});
  });}});
}
function openViewModal(){
  const g=getGroup(ui.group);
  const suggest=ui.query.trim()?('搜索 · '+ui.query.trim()):(g?g.name:(ui.group==='pinned'?'置顶':ui.group==='ungrouped'?'未分组':'全部'))+(ui.tags.size?' · #'+Array.from(ui.tags).join(' #'):'');
  openModal({title:'保存当前视图',icon:'bookmark',
  body:'<form id="viewForm" class="form"><p style="font-size:12.5px;color:var(--dim)">把当前的分组、标签、排序与布局保存为一键入口，随时在侧栏切换。</p>'
  +'<div class="field"><label>视图名称 *</label><input id="vName" maxlength="16" value="'+esc(suggest)+'" autofocus></div>'
  +'<p class="form-err" id="vErr" hidden></p></form>',
  footer:'<button class="btn" data-action="modal-close">取消</button><button class="btn primary" type="submit" form="viewForm">保存视图</button>',
  onMount:function(){$('#viewForm').addEventListener('submit',function(ev){
    ev.preventDefault();
    const name=$('#vName').value.trim();
    if(!name){formErr('#vErr','请填写视图名称');return;}
    const id=uid();closeModal();ui.activeView=id;
    commit(function(d){d.views.push({id:id,name:name,state:{group:ui.group,tags:Array.from(ui.tags),sort:ui.sort,layout:data.settings.layout}});},
    {undoable:true,label:'已保存视图「'+name+'」'});
  });}});
}
function applyView(id){
  const v=data.views.find(function(x){return x.id===id;});if(!v)return;
  ui.group=(v.state.group==='all'||v.state.group==='pinned'||v.state.group==='ungrouped'||getGroup(v.state.group))?v.state.group:'all';
  ui.tags=new Set(Array.isArray(v.state.tags)?v.state.tags:[]);
  ui.sort=v.state.sort||'manual';ui.query='';$('#searchInput').value='';ui.activeView=id;ui.sel.clear();
  closeSidebar();
  if(v.state.layout&&v.state.layout!==data.settings.layout)commit(function(d){d.settings.layout=v.state.layout;});
  else renderAll();
  toast('已应用视图「'+v.name+'」',{type:'info',duration:2200});
  window.scrollTo({top:0,behavior:'smooth'});
}
function openMoveModal(ids){
  ui.moveIds=ids;
  openModal({title:'移动到分组',icon:'folder',
  body:'<form id="moveForm"><div class="radio-list">'
  +'<label style="--c:var(--slate)"><input type="radio" name="mgroup" value="__ungrouped" checked><i class="dot"></i>未分组</label>'
  +data.groups.map(function(g){
    return '<label style="--c:'+esc(g.color)+'"><input type="radio" name="mgroup" value="'+esc(g.id)+'"><i class="dot"></i>'+esc(g.name)+'</label>';
  }).join('')+'</div></form>',
  footer:'<button class="btn" data-action="modal-close">取消</button><button class="btn primary" type="submit" form="moveForm">移动 '+ids.length+' 个站点</button>',
  onMount:function(){$('#moveForm').addEventListener('submit',function(ev){
    ev.preventDefault();
    const el=document.querySelector('input[name="mgroup"]:checked');
    if(!el)return;
    const gid=el.value==='__ungrouped'?'':el.value;closeModal();moveBulk(ui.moveIds,gid);
  });}});
}
function batchTagModal(){
  if(!ui.sel.size)return;
  openModal({title:'批量添加标签',icon:'tag',
  body:'<form id="btForm" class="form"><p style="font-size:12.5px;color:var(--dim)">为选中的 <b>'+ui.sel.size+'</b> 个站点添加同一个标签。</p><div class="field"><label>标签</label><input id="btTag" maxlength="12" placeholder="例如：常用" autofocus></div><p class="form-err" id="btErr" hidden></p></form>',
  footer:'<button class="btn" data-action="modal-close">取消</button><button class="btn primary" type="submit" form="btForm">添加标签</button>',
  onMount:function(){$('#btForm').addEventListener('submit',function(ev){
    ev.preventDefault();
    const tag=$('#btTag').value.trim().replace(/^#/,'');
    if(!tag){formErr('#btErr','请输入标签');return;}
    const ids=Array.from(ui.sel);
    closeModal();
    commit(function(d){
      d.links.forEach(function(l){if(ids.indexOf(l.id)>-1&&l.tags.indexOf(tag)===-1&&l.tags.length<8)l.tags.push(tag);});
    },{undoable:true,label:'已为 '+ids.length+' 个站点添加标签 #'+tag});
    ui.sel.clear();renderAll();
  });}});
}
function rdpFileContent(r){
  const target=r.port===3389?r.host:r.host+':'+r.port;
  return ['full address:s:'+target,'username:s:'+(r.user||''),'administrative session:i:'+(r.admin?1:0),
  'prompt for credentials:i:1','screen mode id:i:2','smart sizing:i:1','dynamic resolution:i:1',
  'redirectclipboard:i:1','audiocapturemode:i:0','authentication level:i:2'].join('\r\n');
}
async function launchRdp(l){
  const cfg=agentCfg();
  const r=l.rdp;
  toast('正在连接 '+r.host+'，调用本机远程桌面助手…',{type:'info',duration:2200});
  try{
    const ctl=new AbortController();
    const t=setTimeout(function(){ctl.abort();},2500);
    const res=await fetch(cfg.url.replace(/\/+$/,'')+'/launch',{
      method:'POST',headers:{'Content-Type':'application/json','X-Beacon-Token':cfg.token},
      body:JSON.stringify({host:r.host,port:r.port,user:r.user,password:r.password,admin:r.admin,cleanCred:r.cleanCred}),
      signal:ctl.signal
    });
    clearTimeout(t);
    if(res.status===403){
      toast('助手令牌不正确，请在 设置 → 远程桌面 中填写本机令牌',{type:'error',duration:7000,action:{label:'打开设置',fn:function(){openSettings('rdp');}}});
      return;
    }
    const j=await res.json();
    if(j.ok){
      toast('已唤起远程桌面 → '+r.host+(r.user?'（'+r.user+'）':''),{type:'success',duration:5000});
      if(r.password&&r.cleanCred)toast('本机凭据将在 90 秒后自动清除',{type:'info',duration:5000});
      return;
    }
    toast('助手返回错误：'+(j.error||'未知')+'，已改为下载 .rdp 文件',{type:'warn',duration:6000});
    rdpFallback(l,false);
  }catch(e){rdpFallback(l,false);}
}
function rdpFallback(l,manual){
  const name=l.title.replace(/[\\/:*?"<>|]/g,'_')+'.rdp';
  download(name,rdpFileContent(l.rdp),'application/x-rdp');
  const copyAction=l.rdp.password?{label:'复制密码',fn:function(){copyText(l.rdp.password).then(function(ok){toast(ok?'密码已复制到剪贴板':'复制失败，请手动复制',{type:ok?'info':'error',duration:3000});});}}:null;
  if(manual){toast('已下载 .rdp 文件'+(l.rdp.password?'，打开后输入密码即可登录':''),{type:'success',action:copyAction});return;}
  toast(l.rdp.password?'本机助手未连接：已下载 .rdp 文件，打开后粘贴密码即可登录':'本机助手未连接：已下载 .rdp 文件，打开后输入密码即可登录',
  {type:'warn',duration:9000,action:{label:'助手指南',fn:function(){openSettings('rdp');}}});
  if(copyAction)toast('需要密码？点此复制后粘贴到 .rdp 登录框',{type:'info',duration:9000,action:copyAction});
}
async function probeAgent(){
  const cfg=agentCfg();
  const box=$('#agentStatusBox');
  const set=function(cls,txt){
    if(box)box.innerHTML='<div class="r"><span>助手状态</span><b><span class="pill '+cls+'">'+txt+'</span></b></div><div class="r"><span>地址</span><b>'+esc(cfg.url)+'</b></div>';
  };
  set('busy','检测中…');
  try{
    const ctl=new AbortController();
    const t=setTimeout(function(){ctl.abort();},2500);
    const r=await fetch(cfg.url.replace(/\/+$/,'')+'/ping',{cache:'no-store',signal:ctl.signal});
    clearTimeout(t);
    const j=await r.json();
    if(!j.ok)throw new Error('ping');
    const ctl2=new AbortController();
    const t2=setTimeout(function(){ctl2.abort();},2500);
    const v=await fetch(cfg.url.replace(/\/+$/,'')+'/verify',{headers:{'X-Beacon-Token':cfg.token},signal:ctl2.signal});
    clearTimeout(t2);
    if(v.status===200){set('ok','已连接 · 令牌正确');toast('本机助手已就绪，点击 RDP 卡片即可一键登录',{type:'success'});}
    else{set('warn','已连接 · 令牌未填或不正确');toast('助手已运行，但令牌不正确，请复制 agent-token.txt 内容填入',{type:'warn',duration:6000});}
  }catch(e){set('err','未连接');toast('无法连接本机助手，请确认已运行 node agent.js',{type:'error',duration:6000});}
}
const CODE_SNIPPETS={
agent:[
  "// agent.js — 灯塔 Beacon 本机远程桌面助手（Windows，Node 18+，零依赖）",
  "// 用法：node agent.js → 监听 http://127.0.0.1:8790（仅本机可访问）",
  "// 首次运行生成令牌（控制台与 agent-token.txt），粘贴到 灯塔设置 → 远程桌面",
  "'use strict';",
  "const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');",
  "const crypto = require('crypto'), { spawn } = require('child_process');",
  "const PORT = +process.env.AGENT_PORT || 8790;",
  "const TOKEN_FILE = path.join(__dirname, 'agent-token.txt');",
  "let token = '';",
  "try { token = fs.readFileSync(TOKEN_FILE, 'utf8').trim(); } catch (e) {}",
  "if (!token) { token = crypto.randomBytes(16).toString('hex'); fs.writeFileSync(TOKEN_FILE, token); }",
  "const HEAD = {",
  "  'Access-Control-Allow-Origin': 'http://127.0.0.1:*',",
  "  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',",
  "  'Access-Control-Allow-Headers': 'Content-Type, X-Beacon-Token',",
  "  'Access-Control-Allow-Private-Network': 'true',",
  "  'Cache-Control': 'no-store', 'Content-Type': 'application/json'",
  "};",
  "function send(res, code, obj) { res.writeHead(code, HEAD); res.end(JSON.stringify(obj)); }",
  "function okHost(h) { return /^[a-zA-Z0-9._-]{1,253}$/.test(h) || /^\\[[0-9a-fA-F:]+\\]$/.test(h); }",
  "function clean(s) { return !/[\\r\\n\\0]/.test(String(s)); }",
  "function hostOk(req) {",
  "  const h = String(req.headers.host || '');",
  "  return /^127\\.0\\.0\\.1(:\\d+)?$/.test(h) || /^localhost(:\\d+)?$/i.test(h) || /^\\[::1\\](:\\d+)?$/.test(h);",
  "}",
  "http.createServer((req, res) => {",
  "  if (!hostOk(req)) { res.writeHead(403, HEAD); return res.end(JSON.stringify({ ok:false, error:'invalid host' })); }",
  "  if (req.method === 'OPTIONS') { res.writeHead(204, HEAD); return res.end(); }",
  "  const u = (req.url || '/').split('?')[0];",
  "  const authed = req.headers['x-beacon-token'] === token;",
  "  if (u === '/ping') return send(res, 200, { ok: true, app: 'beacon-agent', version: 1, platform: process.platform });",
  "  if (u === '/verify') return send(res, authed ? 200 : 403, { ok: authed });",
  "  if (u === '/launch' && req.method === 'POST') {",
  "    if (!authed) return send(res, 403, { ok: false, error: '令牌不正确' });",
  "    let body = '', over = false;",
  "    req.on('data', c => { body += c; if (body.length > 65536) { over = true; req.destroy(); } });",
  "    req.on('end', () => {",
  "      if (over || res.writableEnded) return;",
  "      try {",
  "        if (process.platform !== 'win32') return send(res, 400, { ok: false, error: '助手需运行在 Windows 上' });",
  "        const j = JSON.parse(body);",
  "        const host = String(j.host || '').trim();",
  "        const port = Math.min(65535, Math.max(1, parseInt(j.port, 10) || 3389));",
  "        const user = String(j.user || ''), pass = String(j.password || '');",
  "        if (!okHost(host)) return send(res, 400, { ok: false, error: '主机地址不合法' });",
  "        if (!clean(user) || !clean(pass)) return send(res, 400, { ok: false, error: '凭据含非法字符' });",
  "        const target = port === 3389 ? host : host + ':' + port;",
  "        const rdp = [",
  "          'full address:s:' + target,",
  "          'username:s:' + user,",
  "          'administrative session:i:' + (j.admin ? 1 : 0),",
  "          'prompt for credentials:i:' + (pass ? 0 : 1),",
  "          'screen mode id:i:2', 'smart sizing:i:1', 'dynamic resolution:i:1',",
  "          'redirectclipboard:i:1', 'audiocapturemode:i:0', 'authentication level:i:2'",
  "        ].join('\\r\\n');",
  "        const file = path.join(os.tmpdir(), 'beacon-' + Date.now() + '.rdp');",
  "        fs.writeFileSync(file, Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from(rdp, 'utf16le')]));",
  "        const launch = () => {",
  "          spawn('mstsc.exe', [file], { detached: true, stdio: 'ignore' }).unref();",
  "          setTimeout(() => { try { fs.unlinkSync(file); } catch (e) {} }, 60000);",
  "          if (pass && j.cleanCred !== false) setTimeout(() => { spawn('cmdkey.exe', ['/delete:TERMSRV/' + target], { stdio: 'ignore' }).unref(); }, 90000);",
  "          send(res, 200, { ok: true, target: target });",
  "        };",
  "        if (pass && user) {",
  "          const ck = spawn('cmdkey.exe', ['/generic:TERMSRV/' + target, '/user:' + user, '/pass:' + pass], { stdio: 'ignore' });",
  "          ck.on('error', () => send(res, 500, { ok: false, error: 'cmdkey 调用失败' }));",
  "          ck.on('exit', code => code === 0 ? launch() : send(res, 500, { ok: false, error: '凭据写入失败' }));",
  "        } else launch();",
  "      } catch (e) { send(res, 400, { ok: false, error: String(e && e.message || e) }); }",
  "    });",
  "    return;",
  "  }",
  "  send(res, 404, { ok: false });",
  "}).listen(PORT, '127.0.0.1', () => {",
  "  console.log('灯塔远程桌面助手已启动 → http://127.0.0.1:' + PORT);",
  "  console.log('令牌（粘贴到 灯塔设置 → 远程桌面）：');",
  "  console.log(token);",
  "});"
].join('\n'),
server:[
  "// server.js — 灯塔 Beacon 极简后端（Node 18+，零依赖）",
  "// 用法：node server.js  →  http://127.0.0.1:8080（仅本机）",
  "// 局域网访问：HOST=0.0.0.0 node server.js  →  http://本机IP:8080",
  "// 可选写鉴权：BEACON_WRITE_TOKEN=你的令牌 node server.js（写接口需带 X-Write-Token 头）",
  "'use strict';",
  "const http = require('http'), fs = require('fs'), path = require('path');",
  "const DIR = __dirname, FILE = path.join(DIR, 'data.json');",
  "const PORT = +process.env.PORT || 8080, HOST = process.env.HOST || '127.0.0.1';",
  "const WRITE_TOKEN = process.env.BEACON_WRITE_TOKEN || '';",
  "const ALLOW_ORIGIN = process.env.BEACON_ALLOW_ORIGIN || (HOST === '127.0.0.1' || HOST === 'localhost' ? 'null' : '*');",
  "const MIME = { '.html':'text/html; charset=utf-8', '.json':'application/json; charset=utf-8',",
  "  '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml',",
  "  '.png':'image/png', '.ico':'image/x-icon', '.woff2':'font/woff2' };",
  "function head(extra){ return Object.assign({",
  "  'Access-Control-Allow-Origin':ALLOW_ORIGIN, 'Access-Control-Allow-Methods':'GET,PUT,POST,OPTIONS',",
  "  'Access-Control-Allow-Headers':'Content-Type, X-Write-Token', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'",
  "}, extra||{}); }",
  "if (!fs.existsSync(FILE)) {",
  "  fs.writeFileSync(FILE, JSON.stringify({ version:2, rev:0, updatedAt:new Date().toISOString(),",
  "    settings:{}, groups:[], links:[], views:[] }, null, 2));",
  "  console.log('已生成空白 data.json');",
  "}",
  "http.createServer((req, res) => {",
  "  if (req.method === 'OPTIONS') { res.writeHead(204, head()); return res.end(); }",
  "  const urlPath = (req.url || '/').split('?')[0];",
  "  if (urlPath === '/api/data' && (req.method === 'PUT' || req.method === 'POST')) {",
  "    if (WRITE_TOKEN && req.headers['x-write-token'] !== WRITE_TOKEN) {",
  "      res.writeHead(403, head()); return res.end(JSON.stringify({ok:false, error:'forbidden'}));",
  "    }",
  "    let body = '', size = 0, aborted = false;",
  "    req.on('data', c => {",
  "      size += c.length;",
  "      if (size > 10485760) { aborted = true; res.writeHead(413, head()); res.end(JSON.stringify({ok:false})); req.destroy(); return; }",
  "      body += c;",
  "    });",
  "    req.on('end', () => {",
  "      if (aborted || res.writableEnded) return;",
  "      try {",
  "        const json = JSON.parse(body);",
  "        if (!json || !Array.isArray(json.links) || !Array.isArray(json.groups)) throw new Error('bad data');",
  "        const tmp = FILE + '.tmp';",
  "        fs.writeFileSync(tmp, JSON.stringify(json, null, 2));",
  "        fs.renameSync(tmp, FILE);",
  "        res.writeHead(200, head({ 'Content-Type':'application/json' }));",
  "        res.end(JSON.stringify({ ok:true, rev:+json.rev || 0 }));",
  "      } catch (e) { res.writeHead(400, head()); res.end(JSON.stringify({ok:false})); }",
  "    });",
  "    return;",
  "  }",
  "  let p;",
  "  try { p = path.normalize(path.join(DIR, decodeURIComponent(urlPath))); }",
  "  catch (e) { res.writeHead(400, head()); return res.end('Bad Request'); }",
  "  if (p !== DIR && !p.startsWith(DIR + path.sep)) { res.writeHead(403, head()); return res.end(); }",
  "  try { if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html'); } catch (e) {}",
  "  fs.readFile(p, (err, buf) => {",
  "    if (err) { res.writeHead(404, head()); return res.end('Not Found'); }",
  "    const ext = path.extname(p).toLowerCase();",
  "    const cache = (ext === '.woff2' || ext === '.css' || ext === '.js') ? head({'Cache-Control':'public, max-age=3600'}) : head();",
  "    res.writeHead(200, Object.assign({ 'Content-Type': MIME[ext] || 'application/octet-stream' }, cache));",
  "    res.end(buf);",
  "  });",
  "}).listen(PORT, HOST, () => {",
  "  console.log('灯塔已点亮 → http://' + HOST + ':' + PORT);",
  "  if (HOST === '127.0.0.1' || HOST === 'localhost')",
  "    console.log('如需局域网访问，请用 HOST=0.0.0.0 node server.js 启动');",
  "  if (WRITE_TOKEN) console.log('写接口已启用令牌鉴权（X-Write-Token）');",
  "});"
].join('\n'),
docker:'docker run -d --name beacon --restart unless-stopped \\\n  -p 8080:8080 -v "$PWD":/app -w /app \\\n  node:20-alpine node server.js'
};
function codeBlock(key){
  return '<div class="code-wrap"><pre>'+esc(CODE_SNIPPETS[key])+'</pre><button class="btn sm copy" data-action="copy-code" data-code="'+key+'">'+ic('copy',13)+' 复制</button></div>';
}
function switchRow(key,label,icon){
  return '<label class="switch-row"><span>'+ic(icon,15)+' '+label+'</span><span class="switch"><input type="checkbox" data-setting="'+key+'"'+(data.settings[key]?' checked':'')+'><i></i></span></label>';
}
function openSettings(tab){
  ui.settingsTab=tab||'general';
  const s=data.settings;
  const acfg=agentCfg();
  const themeSeg=[['dark','深色','moon'],['light','浅色','sun'],['auto','跟随系统','monitor']].map(function(t){
    return '<button data-action="set-theme" data-val="'+t[0]+'" class="'+(s.theme===t[0]?'on':'')+'">'+ic(t[2],14)+' '+t[1]+'</button>';}).join('');
  const densitySeg=[['cozy','舒适'],['compact','紧凑'],['comfy','宽松']].map(function(t){
    return '<button data-action="set-density" data-val="'+t[0]+'" class="'+(s.density===t[0]?'on':'')+'">'+t[1]+'</button>';}).join('');
  const engines=Object.keys(ENGINES).map(function(k){return '<option value="'+k+'"'+(s.engine===k?' selected':'')+'>'+ENGINES[k].name+'</option>';}).join('');
  const accentSeg=ACCENTS.map(function(a){
    return '<label class="swatch" style="--c:'+a[1]+'" title="'+esc(a[2])+'"><input type="radio" name="accent" value="'+a[0]+'"'+(s.accent===a[0]?' checked':'')+'><i></i></label>';
  }).join('');
  const keys=[['/ 或 Ctrl K','聚焦搜索 / 命令面板'],['Enter','打开第一个结果'],['方向键','在卡片间移动焦点'],['N','新增站点'],['S','显示 / 隐藏侧栏'],['Shift S','切换图标栏'],['B','批量管理'],['V','切换网格 / 列表'],['T','切换深浅主题'],['Ctrl Z','撤销上一步'],['Esc','关闭弹层 / 取消选择'],['右键卡片','快捷操作菜单'],['右键标签','重命名 / 删除标签'],['拖拽卡片','排序 / 跨分组移动']];
  const body=
  '<div class="stabs">'
  +'<button data-action="stab" data-tab="general">'+ic('sliders',14)+' 通用</button>'
  +'<button data-action="stab" data-tab="rdp">'+ic('monitor',14)+' 远程桌面</button>'
  +'<button data-action="stab" data-tab="sync">'+ic('cloud',14)+' 同步与数据</button>'
  +'<button data-action="stab" data-tab="deploy">'+ic('server',14)+' 部署指南</button>'
  +'<button data-action="stab" data-tab="keys">'+ic('keyboard',14)+' 快捷键</button></div>'
  +'<div class="stab" data-tab="general">'
  +'<div class="field"><label>怎么称呼你</label><input data-setting="name" maxlength="12" value="'+esc(s.name)+'" placeholder="船长"></div>'
  +'<div class="field"><label>主题</label><div class="seg-big">'+themeSeg+'</div></div>'
  +'<div class="field"><label>强调色</label><div class="swatches">'+accentSeg+'</div></div>'
  +'<div class="field"><label>卡片密度</label><div class="seg-big">'+densitySeg+'</div></div>'
  +switchRow('openNew','在新标签页打开站点','external')
  +switchRow('favicons','加载网站图标（失败时自动回退字母图标）','globe')
  +switchRow('effects','背景光效（灯塔光束 / 极光 / 卡片流光）','zap')
  +'<div class="field"><label>无结果时回车使用的搜索引擎</label><select data-setting="engine">'+engines+'</select></div></div>'
  +'<div class="stab" data-tab="rdp">'
  +'<div class="sync-status" id="agentStatusBox"><div class="r"><span>助手状态</span><b><span class="pill warn">未检测</span></b></div><div class="r"><span>地址</span><b>'+esc(acfg.url)+'</b></div></div>'
  +'<div class="field-row"><div class="field"><label>本机助手地址</label><input data-agent="url" value="'+esc(acfg.url)+'" spellcheck="false"></div>'
  +'<div class="field"><label>助手令牌（仅保存在本浏览器，不同步）</label><input data-agent="token" type="password" value="'+esc(acfg.token)+'" placeholder="运行 agent.js 后生成" spellcheck="false"></div></div>'
  +'<div class="btn-row"><button class="btn primary sm" data-action="agent-probe">'+ic('zap',14)+' 检测助手</button>'
  +'<button class="btn sm" data-action="dl-agent">'+ic('download',14)+' 下载 agent.js</button></div>'
  +'<div class="hr"></div>'
  +'<div class="step"><span class="n">1</span><div class="c"><b>在要发起远程的 Windows 电脑上运行助手</b><p>下载 agent.js 后执行 <b>node agent.js</b>（Node 18+，零依赖）。助手仅监听 127.0.0.1，局域网其他设备无法访问。</p></div></div>'
  +'<div class="step"><span class="n">2</span><div class="c"><b>填写令牌</b><p>首次运行会在控制台打印令牌，并写入同目录 agent-token.txt。复制后粘贴到上方「助手令牌」，点击「检测助手」确认。</p></div></div>'
  +'<div class="step"><span class="n">3</span><div class="c"><b>一键登录</b><p>点击 RDP 卡片 → 助手写入 Windows 凭据（cmdkey）→ 生成 .rdp 并调用 mstsc 自动登录。默认连接 90 秒后清除本机凭据，可在站点编辑中关闭。</p></div></div>'
  +codeBlock('agent')
  +'<p class="note">'+ic('shield',14)+'<span>安全说明：RDP 密码明文保存在 data.json，请控制服务器访问权限；助手令牌仅存于本浏览器 localStorage；未安装助手时自动降级为下载 .rdp 文件（账户预填、密码复制到剪贴板）。首次打开 .rdp 若出现 SmartScreen 提示，选择「仍要运行」。</span></p></div>'
  +'<div class="stab" data-tab="sync">'
  +'<div class="sync-status" id="syncStatusBox"></div>'
  +'<div class="field-row"><div class="field"><label>数据文件地址（读取）</label><input data-setting="serverUrl" value="'+esc(s.serverUrl)+'" spellcheck="false"></div>'
  +'<div class="field"><label>保存接口地址（写入）</label><input data-setting="saveUrl" value="'+esc(s.saveUrl)+'" spellcheck="false"></div></div>'
  +'<div class="field"><label>自动同步间隔（秒）</label><div class="range-row"><input type="range" min="2" max="60" step="1" data-setting="syncInterval" value="'+s.syncInterval+'"><output>'+s.syncInterval+'s</output></div></div>'
  +'<div class="btn-row"><button class="btn primary sm" data-action="sync-now">'+ic('refresh',14)+' 立即同步</button>'
  +'<button class="btn sm" data-action="probe">'+ic('zap',14)+' 检测连接</button>'
  +'<button class="btn sm" data-action="force-pull">'+ic('download',14)+' 从服务器重新加载</button>'
  +'<button class="btn sm" data-action="toast-history">'+ic('info',14)+' 最近提示</button></div>'
  +'<div class="hr"></div>'
  +'<div class="side-head" style="padding:6px 0">备份与迁移</div>'
  +'<div class="btn-row"><button class="btn sm" data-action="export">'+ic('download',14)+' 导出 data.json</button>'
  +'<button class="btn sm" data-action="export-bm">'+ic('bookmark',14)+' 导出书签 HTML</button>'
  +'<button class="btn sm" data-action="export-md">'+ic('copy',14)+' 导出 Markdown</button>'
  +'<button class="btn sm" data-action="import">'+ic('upload',14)+' 导入</button></div>'
  +'<p class="note">'+ic('info',14)+'<span>全部数据只存于服务器上的单一 data.json，浏览器本地仅作缓存与离线兜底。导入支持 Chrome / Edge / Firefox 导出的书签 HTML 与 rdp:// 批量链接。多设备同时编辑时若检测到冲突，会暂停自动合并并让你选择处理方式，不会静默覆盖数据。</span></p>'
  +'<div class="hr"></div>'
  +'<div class="danger-zone"><span class="lbl">'+ic('alert',14)+' 危险操作（可撤销）</span>'
  +'<div class="btn-row"><button class="btn danger sm" data-action="clear-data">'+ic('trash',14)+' 清空全部数据（含分组）</button></div></div></div>'
  +'<div class="stab" data-tab="deploy">'
  +'<p class="note">'+ic('info',14)+'<span>灯塔是纯静态前端 + 一个可选的极简后端。全部数据都在 data.json 里，局域网内电脑、手机、平板打开同一地址即可实时同步。</span></p>'
  +'<div class="step"><span class="n">1</span><div class="c"><b>准备文件</b><p>把 index.html、style.css、app.js、data.json、server.js 放在同一文件夹。data.json 可为空，首次运行会自动生成。</p>'
  +'<div class="btn-row"><button class="btn sm" data-action="export">'+ic('download',14)+' 导出 data.json（备份）</button>'
  +'<button class="btn sm" data-action="dl-server">'+ic('download',14)+' 下载 server.js</button></div></div></div>'
  +'<div class="step"><span class="n">2</span><div class="c"><b>在服务器 / NAS / 电脑上运行</b><p>需要 Node 18+，零依赖，直接运行：</p>'+codeBlock('server')+'</div></div>'
  +'<div class="step"><span class="n">3</span><div class="c"><b>或者用 Docker（群晖 / 威联通等 NAS 推荐）</b><p>在文件所在目录执行：</p>'+codeBlock('docker')+'</div></div>'
  +'<div class="step"><span class="n">4</span><div class="c"><b>所有设备访问同一地址</b><p>浏览器打开 http://你的IP:8080 。顶栏状态变为「已同步」即成功。需要一键远程桌面时，再到「远程桌面」页部署本机助手。</p></div></div></div>'
  +'<div class="stab" data-tab="keys"><div class="keys-grid">'
  +keys.map(function(k){return '<div class="k"><span>'+k[1]+'</span><kbd>'+k[0]+'</kbd></div>';}).join('')
  +'</div></div>';
  openModal({title:'设置',icon:'sliders',wide:true,body:body});
  switchSettingsTab(ui.settingsTab);
}
function switchSettingsTab(tab){
  ui.settingsTab=tab;
  $$('#modalRoot .stabs button').forEach(function(b){b.classList.toggle('on',b.dataset.tab===tab);});
  $$('#modalRoot .stab').forEach(function(el){el.classList.toggle('on',el.dataset.tab===tab);});
  if(tab==='sync')renderSyncBits();
}
function openLink(id,forceNew){
  const l=linkById(id);if(!l)return;
  if(l.type==='rdp'){launchRdp(l);return;}
  if(forceNew||data.settings.openNew)window.open(l.url,'_blank','noopener');
  else window.location.href=l.url;
}
function copyLink(id){
  const l=linkById(id);if(!l)return;
  copyText(l.url).then(function(ok){toast(ok?'链接已复制':'复制失败，请手动复制',{type:ok?'info':'error',duration:2200});});
}
function togglePin(id){
  const l=linkById(id);if(!l)return;
  const to=!l.pinned;
  commit(function(d){const x=d.links.find(function(y){return y.id===id;});if(x)x.pinned=to;},
  {label:to?('已置顶「'+l.title+'」'):('已取消置顶「'+l.title+'」')});
}
function pinLink(id,val){
  const l=linkById(id);if(!l||l.pinned===val)return;
  commit(function(d){const x=d.links.find(function(y){return y.id===id;});if(x)x.pinned=val;},
  {undoable:true,label:val?('已置顶「'+l.title+'」'):('已取消置顶「'+l.title+'」')});
}
function deleteLinks(ids){
  if(!ids.length)return;
  const names=ids.map(function(id){const l=linkById(id);return l?l.title:'';}).filter(Boolean);
  commit(function(d){d.links=d.links.filter(function(l){return ids.indexOf(l.id)===-1;});},
  {undoable:true,label:ids.length===1?('已删除「'+names[0]+'」'):('已删除 '+ids.length+' 个站点')});
  ui.sel.clear();renderSelBar();
}
function nudge(id,dir){
  const l=linkById(id);if(!l)return;
  const idxs=[];
  data.links.forEach(function(x,i){if(x.groupId===l.groupId&&x.pinned===l.pinned)idxs.push(i);});
  const cur=data.links.findIndex(function(x){return x.id===id;});
  const pos=idxs.indexOf(cur);
  const other=idxs[pos+dir];
  if(other==null){toast(dir<0?'已经在最前面了':'已经在最后面了',{type:'info',duration:1800});return;}
  commit(function(d){const t=d.links[cur];d.links[cur]=d.links[other];d.links[other]=t;},{undoable:true,label:'已调整顺序'});
}
function moveLink(id,targetId,after,groupId){
  const item=linkById(id);
  if(!item||targetId===id)return;
  commit(function(d){
    const arr=d.links;
    const from=arr.findIndex(function(l){return l.id===id;});
    if(from<0)return;
    const moved=arr.splice(from,1)[0];
    if(groupId!=null)moved.groupId=groupId;
    let to;
    if(targetId){
      const tl=arr.find(function(l){return l.id===targetId;});
      if(tl&&tl.pinned)moved.pinned=true;
      to=arr.findIndex(function(l){return l.id===targetId;});
      if(to<0)to=arr.length;else if(after)to++;
    }else{
      let last=-1;
      arr.forEach(function(l,i){if(l.groupId===moved.groupId)last=i;});
      to=last>-1?last+1:arr.length;
    }
    arr.splice(to,0,moved);
  },{undoable:true,label:'已移动「'+item.title+'」'});
}
function moveLinkToGroup(id,gid){
  const l=linkById(id);if(!l)return;
  if(gid!==''&&!getGroup(gid))return;
  if(l.groupId===gid)return;
  const name=gid?getGroup(gid).name:'未分组';
  commit(function(d){
    const arr=d.links;
    const from=arr.findIndex(function(x){return x.id===id;});
    const moved=arr.splice(from,1)[0];
    moved.groupId=gid;
    let last=-1;arr.forEach(function(x,i){if(x.groupId===gid)last=i;});
    arr.splice(last>-1?last+1:arr.length,0,moved);
  },{undoable:true,label:'已将「'+l.title+'」移动到「'+name+'」'});
}
function moveBulk(ids,gid){
  if(!ids.length)return;
  if(gid!==''&&!getGroup(gid))return;
  const name=gid?getGroup(gid).name:'未分组';
  commit(function(d){d.links.forEach(function(l){if(ids.indexOf(l.id)>-1)l.groupId=gid;});},
  {undoable:true,label:'已移动 '+ids.length+' 个站点到「'+name+'」'});
  ui.sel.clear();renderSelBar();
}
function reorderGroups(dragId,targetId){
  if(dragId===targetId)return;
  commit(function(d){
    const from=d.groups.findIndex(function(g){return g.id===dragId;});
    if(from<0)return;
    const moved=d.groups.splice(from,1)[0];
    let to=d.groups.findIndex(function(g){return g.id===targetId;});
    if(to<0)to=d.groups.length;
    d.groups.splice(to,0,moved);
  },{undoable:true,label:'已调整分组顺序'});
}
function toggleSel(id){
  if(ui.sel.has(id))ui.sel.delete(id);else ui.sel.add(id);
  const card=document.querySelector('.card[data-id="'+cssEsc(id)+'"]');
  if(card){
    const on=ui.sel.has(id);
    card.classList.toggle('selected',on);
    const cb=card.querySelector('input[data-check]');
    if(cb)cb.checked=on;
  }
  renderSelBar();
}
function webSearch(q,key){
  if(!q)return;
  const e=ENGINES[key||data.settings.engine]||ENGINES.google;
  window.open(e.url+encodeURIComponent(q),'_blank','noopener');
}
function randomLink(){
  if(!data.links.length){toast('还没有站点可以漫游',{type:'info'});return;}
  const l=data.links[Math.floor(Math.random()*data.links.length)];
  toast('手气不错 →「'+l.title+'」',{type:'info',duration:2200});
  openLink(l.id,true);
}
function existingKeys(){const s=new Set();data.links.forEach(function(l){s.add(normKey(l.url));});return s;}
function mkLink(p,gid){
  if(p.type==='rdp'){
    const r=normRdp(p.rdp,'');
    return {id:uid(),type:'rdp',rdp:r,title:p.title||r.host,url:rdpUrl(r),desc:p.desc||'',groupId:gid,
    tags:(p.tags||[]).slice(0,8),pinned:false,createdAt:Date.now(),updatedAt:Date.now()};
  }
  return {id:uid(),type:'url',rdp:null,title:p.title||domainOf(p.url),url:p.url,desc:p.desc||'',groupId:gid,
  tags:(p.tags||[]).slice(0,8),pinned:false,createdAt:Date.now(),updatedAt:Date.now()};
}
function exportJSON(){
  download('data.json',JSON.stringify(data,null,2),'application/json');
  toast('已导出 data.json（'+data.links.length+' 个站点）',{type:'success'});
}
function exportMarkdown(){
  let out='# 灯塔 Beacon 书签\n\n> 导出时间：'+fmtDate(Date.now())+' · 共 '+data.links.length+' 个站点\n\n';
  function line(l){
    if(l.type==='rdp')return '- **'+l.title+'** — RDP `'+linkAddr(l)+'`'+(l.desc?' — '+l.desc:'')+'\n';
    let s='- ['+l.title+']('+l.url+')';
    if(l.desc)s+=' — '+l.desc;
    if(l.tags.length)s+=' `#'+l.tags.join('` `#')+'`';
    return s+'\n';
  }
  data.groups.forEach(function(g){
    const ls=data.links.filter(function(l){return l.groupId===g.id;});
    if(!ls.length)return;
    out+='## '+g.name+'\n\n';
    ls.forEach(function(l){out+=line(l);});
    out+='\n';
  });
  const ung=data.links.filter(function(l){return !l.groupId;});
  if(ung.length){out+='## 未分组\n\n';ung.forEach(function(l){out+=line(l);});out+='\n';}
  download('beacon-bookmarks.md',out,'text/markdown');
  toast('已导出 Markdown',{type:'success'});
}
function exportBookmarks(){
  let out='<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<meta http-equiv="Content-Type" content="text/html; charset=UTF-8">\n<title>Bookmarks</title>\n<h1>Bookmarks</h1>\n<dl><p>\n';
  data.groups.forEach(function(g){
    const ls=data.links.filter(function(l){return l.groupId===g.id;});
    if(!ls.length)return;
    out+='    <dt><h3>'+esc(g.name)+'</h3>\n    <dl><p>\n';
    ls.forEach(function(l){out+='        <dt><a href="'+esc(l.url)+'"'+(l.desc?' title="'+esc(l.desc)+'"':'')+'>'+esc(l.title)+'</a>\n';});
    out+='    </dl><p>\n';
  });
  data.links.filter(function(l){return !l.groupId;}).forEach(function(l){
    out+='    <dt><a href="'+esc(l.url)+'">'+esc(l.title)+'</a>\n';
  });
  out+='</dl><p>';
  download('beacon-bookmarks.html',out,'text/html');
  toast('已导出浏览器书签 HTML',{type:'success'});
}
function copyJSON(){
  copyText(JSON.stringify(data,null,2)).then(function(ok){toast(ok?'JSON 已复制到剪贴板':'复制失败',{type:ok?'info':'error'});});
}
function dlServer(){
  download('server.js',CODE_SNIPPETS.server,'text/javascript');
  toast('已下载 server.js，与 index.html、data.json 放在同一目录运行',{type:'success',duration:5000});
}
function dlAgent(){
  download('agent.js',CODE_SNIPPETS.agent,'text/javascript');
  toast('已下载 agent.js，在 Windows 电脑上运行 node agent.js，然后把令牌填入上方',{type:'success',duration:6000});
}
function importFile(file){
  closeModal();
  const reader=new FileReader();
  reader.onload=function(){
    const text=String(reader.result||'');
    const isJson=/\.json$/i.test(file.name)||/^\s*[[{]/.test(text);
    if(isJson)importJSON(text);else importBookmarks(text);
  };
  reader.onerror=function(){toast('文件读取失败',{type:'error'});};
  reader.readAsText(file);
}
function applyImport(plan,newGroups,skip){
  if(!plan.length){toast('没有新站点可导入'+(skip?'（'+skip+' 条重复已跳过）':''),{type:'info'});return;}
  const sample=plan.slice(0,10).map(function(p){return '<li style="padding:2px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">· '+esc(p.title||p.url||'（未命名）')+'</li>';}).join('');
  openModal({title:'确认导入',icon:'upload',
  body:'<p style="font-size:13px;color:var(--dim);line-height:1.7">识别到 <b style="color:var(--cyan)">'+plan.length+'</b> 条新站点'
  +(newGroups.length?'、<b style="color:var(--cyan)">'+newGroups.length+'</b> 个新分组':'')
  +(skip?'，将跳过 <b style="color:var(--amber)">'+skip+'</b> 条重复':'')+'。确认后写入数据（可撤销）。</p>'
  +(sample?'<div style="margin-top:10px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--solid2);font-size:12px;color:var(--dim)"><b style="color:var(--faint)">前 '+Math.min(10,plan.length)+' 条：</b><ul style="list-style:none;margin:6px 0 0;padding:0">'+sample+'</ul></div>':''),
  footer:'<button class="btn" data-action="modal-close">取消</button><button class="btn primary" data-action="import-confirm">确认导入 '+plan.length+' 条</button>',
  onMount:function(){
    const ok=$('#modalRoot [data-action="import-confirm"]');
    if(ok)ok.addEventListener('click',function(){
      closeModal();
      commit(function(d){
        newGroups.forEach(function(g){d.groups.push(g);});
        plan.forEach(function(p){d.links.push(mkLink(p,p.gid));});
      },{undoable:true,label:'导入完成：新增 '+plan.length+' 个站点'+(skip?'，跳过 '+skip+' 条重复':'')});
      if(skip)toast('导入完成：新增 '+plan.length+' 条，跳过 '+skip+' 条重复',{type:'info',duration:6000,action:{label:'查看最近提示',fn:showToastHistory}});
    });
  }});
}
function showToastHistory(){
  const rows=toastHistory.slice(-8).reverse().map(function(t){
    const d=new Date(t.time);
    return '<div style="display:flex;gap:8px;padding:6px 0;border-bottom:1px dashed var(--line);font-size:12px"><span style="color:var(--faint);flex:none">'+pad2(d.getHours())+':'+pad2(d.getMinutes())+'</span><span style="color:var(--dim)">'+esc(t.msg)+'</span></div>';
  }).join('');
  openModal({title:'最近提示',icon:'info',body:rows||'<p style="color:var(--faint);font-size:13px">暂无记录</p>',
  footer:'<button class="btn" data-action="modal-close">关闭</button>'});
}
function importJSON(text){
  let obj;
  try{obj=JSON.parse(text);}catch(e){toast('JSON 解析失败，请检查文件内容',{type:'error'});return;}
  const items=Array.isArray(obj)?obj:(obj&&Array.isArray(obj.links)?obj.links:null);
  if(!items){toast('无法识别的 JSON：需要 {links:[…]} 或链接数组',{type:'error'});return;}
  const rGroups=(obj&&!Array.isArray(obj)&&Array.isArray(obj.groups))?obj.groups:[];
  const keys=existingKeys();
  const newGroups=[];const gmap={};const localIds={};
  data.groups.forEach(function(g){localIds[g.id]=1;});
  rGroups.forEach(function(g){
    if(!g||!g.id||!g.name)return;
    if(localIds[g.id]){gmap[g.id]=g.id;return;}
    const ng={id:String(g.id),name:String(g.name).slice(0,12),color:validColor(g.color,PALETTE[(data.groups.length+newGroups.length)%PALETTE.length]),collapsed:false};
    newGroups.push(ng);localIds[ng.id]=1;gmap[g.id]=ng.id;
  });
  const plan=[];let skip=0;
  items.forEach(function(p){
    if(!p)return;
    const gid=gmap[p.groupId]||(localIds[p.groupId]?p.groupId:'');
    if(p.type==='rdp'){
      const r=normRdp(p.rdp,p.url||'');
      if(!r.host)return;
      const k=normKey(rdpUrl(r));if(keys.has(k)){skip++;return;}keys.add(k);
      plan.push({type:'rdp',title:String(p.title||r.host),rdp:r,tags:Array.isArray(p.tags)?p.tags.map(String).slice(0,8):[],desc:String(p.desc||''),gid:gid});
      return;
    }
    const url=normUrl(p.url||p.href||'');if(!url)return;
    const k=normKey(url);if(keys.has(k)){skip++;return;}keys.add(k);
    plan.push({type:'url',title:String(p.title||domainOf(url)),url:url,tags:Array.isArray(p.tags)?p.tags.map(String).slice(0,8):[],desc:String(p.desc||''),gid:gid});
  });
  applyImport(plan,newGroups,skip);
}
function importBookmarks(text){
  const doc=new DOMParser().parseFromString(text,'text/html');
  const root=doc.querySelector('dl');
  if(!root){toast('未在文件中找到书签（需要浏览器导出的 HTML）',{type:'error'});return;}
  const out=[];
  (function walk(dl,folder){
    Array.prototype.forEach.call(dl.children,function(el){
      if(el.tagName!=='DT')return;
      const h3=el.querySelector(':scope > h3');
      const sub=el.querySelector(':scope > dl');
      const a=el.querySelector(':scope > a');
      if(h3&&sub){walk(sub,h3.textContent.trim());return;}
      if(sub){walk(sub,folder);return;}
      if(a){
        const href=a.getAttribute('href')||'';
        if(/^https?:/i.test(href))out.push({title:a.textContent.trim()||domainOf(href),url:href,folder:folder});
      }
    });
  })(root,'');
  const skipFolders=['书签栏','bookmarks bar','其他书签','other bookmarks','移动设备书签','mobile bookmarks','书签菜单'];
  const keys=existingKeys();const newGroups=[];const byName={};
  data.groups.forEach(function(g){byName[g.name.toLowerCase()]=g.id;});
  const plan=[];let skip=0;
  out.forEach(function(b){
    const url=normUrl(b.url);if(!url)return;
    const k=normKey(url);if(keys.has(k)){skip++;return;}keys.add(k);
    let gid='';
    const f=(b.folder||'').trim();
    if(f&&skipFolders.indexOf(f.toLowerCase())===-1){
      if(byName[f.toLowerCase()])gid=byName[f.toLowerCase()];
      else{
        gid=uid();
        newGroups.push({id:gid,name:f.slice(0,12),color:PALETTE[(data.groups.length+newGroups.length)%PALETTE.length],collapsed:false});
        byName[f.toLowerCase()]=gid;
      }
    }
    plan.push({type:'url',title:b.title,url:url,tags:[],desc:'',gid:gid});
  });
  applyImport(plan,newGroups,skip);
}
function clearData(){
  openConfirm({title:'清空全部数据',ok:'全部清空',danger:true,
  msg:'将删除全部 <b>'+data.links.length+'</b> 个站点、<b>'+data.groups.length+'</b> 个分组与所有视图，data.json 会被清空。此操作可撤销，也可以先导出备份。',
  fn:function(){
    ui.group='all';ui.tags.clear();ui.query='';$('#searchInput').value='';ui.sel.clear();
    commit(function(d){d.links=[];d.views=[];d.groups=[];},{undoable:true,label:'已清空全部数据'});
  }});
}
const COMMANDS=[
  {id:'add',label:'新增站点',icon:'plus',keys:'N',run:function(){openLinkModal();}},
  {id:'add-rdp',label:'新增远程桌面',icon:'monitor',run:function(){openLinkModal(null,{type:'rdp'});}},
  {id:'rdp-guide',label:'远程桌面助手指南',icon:'shield',run:function(){openSettings('rdp');}},
  {id:'group',label:'新建分组',icon:'folder',run:function(){openGroupModal();}},
  {id:'sidebar',label:'侧栏：显示 / 隐藏',icon:'sideExpanded',keys:'S',run:toggleSidebar},
  {id:'sidebar-expand',label:'侧栏：完整展开',icon:'sideExpanded',run:function(){setSidebarMode('expanded');}},
  {id:'sidebar-rail',label:'侧栏：图标栏',icon:'sideRail',keys:'Shift S',run:function(){setSidebarMode('rail');}},
  {id:'sidebar-hide',label:'侧栏：隐藏（左上角手柄可唤出）',icon:'sideOff',run:function(){setSidebarMode('hidden');}},
  {id:'theme',label:'切换深浅主题',icon:'moon',keys:'T',run:toggleTheme},
  {id:'layout',label:'切换网格 / 列表',icon:'grid',keys:'V',run:function(){commit(function(d){d.settings.layout=d.settings.layout==='grid'?'list':'grid';});}},
  {id:'bulk',label:'批量管理模式',icon:'checkSquare',keys:'B',run:function(){ui.bulk=!ui.bulk;if(!ui.bulk)ui.sel.clear();renderAll();}},
  {id:'import',label:'导入书签 / JSON',icon:'upload',run:function(){$('#fileInput').click();}},
  {id:'export',label:'导出 data.json',icon:'download',run:exportJSON},
  {id:'export-md',label:'导出为 Markdown',icon:'copy',run:exportMarkdown},
  {id:'export-bm',label:'导出为浏览器书签 HTML',icon:'bookmark',run:exportBookmarks},
  {id:'settings',label:'打开设置',icon:'sliders',run:function(){openSettings('general');}},
  {id:'deploy',label:'部署指南',icon:'server',run:function(){openSettings('deploy');}},
  {id:'keys',label:'快捷键说明',icon:'keyboard',keys:'?',run:function(){openSettings('keys');}},
  {id:'random',label:'手气不错：随机打开',icon:'dice',run:randomLink},
  {id:'undo',label:'撤销上一步',icon:'refresh',keys:'Ctrl Z',run:undo}
];
function openCmdk(){
  if(ui.modal||cmdk.open)return;
  cmdk.open=true;cmdk.q='';cmdk.idx=0;
  ui.lastFocus=document.activeElement;
  document.body.classList.add('modal-open');
  $('#cmdkRoot').hidden=false;
  const inp=$('#cmdkInput');
  inp.value='';
  renderCmdk();
  setTimeout(function(){inp.focus();},30);
}
function closeCmdk(){
  if(!cmdk.open)return;
  cmdk.open=false;
  $('#cmdkRoot').hidden=true;
  if(!ui.modal)document.body.classList.remove('modal-open');
  if(ui.lastFocus&&ui.lastFocus.isConnected){try{ui.lastFocus.focus();}catch(e){}}
}
function renderCmdk(){
  const q=cmdk.q.trim();
  const qs=termsFrom(q);
  const items=[];
  const cmds=COMMANDS.filter(function(c){
    if(!qs.length)return true;
    const s=(c.label+' '+c.id).toLowerCase();
    return qs.every(function(t){return s.indexOf(t)>-1;});
  });
  cmds.slice(0,6).forEach(function(c){items.push({kind:'cmd',cmd:c});});
  if(qs.length){
    const scored=[];
    data.links.forEach(function(l){const s=scoreOf(l,qs);if(s>0)scored.push([s,l]);});
    scored.sort(function(a,b){return b[0]-a[0];}).slice(0,8).forEach(function(x){items.push({kind:'link',link:x[1]});});
    const rt=parseRdpToken(q);
    if(rt&&!data.links.some(function(l){return normKey(l.url)===normKey(rdpUrl(rt));}))items.push({kind:'newrdp',rdp:rt});
    const nu=normUrl(q);
    if(nu&&!data.links.some(function(l){return normKey(l.url)===normKey(nu);}))items.push({kind:'new',url:nu});
  }
  cmdk.items=items;
  cmdk.idx=clamp(cmdk.idx,0,Math.max(0,items.length-1));
  const list=$('#cmdkList');
  if(!items.length){list.innerHTML='<div class="cmdk-empty">没有匹配的结果</div>';return;}
  list.innerHTML=items.map(function(it,i){
    const on=i===cmdk.idx?' on':'';
    if(it.kind==='cmd'){
      return '<button class="cmdk-item'+on+'" data-ci="'+i+'">'+ic(it.cmd.icon||'chevR',16)+'<span class="ci-t">'+esc(it.cmd.label)+'</span>'+(it.cmd.keys?'<kbd>'+esc(it.cmd.keys)+'</kbd>':'')+'</button>';
    }
    if(it.kind==='link'){
      const l=it.link;
      return '<button class="cmdk-item'+on+'" data-ci="'+i+'">'+favHTML(l)+'<span class="ci-t">'+hl(l.title,q)+'<small>'+esc(linkAddr(l))+'</small></span></button>';
    }
    if(it.kind==='newrdp'){
      return '<button class="cmdk-item'+on+'" data-ci="'+i+'">'+ic('monitor',16)+'<span class="ci-t">添加远程桌面「'+esc(it.rdp.host)+'」<small>作为新站点</small></span></button>';
    }
    return '<button class="cmdk-item'+on+'" data-ci="'+i+'">'+ic('plus',16)+'<span class="ci-t">添加「'+esc(it.url)+'」<small>作为新站点</small></span></button>';
  }).join('');
  Array.prototype.forEach.call(list.querySelectorAll('.cmdk-item'),function(b,i){
    b.id='cmdk-opt-'+i;
    b.setAttribute('role','option');
    b.setAttribute('aria-selected',i===cmdk.idx?'true':'false');
  });
  const inp=$('#cmdkInput');
  if(inp)inp.setAttribute('aria-activedescendant','cmdk-opt-'+cmdk.idx);
}
function runCmdkItem(i){
  const it=cmdk.items[i];
  if(!it)return;
  closeCmdk();
  if(it.kind==='cmd')it.cmd.run();
  else if(it.kind==='link')openLink(it.link.id);
  else if(it.kind==='new')openLinkModal(null,{url:it.url});
  else if(it.kind==='newrdp')openLinkModal(null,{type:'rdp'});
}
function moveCardFocus(dir){
  const cards=$$('#content .card');
  if(!cards.length)return;
  let idx=cards.indexOf(document.activeElement);
  if(idx<0)idx=0;
  let next=idx;
  if(dir==='left')next=Math.max(0,idx-1);
  else if(dir==='right')next=Math.min(cards.length-1,idx+1);
  else if(dir==='up'||dir==='down'){
    const grid=$('#content .grid');
    let cols=1;
    if(grid&&!grid.classList.contains('list')){
      try{cols=getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length;}catch(e){cols=1;}
    }
    const delta=dir==='down'?cols:-cols;
    next=clamp(idx+delta,0,cards.length-1);
  }
  cards[next].focus();
  try{cards[next].scrollIntoView({block:'nearest',behavior:'smooth'});}catch(e){}
}
function isMobile(){return window.matchMedia('(max-width:1000px)').matches;}
/* ——— 侧栏唯一状态源：html[data-side] ∈ expanded | rail | hidden | peek | drawer ———
   1) expanded / rail / hidden 是固定态，写偏好；peek / drawer 是瞬时态，不写偏好
   2) 只有 peek / drawer 带遮罩，expanded / rail 永不出现遮罩（历史“展开却压暗正文”的根因）
   3) 窄屏用 drawer，切回宽屏按冻结的偏好还原，不会“凭空消失” */
const SIDE_STATES=['expanded','rail','hidden','peek','drawer'];
let _isMobile=null;
function sideState(){
  const s=document.documentElement.getAttribute('data-side');
  return SIDE_STATES.indexOf(s)>=0?s:'expanded';
}
function isFixedState(s){return s==='expanded'||s==='rail'||s==='hidden';}
function storedSide(){
  let m='';
  try{m=localStorage.getItem(SIDE_MODE_KEY)||'';}catch(e){}
  if(SIDE_MODES.indexOf(m)<0){
    try{m=localStorage.getItem(SIDE_KEY)==='1'?'hidden':'expanded';}catch(e2){m='expanded';}
  }
  return m;
}
function setSide(state,opt){
  opt=opt||{};
  if(SIDE_STATES.indexOf(state)<0)state='expanded';
  document.documentElement.setAttribute('data-side',state);
  if(isFixedState(state)){
    if(opt.prefer!==false&&(state==='expanded'||state==='rail'))_lastVisible=state;
    if(opt.persist!==false){
      try{
        localStorage.setItem(SIDE_MODE_KEY,state);
        localStorage.setItem(SIDE_KEY,state==='hidden'?'1':'0');
        localStorage.setItem(SIDE_LAST_KEY,_lastVisible);
      }catch(e){}
    }
  }
  hideSideTip();
  updateSideUi();
  return state;
}
/* 旧 API 适配层：命令面板 / 快捷键 / 各渲染函数仍按原样调用 */
function getSidebarMode(){
  const s=sideState();
  return s==='rail'?'rail':(s==='expanded'?'expanded':'hidden');
}
function setSidebarMode(mode,opt){return setSide(mode,opt);}
function peekState(){return sideState()==='peek'?'preview':'idle';}
function toggleRail(){
  const next=getSidebarMode()==='rail'?'expanded':'rail';
  setSide(next);
  toast('侧栏：'+SIDE_LABELS[next]);
}
function openSidebar(){
  if(!isMobile())return;
  setSide('drawer',{persist:false,prefer:false});
  const first=$('#sidebar .side-item');
  if(first)setTimeout(function(){try{first.focus();}catch(e){}},80);
}
function closeSidebar(restoreFocus){
  if(sideState()!=='drawer'){updateSideUi();return;}
  setSide('hidden',{persist:false,prefer:false});
  if(restoreFocus!==false){const b=$('#sideBtn');if(b){try{b.focus({preventScroll:true});}catch(e){}}}
}
/* S：固定态 ↔ 隐藏；移动端开合抽屉；peek 时先撤掉浮出 */
function toggleSidebar(){
  if(isMobile()){
    if(sideState()==='drawer')closeSidebar();else openSidebar();
    return;
  }
  if(sideState()==='peek'){closePeek(false);return;}
  if(sideState()!=='hidden'){
    setSide('hidden');
    toast('侧栏已隐藏 · 点击左边缘手柄可唤出');
    return;
  }
  const back=(_lastVisible==='rail')?'rail':'expanded';
  setSide(back);
  toast('侧栏：'+SIDE_LABELS[back]);
}
function updateSideUi(){
  const st=sideState(),mobile=isMobile();
  const b=$('#sideBtn');
  if(b){
    const open=st==='drawer';
    const label=mobile?(open?'关闭抽屉侧栏 (S)':'打开抽屉侧栏 (S)'):'侧栏';
    const icon=mobile?(open?'sideOff':'sideExpanded'):(st==='expanded'?'sideExpanded':(st==='rail'?'sideRail':'sideOff'));
    b.innerHTML=ic(icon,18);
    b.title=label;b.setAttribute('aria-label',label);
    b.setAttribute('aria-pressed',open?'true':'false');
    b.dataset.visible=open?'true':'false';
  }
  const p=$('#sidePeek');
  if(p){
    const on=st==='peek';
    p.setAttribute('aria-expanded',on?'true':'false');
    p.setAttribute('aria-label',on?'侧栏浮出中':'展开侧栏');
    const pic=$('#sidePeekIc');
    if(pic)pic.innerHTML=ic(on?'chevL':'sideOff',16);
  }
  /* 遮罩态下正文对点击/读屏都不可用；抽屉额外锁滚动 */
  const main=$('#main'),masked=(st==='peek'||st==='drawer');
  if(main){
    if(masked){main.setAttribute('inert','');main.setAttribute('aria-hidden','true');}
    else{main.removeAttribute('inert');main.removeAttribute('aria-hidden');}
  }
  document.body.classList.toggle('side-lock',st==='drawer');
}
function updateSideBtn(){updateSideUi();}
/* —— peek：只从 hidden 进入；关闭 = 遮罩 / Esc / 选导航；固定 = 面板内「固定展开」 —— */
function openPeek(){
  if(isMobile()||sideState()!=='hidden')return;
  setSide('peek',{persist:false,prefer:false});
  const first=$('#sidebar .side-item');
  if(first)setTimeout(function(){try{first.focus({preventScroll:true});}catch(e){}},80);
}
function closePeek(restoreFocus){
  if(sideState()!=='peek')return;
  setSide(storedSide(),{persist:false,prefer:false});
  if(restoreFocus!==false){const p=$('#sidePeek');if(p){try{p.focus({preventScroll:true});}catch(e){}}}
}
function pinSidebar(){
  if(sideState()!=='peek')return;
  setSide('expanded');
  toast('侧栏已固定展开');
}
function togglePeek(){
  if(isMobile()||sideState()!=='hidden')return;
  openPeek();
}
function showSideTip(el){
  if(!el||isMobile())return;
  /* tooltip 只服务图标栏（文字已隐藏）、标签右键提示、以及侧栏头部那两个纯图标按钮 */
  if(getSidebarMode()!=='rail'&&!el.classList.contains('tag')&&!el.closest('.side-top')){hideSideTip();return;}
  const tip=$('#sideTip');if(!tip)return;
  const text=el.getAttribute('data-tip')||el.getAttribute('aria-label')||String(el.textContent||'').trim();
  if(!text){hideSideTip();return;}
  tip.textContent=text;tip.hidden=false;
  const r=el.getBoundingClientRect(),tr=tip.getBoundingClientRect();
  const sb=el.closest('#sidebar'),rail=getSidebarMode()==='rail';
  let left=r.right+10,top=r.top+(r.height-tr.height)/2;
  if(left+tr.width>window.innerWidth-8)left=r.left-tr.width-10;
  /* 非图标栏时提示不得越出侧栏右缘：改为落到按钮下方，既不压正文也不盖住按钮本身 */
  if(!rail&&sb){
    const edge=sb.getBoundingClientRect().right-8;
    if(left+tr.width>edge){
      left=Math.max(8,edge-tr.width);
      top=r.bottom+8;
    }
  }
  if(left<8)left=8;
  top=clamp(top,8,Math.max(8,window.innerHeight-tr.height-8));
  tip.style.left=left+'px';tip.style.top=top+'px';
}
function hideSideTip(){const t=$('#sideTip');if(t)t.hidden=true;}
function focusSearch(){const i=$('#searchInput');i.focus();i.select();}
function launchFirst(){
  const arr=visible();
  if(arr.length)openLink(arr[0].id);
  else if(ui.query.trim())webSearch(ui.query.trim());
}
function clearFilters(){
  ui.query='';$('#searchInput').value='';ui.tags.clear();ui.group='all';ui.sort='manual';ui.activeView=null;
  renderAll();
}
function toggleTheme(){
  commit(function(d){d.settings.theme=resolvedTheme()==='dark'?'light':'dark';},{render:false});
  applyPrefs();
}
function handleAction(act,e){
  const d=act.dataset;
  if(act.tagName==='A')e.preventDefault();
  switch(d.action){
    case 'nav':
      ui.group=d.group;ui.query='';$('#searchInput').value='';ui.activeView=null;ui.sel.clear();
      if(peekState()==='preview')closePeek(false);
      closeSidebar();renderAll();window.scrollTo({top:0,behavior:'smooth'});break;
    case 'side-toggle':toggleSidebar();break;
    case 'side-rail':toggleRail();break;
    case 'side-pin':pinSidebar();break;
    case 'side-hide':
      closePeek(false);setSidebarMode('hidden');toast('侧栏已隐藏 · 点击左边缘手柄可唤出');
      /* 侧栏收起后焦点会落在被隐藏的按钮上，交还给左边缘手柄 */
      (function(){const p=$('#sidePeek');if(p){try{p.focus({preventScroll:true});}catch(e){}}})();
      break;
    case 'side-peek':togglePeek();break;
    case 'sidebar-close':closePeek();closeSidebar();break;
    case 'theme':toggleTheme();break;
    case 'cmdk':openCmdk();break;
    case 'cmdk-close':closeCmdk();break;
    case 'settings':openSettings('general');break;
    case 'shortcuts':openSettings('keys');break;
    case 'deploy-guide':openSettings('deploy');break;
    case 'add':openLinkModal(null,{group:d.group});break;
    case 'add-from-query':{
      const q=ui.query.trim();
      const rt=parseRdpToken(q);
      if(rt)openLinkModal(null,{type:'rdp'});
      else openLinkModal(null,looksUrl(q)?{url:q}:{title:q});
      break;
    }
    case 'add-group':openGroupModal();break;
    case 'group-menu':{
      const g=getGroup(d.id);if(!g)break;
      const r=act.getBoundingClientRect();
      const items=[
        {icon:'edit',label:'重命名 / 颜色',fn:function(){openGroupModal(g.id);}},
        {icon:'plus',label:'在此新增站点',fn:function(){openLinkModal(null,{group:g.id});}},
        {icon:g.collapsed?'chevD':'chevR',label:g.collapsed?'展开分组':'折叠分组',fn:function(){commit(function(dd){const x=dd.groups.find(function(y){return y.id===g.id;});if(x)x.collapsed=!x.collapsed;});}},
        {sep:true},
        {icon:'trash',label:'删除分组',danger:true,fn:function(){deleteGroup(g.id);}}
      ];
      showMenu(items,r.left-140,r.bottom+6);break;
    }
    case 'collapse':commit(function(dd){const g=dd.groups.find(function(y){return y.id===d.id;});if(g)g.collapsed=!g.collapsed;});break;
    case 'card-menu':{
      const r=act.getBoundingClientRect();
      showMenu(cardMenuItems(d.id),r.right-196,r.bottom+6);break;
    }
    case 'open':openLink(d.id);break;
    case 'copy':copyLink(d.id);break;
    case 'pin':togglePin(d.id);break;
    case 'edit':openLinkModal(d.id);break;
    case 'del':deleteLinks([d.id]);break;
    case 'rdp-connect':{const l=linkById(d.id);if(l)launchRdp(l);break;}
    case 'rdp-download':{const l=linkById(d.id);if(l)rdpFallback(l,true);break;}
    case 'rdp-copy-addr':{const l=linkById(d.id);if(l)copyText(linkAddr(l)).then(function(ok){toast(ok?'地址已复制':'复制失败',{type:ok?'info':'error',duration:2000});});break;}
    case 'rdp-copy-user':{const l=linkById(d.id);if(l&&l.rdp)copyText(l.rdp.user).then(function(ok){toast(ok?'账户已复制':'复制失败',{type:ok?'info':'error',duration:2000});});break;}
    case 'rdp-copy-pass':{const l=linkById(d.id);if(l&&l.rdp&&l.rdp.password)copyText(l.rdp.password).then(function(ok){toast(ok?'密码已复制':'复制失败',{type:ok?'info':'error',duration:2000});});break;}
    case 'rdp-reveal':ui.revealPw=!ui.revealPw;if(ui.drawer)renderDrawer(ui.drawer);break;
    case 'rdp-form-reveal':{const i=$('#rPass');if(i){const toText=i.type==='password';i.type=toText?'text':'password';const b=act.querySelector('.ic');if(b)b.outerHTML=ic(toText?'eyeOff':'eye',14);}break;}
    case 'link-type':switchLinkType(d.type);break;
    case 'agent-probe':probeAgent();break;
    case 'dl-agent':dlAgent();break;
    case 'tag':
      if(ui.tags.has(d.tag))ui.tags.delete(d.tag);else ui.tags.add(d.tag);
      ui.activeView=null;renderAll();break;
    case 'clear-filters':clearFilters();break;
    case 'clear-search':
      ui.query='';$('#searchInput').value='';$('#sClear').hidden=true;
      renderToolbar();renderContent();focusSearch();break;
    case 'layout':
      if(data.settings.layout!==d.layout){
        commit(function(dd){dd.settings.layout=d.layout;},{render:false});
        const g=$('#content .grid');
        if(g)g.classList.toggle('list',d.layout==='list');
        renderToolbar();
      }
      break;
    case 'bulk':ui.bulk=!ui.bulk;if(!ui.bulk)ui.sel.clear();renderAll();break;
    case 'sel-all':visible().forEach(function(l){ui.sel.add(l.id);});renderAll();break;
    case 'sel-done':ui.sel.clear();ui.bulk=false;renderAll();break;
    case 'sel-tag':batchTagModal();break;
    case 'sel-pin':{
      const ids=Array.from(ui.sel);
      const allPinned=ids.every(function(id){const l=linkById(id);return l&&l.pinned;});
      commit(function(dd){dd.links.forEach(function(l){if(ids.indexOf(l.id)>-1)l.pinned=!allPinned;});},
      {undoable:true,label:(allPinned?'已取消置顶 ':'已置顶 ')+ids.length+' 个站点'});
      ui.sel.clear();renderSelBar();break;
    }
    case 'sel-del':deleteLinks(Array.from(ui.sel));break;
    case 'view-apply':
      applyView(d.id);
      if(peekState()==='preview')closePeek(false);
      break;
    case 'view-del':{
      const v=data.views.find(function(x){return x.id===d.id;});
      if(v)commit(function(dd){dd.views=dd.views.filter(function(x){return x.id!==d.id;});},{undoable:true,label:'已删除视图「'+v.name+'」'});
      break;
    }
    case 'view-save':openViewModal();break;
    case 'sync-now':Sync.manual();break;
    case 'sync-chip':
      if(Sync.status==='conflict')openConflictModal();
      else if(Sync.status==='err')Sync.manual();
      else openSettings(Sync.mode==='local'?'deploy':'sync');
      break;
    case 'probe':Sync.probe();break;
    case 'toast-history':showToastHistory();break;
    case 'force-pull':
      openConfirm({title:'从服务器重新加载',ok:'重新加载',
      msg:'将用服务器上的 data.json 覆盖本浏览器当前的数据与未同步修改。建议先导出备份。',
      fn:function(){Sync.forcePull();}});
      break;
    case 'export':exportJSON();break;
    case 'export-md':exportMarkdown();break;
    case 'export-bm':exportBookmarks();break;
    case 'import':$('#fileInput').click();break;
    case 'copy-json':copyJSON();break;
    case 'clear-data':clearData();break;
    case 'random':randomLink();break;
    case 'engine':webSearch(ui.query.trim(),d.engine);break;
    case 'undo':undo();break;
    case 'modal-close':closeModal();break;
    case 'drawer-close':closeDrawer();break;
    case 'stab':switchSettingsTab(d.tab);break;
    case 'set-theme':
      commit(function(dd){dd.settings.theme=d.val;},{render:false});
      applyPrefs();
      $$('#modalRoot .seg-big button[data-action="set-theme"]').forEach(function(b){b.classList.toggle('on',b.dataset.val===d.val);});
      break;
    case 'set-density':
      commit(function(dd){dd.settings.density=d.val;},{render:false});
      applyPrefs();
      $$('#modalRoot .seg-big button[data-action="set-density"]').forEach(function(b){b.classList.toggle('on',b.dataset.val===d.val);});
      break;
    case 'copy-code':copyText(CODE_SNIPPETS[d.code]||'').then(function(ok){toast(ok?'代码已复制':'复制失败',{type:ok?'info':'error',duration:2000});});break;
    case 'dl-server':dlServer();break;
    case 'confirm-ok':{const fn=ui.confirmFn;closeModal();if(fn)fn();break;}
    case 'ltab':switchLinkTab(d.tab);break;
    case 'tag-del':
      ui.formTags=ui.formTags.filter(function(t){return t!==d.tag;});renderFormTags();break;
  }
}
function closeTop(){
  if($('#ctxRoot').style.display==='block'){closeMenu();return;}
  if(cmdk.open){closeCmdk();return;}
  if(ui.modal){closeModal();return;}
  if(ui.drawer){closeDrawer();return;}
  if(peekState()==='preview'){closePeek();return;}
  if(sideState()==='drawer'){closeSidebar();return;}
  if(ui.sel.size){ui.sel.clear();renderAll();return;}
  if(ui.bulk){ui.bulk=false;renderAll();return;}
  if(ui.query){ui.query='';$('#searchInput').value='';$('#sClear').hidden=true;renderToolbar();renderContent();}
}
function clearDropMarks(){
  $$('.drop-before,.drop-after,.drag-over,.gdrop-before').forEach(function(el){
    el.classList.remove('drop-before','drop-after','drag-over','gdrop-before');
  });
}
function bindEvents(){
  document.addEventListener('click',function(e){
    const ctx=$('#ctxRoot');
    if(ctx.style.display==='block'&&!e.target.closest('.ctx'))closeMenu();
    if(e.target.closest('#ctxRoot'))return;
    /* 浮出面板：点面板/手柄以外的地方都收起（遮罩本身也走 data-action="sidebar-close"） */
    if(peekState()==='preview'&&!e.target.closest('#sidebar')&&!e.target.closest('#sidePeek'))closePeek(false);
    if(e.target.closest('#cmdkRoot')){
      const act=e.target.closest('[data-action]');
      if(act)handleAction(act,e);
      return;
    }
    const act=e.target.closest('[data-action]');
    if(act){handleAction(act,e);return;}
    const open=e.target.closest('[data-open]');
    if(open){e.preventDefault();openLink(open.dataset.open);return;}
    if(ui.justDragged){ui.justDragged=false;return;}
    const card=e.target.closest('.card');
    if(card){
      if(e.target.closest('input,label,button,a'))return;
      if(ui.bulk||ui.sel.size)toggleSel(card.dataset.id);
      else openLink(card.dataset.id);
    }
  });
  /* 隐藏态唤出完全交给点击（click-only）：hover 只做手柄高亮，不再触发布局位移或弹窗，
     因此不存在“面板浮出→指针落空→反复开合”的抖动，也不需要延时收起定时器。 */
  document.addEventListener('pointerover',function(e){
    const t=e.target.closest('#sidebar [data-tip]');
    if(t)showSideTip(t);
  });
  document.addEventListener('pointerout',function(e){
    if(e.target.closest('#sidebar [data-tip]'))hideSideTip();
  });
  document.addEventListener('focusin',function(e){
    const t=e.target.closest('#sidebar [data-tip]');if(t)showSideTip(t);
  });
  document.addEventListener('focusout',function(e){
    if(e.target.closest('#sidebar [data-tip]'))hideSideTip();
  });
  window.addEventListener('scroll',hideSideTip,true);
  document.addEventListener('change',function(e){
    const t=e.target;
    if(t.dataset&&t.dataset.check){toggleSel(t.dataset.check);return;}
    if(t.id==='groupSelect'){ui.group=t.value;ui.activeView=null;ui.sel.clear();renderAll();return;}
    if(t.id==='sortSelect'){ui.sort=t.value;ui.activeView=null;renderAll();return;}
    if(t.id==='selMove'){
      if(t.value==='__ungrouped')moveBulk(Array.from(ui.sel),'');
      else if(t.value!=='__none')moveBulk(Array.from(ui.sel),t.value);
      return;
    }
    if(t.id==='fileInput'){if(t.files&&t.files[0])importFile(t.files[0]);t.value='';return;}
    if(t.name==='accent'){
      commit(function(dd){dd.settings.accent=t.value;},{render:false});
      applyPrefs();return;
    }
    if(t.dataset&&t.dataset.agent){
      const c=agentCfg();c[t.dataset.agent]=t.value.trim();saveAgentCfg(c);return;
    }
    if(t.dataset&&t.dataset.setting){
      const k=t.dataset.setting;
      const v=t.type==='checkbox'?t.checked:(t.type==='range'?+t.value:t.value);
      commit(function(dd){dd.settings[k]=v;});
      if(k==='serverUrl'||k==='saveUrl'||k==='syncInterval')Sync.restart();
    }
  });
  document.addEventListener('input',function(e){
    const t=e.target;
    if(t.id==='searchInput'){
      ui.query=t.value;ui.activeView=null;$('#sClear').hidden=!ui.query;
      clearTimeout(bindEvents._st);
      bindEvents._st=setTimeout(function(){renderToolbar();renderContent();},90);
      return;
    }
    if(t.dataset&&t.dataset.setting&&t.type==='range'){
      const out=t.parentElement.querySelector('output');
      if(out)out.textContent=t.value+'s';
    }
  });
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'){closeTop();return;}
    const ae=document.activeElement;
    const typing=ae&&(/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)||ae.isContentEditable);
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(cmdk.open)closeCmdk();else openCmdk();return;}
    if(typing){
      if(e.key==='Enter'&&ae.id==='searchInput'){e.preventDefault();launchFirst();}
      return;
    }
    if(ui.modal||cmdk.open)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo();return;}
    if(e.altKey&&ae&&ae.classList&&ae.classList.contains('card')&&(e.key==='ArrowUp'||e.key==='ArrowDown')){
      e.preventDefault();nudge(ae.dataset.id,e.key==='ArrowUp'?-1:1);return;
    }
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(ae&&ae.classList&&ae.classList.contains('card')){
      if(e.key==='Enter'){e.preventDefault();openLink(ae.dataset.id);return;}
      if(e.key==='Delete'){e.preventDefault();deleteLinks([ae.dataset.id]);return;}
      if(e.key==='ArrowLeft'){e.preventDefault();moveCardFocus('left');return;}
      if(e.key==='ArrowRight'){e.preventDefault();moveCardFocus('right');return;}
      if(e.key==='ArrowUp'){e.preventDefault();moveCardFocus('up');return;}
      if(e.key==='ArrowDown'){e.preventDefault();moveCardFocus('down');return;}
    }
    if(e.shiftKey&&(e.key==='s'||e.key==='S')){e.preventDefault();toggleRail();return;}
    switch(e.key){
      case '/':e.preventDefault();focusSearch();break;
      case 'n':case 'N':openLinkModal();break;
      case 's':case 'S':toggleSidebar();break;
      case 'b':case 'B':ui.bulk=!ui.bulk;if(!ui.bulk)ui.sel.clear();renderAll();break;
      case 'v':case 'V':commit(function(dd){dd.settings.layout=dd.settings.layout==='grid'?'list':'grid';});break;
      case 't':case 'T':toggleTheme();break;
      case '?':openSettings('keys');break;
    }
  });
  document.addEventListener('contextmenu',function(e){
    const tagEl=e.target.closest('.tag[data-tag]');
    if(tagEl){e.preventDefault();tagMenu(tagEl.dataset.tag,e.clientX,e.clientY);return;}
    const card=e.target.closest('.card');
    if(card&&!ui.bulk){e.preventDefault();showMenu(cardMenuItems(card.dataset.id),e.clientX,e.clientY);}
  });
  document.addEventListener('error',function(e){
    const img=e.target;
    if(img&&img.tagName==='IMG'&&img.dataset&&img.dataset.fav){failedFav.add(img.dataset.fav);img.remove();}
  },true);
  document.addEventListener('dragstart',function(e){
    const grip=e.target.closest('[data-gdrag]');
    if(grip){
      ui.drag={type:'group',id:grip.dataset.gdrag};
      e.dataTransfer.effectAllowed='move';
      try{e.dataTransfer.setData('text/plain',grip.dataset.gdrag);}catch(err){}
      return;
    }
    const card=e.target.closest('.card');
    if(card&&card.draggable){
      ui.drag={type:'link',id:card.dataset.id};
      e.dataTransfer.effectAllowed='move';
      try{e.dataTransfer.setData('text/plain',card.dataset.id);}catch(err){}
      requestAnimationFrame(function(){card.classList.add('dragging');});
    }
  });
  document.addEventListener('dragover',function(e){
    if(!ui.drag)return;
    const card=e.target.closest('.card');
    const ghead=e.target.closest('[data-ghead]');
    const drop=e.target.closest('[data-dropgroup]');
    const side=e.target.closest('[data-gdrop]');
    if(ui.drag.type==='link'){
      if(card&&card.dataset.id!==ui.drag.id){
        e.preventDefault();clearDropMarks();
        const r=card.getBoundingClientRect();
        const after=data.settings.layout==='list'?e.clientY>r.top+r.height/2:e.clientX>r.left+r.width/2;
        card.classList.add(after?'drop-after':'drop-before');return;
      }
      if(side){e.preventDefault();clearDropMarks();side.classList.add('drag-over');return;}
      if(drop){e.preventDefault();clearDropMarks();const sec=drop.closest('.group');if(sec)sec.classList.add('drag-over');return;}
    }else if(ui.drag.type==='group'){
      if(ghead&&ghead.dataset.ghead!==ui.drag.id){
        e.preventDefault();clearDropMarks();
        const sec=ghead.closest('.group');if(sec)sec.classList.add('gdrop-before');
      }
    }
  });
  document.addEventListener('drop',function(e){
    if(!ui.drag)return;
    const drag=ui.drag;
    ui.justDragged=true;
    setTimeout(function(){ui.justDragged=false;},120);
    const card=e.target.closest('.card');
    const ghead=e.target.closest('[data-ghead]');
    const drop=e.target.closest('[data-dropgroup]');
    const side=e.target.closest('[data-gdrop]');
    if(drag.type==='link'){
      if(card&&card.dataset.id!==drag.id){
        e.preventDefault();
        const r=card.getBoundingClientRect();
        const after=data.settings.layout==='list'?e.clientY>r.top+r.height/2:e.clientX>r.left+r.width/2;
        const tl=linkById(card.dataset.id);
        moveLink(drag.id,card.dataset.id,after,tl?tl.groupId:null);
      }else if(side){
        e.preventDefault();
        const raw=side.dataset.gdrop;
        moveLinkToGroup(drag.id,raw==='__ungrouped'?'':raw);
      }else if(drop){
        e.preventDefault();
        const raw=drop.dataset.dropgroup;
        if(raw==='__pinned')pinLink(drag.id,true);
        else moveLink(drag.id,null,false,raw==='__ungrouped'?'':raw);
      }
    }else if(drag.type==='group'&&ghead&&ghead.dataset.ghead!==drag.id){
      e.preventDefault();reorderGroups(drag.id,ghead.dataset.ghead);
    }
    clearDropMarks();ui.drag=null;
  });
  document.addEventListener('dragend',function(){
    clearDropMarks();
    $$('.dragging').forEach(function(el){el.classList.remove('dragging');});
    ui.drag=null;
  });
  const cin=$('#cmdkInput');
  cin.addEventListener('input',function(){cmdk.q=this.value;cmdk.idx=0;renderCmdk();});
  cin.addEventListener('keydown',function(e){
    if(e.key==='ArrowDown'){e.preventDefault();cmdk.idx=Math.min(cmdk.idx+1,cmdk.items.length-1);renderCmdk();}
    else if(e.key==='ArrowUp'){e.preventDefault();cmdk.idx=Math.max(0,cmdk.idx-1);renderCmdk();}
    else if(e.key==='Enter'){e.preventDefault();runCmdkItem(cmdk.idx);}
  });
  $('#cmdkList').addEventListener('click',function(e){
    const b=e.target.closest('[data-ci]');
    if(b)runCmdkItem(+b.dataset.ci);
  });
  document.addEventListener('keydown',function(e){
    if(e.key!=='Tab')return;
    let root=null;
    if(ui.modal)root=$('#modalRoot');
    else if(ui.drawer)root=$('#drawerRoot .drawer');
    else if(cmdk.open)root=$('#cmdkRoot .cmdk');
    if(!root)return;
    const f=Array.prototype.filter.call(root.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])'),function(el){
      return !el.disabled&&el.offsetParent!==null;
    });
    if(!f.length)return;
    const first=f[0],last=f[f.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    else if(f.indexOf(document.activeElement)<0){e.preventDefault();first.focus();}
  });
}
function buildStatic(){
  $('#sideBtn').innerHTML=ic('sideExpanded',18);
  $('#sidePeekIc').innerHTML=ic('sideOff',16);
  $('#brandMark').innerHTML=logoSVG(34);
  $('#sIc').innerHTML=ic('search',16);
  $('#sClear').innerHTML=ic('x',14);
  $('#cmdkBtn').innerHTML=ic('command',18);
  $('#cmdkIc').innerHTML=ic('search',18);
  $('#settingsBtn').innerHTML=ic('sliders',18);
  $('#addBtn').innerHTML=ic('plus',16)+'<span>新增站点</span>';
  $('#diceBtn').innerHTML=ic('dice',15)+' 手气不错';
  $('#importBtn').innerHTML=ic('upload',15)+' 导入书签';
  $('#footBrand').innerHTML=logoSVG(18)+'<span>你的书签</span>';
  $('#footUndo').innerHTML=ic('refresh',14)+' 撤销';
  $('#footKeys').innerHTML=ic('keyboard',14)+' 快捷键 <kbd>?</kbd>';
  $('#footExport').innerHTML=ic('download',14)+' 导出 data.json';
}
function initToolbarStuck(){
  const sen=$('#tbSentinel'),tb=$('#toolbar');
  if(!sen||!tb||!('IntersectionObserver' in window))return;
  new IntersectionObserver(function(entries){
    tb.classList.toggle('stuck',!entries[0].isIntersecting);
  },{rootMargin:'-78px 0px 0px 0px',threshold:0}).observe(sen);
}
function initSideState(){
  try{
    const l=localStorage.getItem(SIDE_LAST_KEY);
    if(l==='rail'||l==='expanded')_lastVisible=l;
  }catch(e){}
  const m=storedSide();
  if(m==='rail'||m==='expanded')_lastVisible=m;
  /* 窄屏一律从「抽屉关闭」开始，偏好保留在 localStorage 里等待恢复 */
  _isMobile=isMobile();
  setSide(_isMobile?'hidden':m,{persist:false,prefer:false});
}
/* 断点切换：进出窄屏时冻结/还原固定态，避免侧栏“凭空消失” */
function onViewportKindChange(mobile){
  if(mobile){
    setSide('hidden',{persist:false,prefer:false});
  }else{
    setSide(storedSide(),{persist:false,prefer:false});
  }
  hideSideTip();
}
function init(){
  try {
    data=load();
    persist();
    buildStatic();
    initSideState();
    initChannel();
    renderAll();
    tick();
    setInterval(tick,1000);
    bindEvents();
    initToolbarStuck();
    Sync.init();
    window.addEventListener('resize',function(){
      const m=isMobile();
      if(m!==_isMobile){_isMobile=m;onViewportKindChange(m);}
      else if(sideState()==='peek'&&m){closePeek(false);}
      hideSideTip();
      updateSideUi();
    });
    if(window.matchMedia){
      const mq=window.matchMedia('(prefers-color-scheme: light)');
      const fn=function(){if(data.settings.theme==='auto')applyPrefs();};
      if(mq.addEventListener)mq.addEventListener('change',fn);
      else if(mq.addListener)mq.addListener(fn);
    }
    document.addEventListener('visibilitychange',function(){
      if(document.visibilityState==='hidden'){Sync.flushBeacon();document.body.classList.add('fx-paused');}
      else{document.body.classList.remove('fx-paused');if(Sync.mode==='server')Sync.poll();}
    });
    window.addEventListener('beforeunload',function(){Sync.flushBeacon();});
  } catch(err) {
    console.error('Initialization failed:', err);
    const errEl = document.getElementById('app-error');
    if (errEl) {
      errEl.style.display = 'block';
      errEl.textContent = '初始化失败: ' + err.message + '。请尝试清除浏览器缓存或本地存储。';
    }
  }
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}