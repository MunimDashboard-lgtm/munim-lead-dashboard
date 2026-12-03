/* ===================== Munim lead dashboard — core ===================== */
(function(){
"use strict";
var D = window.DASH_DATA;
var MONTHS = (D.months && D.months.length) ? D.months.slice() : [];
var PARTIAL = D.partial || {};      /* {monthIndex: "note"} */
var dict = D.d;

function parse(str, n){
  if(!str) return [];
  var parts=str.split(';'), out=new Array(parts.length);
  for(var i=0;i<parts.length;i++){
    var p=parts[i].split(','), r=new Array(n);
    for(var j=0;j<n;j++) r[j]=+p[j];
    out[i]=r;
  }
  return out;
}
/* core: m,s,w,g,c,t,r,n | own: m,s,g,o,n | city: m,s,g,y,n | daily: d,s,g,n */
var CORE=parse(D.core,8), OWN=parse(D.own,5), CITY=parse(D.city,5), DAILY=parse(D.daily,4);

/* ---- stage taxonomy ---- */
var CHURN_NAMES=["Churn (Not responding, NI)","Churn","Churn (Requirement Not Meet)","Churn ( Will Buy Later)"];
var POTENTIAL_NAMES=["Qualified Lead","Demo Sheduled","Demo Done","Negotiation"];
var CONTACTED_NAMES=["Connected"];
var NEW_NAMES=["Lead"];              /* New        = Lead */
var UNTOUCHED_NAMES=["Not Connected"]; /* Untouched = Not Connected */
var FUNNEL_ORDER=["Lead","Not Connected","Connected","Qualified Lead","Demo Sheduled","Demo Done","Negotiation","Sales Stage"];
var CHURN_LABEL={
  "Churn (Not responding, NI)":"Not responding / not interested",
  "Churn":"Churn (unspecified)",
  "Churn (Requirement Not Meet)":"Requirement not met",
  "Churn ( Will Buy Later)":"Will buy later"
};
var NICE={"Demo Sheduled":"Demo Scheduled","Sales Stage":"Sales stage"};
var G=dict.G;
function ids(names){ return names.map(function(n){return G.indexOf(n);}).filter(function(i){return i>=0;}); }
var CHURN_IDS=ids(CHURN_NAMES), POTENTIAL_IDS=ids(POTENTIAL_NAMES),
    CONTACTED_IDS=ids(CONTACTED_NAMES), NEW_IDS=ids(NEW_NAMES), UNTOUCHED_IDS=ids(UNTOUCHED_NAMES);
var SALES_ID=G.indexOf("Sales Stage");
var isChurn={}, isEng={}, isNew={}, isUnt={}, isPot={};
CHURN_IDS.forEach(function(i){isChurn[i]=1;}); CONTACTED_IDS.forEach(function(i){isEng[i]=1;});
NEW_IDS.forEach(function(i){isNew[i]=1;}); UNTOUCHED_IDS.forEach(function(i){isUnt[i]=1;});
POTENTIAL_IDS.forEach(function(i){isPot[i]=1;});
function isSales(g){ return g===SALES_ID; }
function grp(g){ return isChurn[g]?"churn": g===SALES_ID?"sales": isPot[g]?"pot": isEng[g]?"eng":
                        isNew[g]?"new": isUnt[g]?"unt":"other"; }
function stageLabel(n){ return CHURN_LABEL[n] || NICE[n] || n; }
/* "2026-10-04" -> index of "Oct'26" in MONTHS (case-insensitive), -1 if absent */
var MON3=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
var _dmCache={};
function monthIndexOfDate(d){
  if(d in _dmCache) return _dmCache[d];
  var m=+d.slice(5,7), lab=MON3[m-1]+"'"+d.slice(2,4);
  var ix=-1;
  for(var i=0;i<MONTHS.length;i++){
    if(String(MONTHS[i]).toLowerCase().replace(/[^a-z0-9']/g,'')===lab){ ix=i; break; }
  }
  return (_dmCache[d]=ix);
}

/* ---- filter state: m and s are ARRAYS ([] = all) ---- */
var F={ m:[], s:[], g:[], w:-1, c:-1, t:-1 };
var CMP={a:0,b:Math.min(1,Math.max(0,((D.months&&D.months.length)||1)-1))};
var CMPBY='src';                 /* 'src' | 'month' */
var OPEN={'s-overview':true};    /* which sections are expanded */
var SECCMP={};                   /* which sections are in compare mode */
var SHOWCHURNTYPES=false;

/* ---- helpers ---- */
var PAL=['--s1','--s2','--s3','--s4','--s5','--s6','--s7','--s8'];
function col(n){ return getComputedStyle(document.body).getPropertyValue(n).trim(); }
function fm(n){ return (n||0).toLocaleString('en-IN'); }
function pc(a,b){ return b? (a/b*100):0; }
function pcs(a,b,d){ if(!b) return '–'; return (a/b*100).toFixed(d===undefined?1:d)+'%'; }
function esc(s){ return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function nm(arr,i){ var v=arr[i]; return (v===''||v===undefined)?'(not set)':v; }

/* Sources switched off by default. The data is kept in full — tick one in the
   Lead source filter and it comes back, on its own or alongside the others. */
var OFF_SOURCE_NAMES = ["Call","FST CREATED LEAD","Govt data gst","GST CAG","GST-BAN",
  "IPT Partner","Live chat","Manually","Munim GST","Munim Internal lead","Other",
  "References","Reseller","Slack (Channal)","Support Lead","GMB"];
var OFF_SRC = {};
(function(){
  var want = {};
  OFF_SOURCE_NAMES.forEach(function(n){ want[n.toLowerCase()] = 1; });
  dict.S.forEach(function(v, i){ if(v && want[String(v).trim().toLowerCase()]) OFF_SRC[i] = 1; });
})();
function srcHidden(id){ return !!OFF_SRC[id]; }
function srcOK(id){ return F.s.length===0 ? !OFF_SRC[id] : F.s.indexOf(id)>=0; }
/* for views that list every source: an off-by-default source shows only when picked */
function srcListed(id){ return !OFF_SRC[id] || F.s.indexOf(id)>=0; }
function monOK(m){ return F.m.length===0 || F.m.indexOf(m)>=0; }
function stgOK(g){ return F.g.length===0 || F.g.indexOf(g)>=0; }
function coreRows(skip){
  skip=skip||{};
  var out=[];
  for(var i=0;i<CORE.length;i++){
    var r=CORE[i];
    if(!skip.m && !monOK(r[0])) continue;
    if(skip.s){ if(!srcListed(r[1])) continue; }
    else if(!srcOK(r[1])) continue;
    if(!skip.g && !stgOK(r[3])) continue;
    if(!skip.w && F.w>=0 && r[2]!==F.w) continue;
    if(!skip.c && F.c>=0 && r[4]!==F.c) continue;
    if(!skip.t && F.t>=0 && r[5]!==F.t) continue;
    out.push(r);
  }
  return out;
}
function sumBy(rows,k){ var m=new Map(); for(var i=0;i<rows.length;i++){ var v=rows[i][k]; m.set(v,(m.get(v)||0)+rows[i][7]); } return m; }
function total(rows){ var t=0; for(var i=0;i<rows.length;i++) t+=rows[i][7]; return t; }
function stats(rows){
  var o={n:0,churn:0,sales:0,eng:0,pot:0,nw:0,unt:0};
  for(var i=0;i<rows.length;i++){
    var r=rows[i], v=r[7], g=r[3];
    o.n+=v;
    if(isChurn[g]) o.churn+=v;
    else if(g===SALES_ID) o.sales+=v;
    else if(isPot[g]) o.pot+=v;
    else if(isEng[g]) o.eng+=v;
    else if(isNew[g]) o.nw+=v;
    else if(isUnt[g]) o.unt+=v;
  }
  return o;
}
function secRows(rows,cols){
  var out=[];
  for(var i=0;i<rows.length;i++){
    var r=rows[i];
    if(cols.m!==undefined && !monOK(r[cols.m])) continue;
    if(!srcOK(r[cols.s])) continue;
    if(cols.g!==undefined && !stgOK(r[cols.g])) continue;
    out.push(r);
  }
  return out;
}
var secCaveat=function(){ return (F.c>=0||F.t>=0||F.w>=0)?' <span class="tag">not filtered by campaign / state / workflow</span>':''; };

/* ===================== chart primitives ===================== */
var tip=document.getElementById('tip');
function showTip(e,html){ tip.innerHTML=html; tip.style.opacity=1;
  var x=e.clientX+14,y=e.clientY+14;
  if(x+tip.offsetWidth>innerWidth-10) x=e.clientX-tip.offsetWidth-14;
  if(y+tip.offsetHeight>innerHeight-10) y=e.clientY-tip.offsetHeight-14;
  tip.style.left=x+'px'; tip.style.top=y+'px';
}
function hideTip(){ tip.style.opacity=0; }

function hbar(el,items,opts){
  opts=opts||{}; el.innerHTML='';
  if(!items.length){ el.innerHTML='<div class="empty">No leads match these filters.</div>'; return; }
  var W=el.clientWidth||420, labW=Math.min(opts.labW||150,Math.max(90,W*0.34));
  var rowH=opts.rowH||25, gap=5, H=items.length*(rowH+gap)+6;
  var max=Math.max.apply(null,items.map(function(d){return d.value;}))||1;
  var plotW=Math.max(40,W-labW-64-14);
  var svg=['<svg width="100%" viewBox="0 0 '+W+' '+H+'" role="img">'];
  items.forEach(function(d,i){
    var y=i*(rowH+gap), w=Math.max(2,d.value/max*plotW);
    var c=d.color||(opts.ordinal?col('--ord'+Math.min(5,i+1)):col(PAL[0]));
    var lab=d.label.length>26?d.label.slice(0,25)+'…':d.label;
    svg.push('<text class="axl" x="'+(labW-8)+'" y="'+(y+rowH/2+4)+'" text-anchor="end">'+esc(lab)+'</text>');
    svg.push('<rect data-i="'+i+'" x="'+labW+'" y="'+y+'" width="'+w+'" height="'+rowH+'" rx="4" fill="'+c+'"></rect>');
    svg.push('<text class="vlab" x="'+(labW+w+8)+'" y="'+(y+rowH/2+4)+'">'+fm(d.value)+(d.pct!==undefined?'  <tspan class="axl">'+d.pct.toFixed(1)+'%</tspan>':'')+'</text>');
  });
  svg.push('</svg>'); el.innerHTML=svg.join('');
  el.querySelectorAll('rect[data-i]').forEach(function(r){
    r.addEventListener('mousemove',function(e){ var d=items[+r.dataset.i];
      showTip(e,'<b>'+esc(d.label)+'</b><br>'+fm(d.value)+' leads'+(d.pct!==undefined?' · '+d.pct.toFixed(1)+'%':'')+(d.extra?'<br><span class="muted">'+d.extra+'</span>':'')); });
    r.addEventListener('mouseleave',hideTip);
    if(opts.onClick){ r.style.cursor='pointer'; r.addEventListener('click',function(){ opts.onClick(items[+r.dataset.i]); }); }
  });
}

function stackCol(el,days,keys,colors){
  el.innerHTML='';
  if(!days.length){ el.innerHTML='<div class="empty">No leads match these filters.</div>'; return; }
  var W=el.clientWidth||700,H=230,padL=38,padB=30,padT=10;
  var plotW=W-padL-8, plotH=H-padB-padT, max=0;
  days.forEach(function(d){ var s=0; keys.forEach(function(k){s+=d[k]||0;}); if(s>max)max=s; });
  max=Math.max(max,1);
  var bw=Math.max(2,plotW/days.length-2), s=['<svg width="100%" viewBox="0 0 '+W+' '+H+'">'];
  for(var t=0;t<=4;t++){
    var v=Math.round(max*t/4), y=padT+plotH-(v/max)*plotH;
    s.push('<line class="gl" x1="'+padL+'" y1="'+y+'" x2="'+W+'" y2="'+y+'"></line>');
    s.push('<text class="axl" x="'+(padL-7)+'" y="'+(y+3.5)+'" text-anchor="end">'+v+'</text>');
  }
  days.forEach(function(d,i){
    var x=padL+i*(plotW/days.length)+1, acc=0;
    keys.forEach(function(k,ki){
      var v=d[k]||0; if(!v) return;
      var h=v/max*plotH; acc+=h;
      s.push('<rect x="'+x+'" y="'+(padT+plotH-acc)+'" width="'+bw+'" height="'+Math.max(0,h-1)+'" fill="'+colors[ki]+'" rx="1"></rect>');
    });
    s.push('<rect class="hit" data-i="'+i+'" x="'+x+'" y="'+padT+'" width="'+bw+'" height="'+plotH+'" fill="transparent"></rect>');
    if(days.length<=35||i%3===0) s.push('<text class="axl" x="'+(x+bw/2)+'" y="'+(H-padB+15)+'" text-anchor="middle">'+d.label+'</text>');
  });
  s.push('<line class="bl" x1="'+padL+'" y1="'+(padT+plotH)+'" x2="'+W+'" y2="'+(padT+plotH)+'"></line></svg>');
  el.innerHTML=s.join('');
  var NAMES={sales:'Sales stage',pot:'Potential',eng:'Contacted',nw:'New',unt:'Untouched',churn:'Churned'};
  el.querySelectorAll('.hit').forEach(function(r){
    r.addEventListener('mousemove',function(e){
      var d=days[+r.dataset.i],tot=0; keys.forEach(function(k){tot+=d[k]||0;});
      var h='<b>'+d.full+'</b><br>'+fm(tot)+' leads';
      keys.forEach(function(k,ki){ if(d[k]) h+='<br><i class="swatch" style="background:'+colors[ki]+'"></i>'+NAMES[k]+': '+fm(d[k]); });
      showTip(e,h);
    });
    r.addEventListener('mouseleave',hideTip);
  });
}

function table(el,cols,rows,opts){
  opts=opts||{};
  var st=el._sort||opts.sort||{i:1,dir:-1}; el._sort=st;
  var data=rows.slice();
  data.sort(function(a,b){
    var x=a.cells[st.i].v,y=b.cells[st.i].v;
    if(typeof x==='string'||typeof y==='string') return String(x).localeCompare(String(y))*st.dir;
    return (x-y)*st.dir;
  });
  var h='<thead><tr>';
  cols.forEach(function(c,i){ h+='<th class="'+(c.num?'num':'')+'" data-i="'+i+'">'+esc(c.t)+(st.i===i?(st.dir<0?' ▾':' ▴'):'')+'</th>'; });
  h+='</tr></thead><tbody>';
  if(!data.length) h+='<tr><td colspan="'+cols.length+'" class="empty">No rows match these filters.</td></tr>';
  data.forEach(function(r){
    h+='<tr'+(r.click!==undefined?' data-click="'+esc(r.click)+'" style="cursor:pointer"':'')+'>';
    r.cells.forEach(function(c,i){ h+='<td class="'+(cols[i].num?'num':'')+'">'+(c.h!==undefined?c.h:esc(c.v))+'</td>'; });
    h+='</tr>';
  });
  el.innerHTML=h+'</tbody>';
  el.querySelectorAll('th').forEach(function(th){
    th.addEventListener('click',function(){
      var i=+th.dataset.i;
      el._sort={i:i,dir:(st.i===i?-st.dir:(cols[i].num?-1:1))};
      table(el,cols,rows,opts);
    });
  });
  if(opts.onRow) el.querySelectorAll('tr[data-click]').forEach(function(tr){
    tr.addEventListener('click',function(){ opts.onRow(tr.dataset.click); });
  });
}
function bar(v,max,c){ var w=max?Math.max(2,v/max*52):2;
  return '<span class="mbcell"><span class="minibar" style="width:'+w+'px;background:'+(c||'var(--s1)')+'"></span></span>'; }
function delta(cur,prev,invert){
  if(prev===null||prev===undefined) return '<span class="muted">–</span>';
  if(prev===0) return cur===0?'<span class="muted">–</span>':'<span class="tag win">new</span>';
  var d=(cur-prev)/prev*100;
  if(Math.abs(d)<0.05) return '<span class="muted">0%</span>';
  var good=invert?d<0:d>0;
  return '<span class="tag '+(good?'win':'bad')+'">'+(d>0?'▲':'▼')+' '+Math.abs(d).toFixed(0)+'%</span>';
}
window.__DASH={D:D,MONTHS:MONTHS,dict:dict,CORE:CORE,OWN:OWN,CITY:CITY,DAILY:DAILY,
  F:F,CMP:CMP,OPEN:OPEN,SECCMP:SECCMP,PARTIAL:PARTIAL,
  getCmpBy:function(){return CMPBY;}, setCmpBy:function(v){CMPBY=v;},
  getChurnTypes:function(){return SHOWCHURNTYPES;}, setChurnTypes:function(v){SHOWCHURNTYPES=v;},
  coreRows:coreRows,sumBy:sumBy,total:total,stats:stats,secRows:secRows,secCaveat:secCaveat,
  srcOK:srcOK,monOK:monOK,stgOK:stgOK,srcHidden:srcHidden,srcListed:srcListed,
  OFF_SOURCE_NAMES:OFF_SOURCE_NAMES,OFF_SRC:OFF_SRC,
  hbar:hbar,stackCol:stackCol,table:table,bar:bar,delta:delta,
  fm:fm,pc:pc,pcs:pcs,esc:esc,nm:nm,col:col,PAL:PAL,grp:grp,stageLabel:stageLabel,monthIndexOfDate:monthIndexOfDate,
  isChurn:isChurn,isSales:isSales,isEng:isEng,isNew:isNew,isUnt:isUnt,isPot:isPot,
  SALES_ID:SALES_ID,CHURN_IDS:CHURN_IDS,POTENTIAL_IDS:POTENTIAL_IDS,POTENTIAL_NAMES:POTENTIAL_NAMES,
  FUNNEL_ORDER:FUNNEL_ORDER,CHURN_LABEL:CHURN_LABEL,CHURN_NAMES:CHURN_NAMES,NICE:NICE,
  showTip:showTip,hideTip:hideTip};
})();

/* ===================== render ===================== */
(function(){
"use strict";
var A=window.__DASH, dict=A.dict, F=A.F, CMP=A.CMP, MONTHS=A.MONTHS, OPEN=A.OPEN, SECCMP=A.SECCMP;
var fm=A.fm, pcs=A.pcs, pc=A.pc, esc=A.esc, nm=A.nm, col=A.col;
var $=function(id){ return document.getElementById(id); };
var MCOL=['--s1','--s2','--s3','--s4','--s5','--s6','--s7','--s8'];

/* ---------- comparison members ---------- */
function canCmp(){ return (F.s.length>=2)||(F.m.length>=2)||(F.g.length>=2); }
function cmpBy(){
  var by=A.getCmpBy();
  var ok={src:F.s.length>=2, month:F.m.length>=2, stage:F.g.length>=2};
  if(ok[by]) return by;
  if(ok.src) return 'src';
  if(ok.month) return 'month';
  if(ok.stage) return 'stage';
  return null;
}
function cmpWord(){ var b=cmpBy(); return b==='src'?'sources':b==='month'?'months':'lead stages'; }
function members(){
  var by=cmpBy();
  if(by==='src') return F.s.map(function(k,i){ return {key:k,name:nm(dict.S,k),color:col(MCOL[i%8]),test:function(r){return r[1]===k;}}; });
  if(by==='month') return F.m.slice().sort().map(function(k,i){ return {key:k,name:MONTHS[k]+(A.PARTIAL[k]?' *':''),color:col(MCOL[i%8]),test:function(r){return r[0]===k;}}; });
  if(by==='stage') return F.g.map(function(k,i){ return {key:k,name:A.stageLabel(dict.G[k]),color:col(MCOL[i%8]),test:function(r){return r[3]===k;}}; });
  return [];
}
/* when comparing by stage, every metric-style section falls back to Source rows */
function stageFallback(tableEl, noteEl){
  if(cmpBy()!=='stage') return false;
  compareDim(tableEl,noteEl,1,dict.S,false,'Source',null);
  return true;
}
function cmpOn(sec){ return !!SECCMP[sec] && canCmp(); }

/* generic compare table: rowsFor(subset) -> [{key,label,value,fmt,invert}] */
function compareTable(el, noteEl, rowsFor, order){
  var mbs=members(), base=A.coreRows();
  var per=mbs.map(function(mb){
    var map={}; rowsFor(base.filter(mb.test)).forEach(function(x){ map[x.key]=x; });
    return map;
  });
  var all=rowsFor(base), keys = order || all.map(function(x){return x.key;});
  var meta={}; all.forEach(function(x){ meta[x.key]=x; });
  var cols=[{t:'Metric'}].concat(mbs.map(function(m){return {t:m.name,num:true};})).concat([{t:'Total',num:true},{t:'Spread',num:true}]);
  var rows=keys.map(function(k,ki){
    var m0=meta[k]||{label:k,fmt:fm};
    var vals=per.map(function(p){ return (p[k]&&p[k].value)||0; });
    var best=Math.max.apply(null,vals), worst=Math.min.apply(null,vals);
    if(m0.invert){ var t=best; best=worst; worst=t; }
    var cells=[{v:ki,h:esc(m0.label)}];
    vals.forEach(function(v){
      var cls = vals.length>1 && best!==worst ? (v===best?'tag win':(v===worst?'tag bad':'')) : '';
      var txt=(m0.fmt||fm)(v);
      cells.push({v:v,h: cls?'<span class="'+cls+'">'+txt+'</span>':txt});
    });
    cells.push({v:(m0.value||0),h:'<b>'+(m0.fmt||fm)(m0.value||0)+'</b>'});
    cells.push({v:Math.abs(best-worst),h:'<span class="muted">'+(m0.fmt||fm)(Math.abs(best-worst))+'</span>'});
    return {cells:cells};
  });
  A.table(el,cols,rows,{sort:{i:0,dir:1}});
  if(noteEl){
    noteEl.innerHTML='<div class="cmpnote">Comparing <b>'+mbs.length+'</b> '+cmpWord()+': '+
      mbs.map(function(m){return '<i class="swatch" style="background:'+m.color+'"></i>'+esc(m.name);}).join(' &nbsp; ')+
      '. <b>Total</b> is the whole current selection. Green = best, red = worst.</div>';
  }
}
/* dimension compare: rows = dimension items, cols = members */
function compareDim(el, noteEl, dimIdx, dictArr, skipBlank, firstCol, topN){
  var mbs=members(), base=A.coreRows();
  var tot=new Map();
  base.forEach(function(r){ var k=r[dimIdx]; if(skipBlank&&k===0) return; tot.set(k,(tot.get(k)||0)+r[7]); });
  var keys=Array.from(tot.keys()).sort(function(a,b){ return tot.get(b)-tot.get(a); });
  if(topN) keys=keys.slice(0,topN);
  var per=mbs.map(function(mb){
    var m=new Map();
    base.filter(mb.test).forEach(function(r){ var k=r[dimIdx]; m.set(k,(m.get(k)||0)+r[7]); });
    return m;
  });
  var cols=[{t:firstCol}].concat(mbs.map(function(m){return {t:m.name,num:true};}))
    .concat([{t:'Total',num:true},{t:'Spread',num:true}]);
  var rows=keys.map(function(k){
    var vals=per.map(function(p){ return p.get(k)||0; });
    var best=Math.max.apply(null,vals), worst=Math.min.apply(null,vals);
    var cells=[{v:nm(dictArr,k)}];
    vals.forEach(function(v){
      var cls= vals.length>1&&best!==worst ? (v===best?'tag win':(v===worst?'tag bad':'')) : '';
      cells.push({v:v,h:cls?'<span class="'+cls+'">'+fm(v)+'</span>':fm(v)});
    });
    cells.push({v:tot.get(k)||0,h:'<b>'+fm(tot.get(k)||0)+'</b>'});
    cells.push({v:best-worst,h:'<span class="muted">'+fm(best-worst)+'</span>'});
    return {cells:cells};
  });
  A.table(el,cols,rows,{sort:{i:cols.length-2,dir:-1}});
  if(noteEl){
    noteEl.innerHTML='<div class="cmpnote">Comparing <b>'+mbs.length+'</b> '+cmpWord()+': '+
      mbs.map(function(m){return '<i class="swatch" style="background:'+m.color+'"></i>'+esc(m.name);}).join(' &nbsp; ')+
      '. Lead counts'+(topN?', top '+topN+' rows':'')+'. Green = highest, red = lowest.</div>';
  }
}
function metricSet(rows){
  var s=A.stats(rows);
  var P=function(v){return v.toFixed(1)+'%';};
  return [
    {key:'n',     label:'Leads',           value:s.n,   fmt:fm},
    {key:'eng',   label:'Contacted',       value:s.eng, fmt:fm},
    {key:'pot',   label:'Potential leads', value:s.pot, fmt:fm},
    {key:'potp',  label:'Potential %',     value:pc(s.pot,s.n), fmt:P},
    {key:'sales', label:'Sales stage',     value:s.sales, fmt:fm},
    {key:'salesp',label:'Sales stage %',   value:pc(s.sales,s.n), fmt:function(v){return v.toFixed(2)+'%';}},
    {key:'churn', label:'Churned',         value:s.churn, fmt:fm, invert:true},
    {key:'churnp',label:'Churn %',         value:pc(s.churn,s.n), fmt:P, invert:true},
    {key:'nw',    label:'New (Lead)',          value:s.nw,  fmt:fm},
    {key:'unt',   label:'Untouched (Not Connected)', value:s.unt, fmt:fm}
  ];
}

/* ---------- filter controls ---------- */
function fillSelect(sel,arr,counts,allLabel){
  var opts=[];
  arr.forEach(function(v,i){ if(i===0&&v==='') return; opts.push({i:i,label:v,n:counts.get(i)||0}); });
  opts.sort(function(a,b){return b.n-a.n;});
  var blank=counts.get(0)||0, h='<option value="-1">'+allLabel+'</option>';
  opts.forEach(function(o){ if(o.n) h+='<option value="'+o.i+'">'+esc(o.label)+' ('+fm(o.n)+')</option>'; });
  if(blank) h+='<option value="0">(not set) ('+fm(blank)+')</option>';
  sel.innerHTML=h;
}
function cnt(ix){ var m=new Map(); A.CORE.forEach(function(r){ if(!A.srcListed(r[1])) return; m.set(r[ix],(m.get(r[ix])||0)+r[7]); }); return m; }
function cntAll(ix){ var m=new Map(); A.CORE.forEach(function(r){ m.set(r[ix],(m.get(r[ix])||0)+r[7]); }); return m; }
function toggleIn(arr,v){ var i=arr.indexOf(v); if(i>=0) arr.splice(i,1); else arr.push(v); }
function toggleSrc(k){ toggleIn(F.s,+k); render(); }

function buildFilters(){
  fillSelect($('fFlow'),dict.W,cnt(2),'All workflows');
  fillSelect($('fCamp'),dict.C,cnt(4),'All campaigns');
  fillSelect($('fState'),dict.T,cnt(5),'All states');

  var sc=cntAll(1), list=[];
  dict.S.forEach(function(v,i){ var n=sc.get(i)||0; if(n) list.push({i:i,label:nm(dict.S,i),n:n,off:A.srcHidden(i)}); });
  list.sort(function(a,b){ return (a.off-b.off) || (b.n-a.n); });
  $('msList').innerHTML=list.map(function(o){
    return '<label class="ms-item'+(o.off?' off':'')+'"><input type="checkbox" value="'+o.i+'"><span>'+esc(o.label)+
           (o.off?' <i class="offtag">off by default</i>':'')+'</span><b>'+fm(o.n)+'</b></label>';
  }).join('');
  var gc=cnt(3), glist=[];
  dict.G.forEach(function(v,i){ var n=gc.get(i)||0; if(n) glist.push({i:i,label:A.stageLabel(v),n:n}); });
  glist.sort(function(a,b){return b.n-a.n;});
  $('mgList').innerHTML=glist.map(function(o){
    return '<label class="ms-item"><input type="checkbox" value="'+o.i+'"><span>'+esc(o.label)+'</span><b>'+fm(o.n)+'</b></label>';
  }).join('');
  var mc=cnt(0);
  $('mmList').innerHTML=MONTHS.map(function(m,i){
    return '<label class="ms-item"><input type="checkbox" value="'+i+'"><span>'+m+(A.PARTIAL[i]?' (partial)':'')+'</span><b>'+fm(mc.get(i)||0)+'</b></label>';
  }).join('');

  function wireMS(wrap,btn,panel,list,allBtn,arr){
    $(list).addEventListener('change',function(e){
      if(e.target.tagName!=='INPUT') return;
      toggleIn(arr,+e.target.value); render();
    });
    $(allBtn).addEventListener('click',function(){ arr.length=0; render(); });
    $(btn).addEventListener('click',function(e){ e.stopPropagation(); $(panel).classList.toggle('open'); });
    document.addEventListener('click',function(e){ if(!$(wrap).contains(e.target)) $(panel).classList.remove('open'); });
  }
  wireMS('msWrap','msBtn','msPanel','msList','msAll',F.s);
  var msEvery=$('msEvery');
  if(msEvery) msEvery.addEventListener('click',function(){
    F.s.length=0;
    var seen=cntAll(1);
    dict.S.forEach(function(v,i){ if(seen.get(i)) F.s.push(i); });
    render();
  });
  wireMS('mmWrap','mmBtn','mmPanel','mmList','mmAll',F.m);
  wireMS('mgWrap','mgBtn','mgPanel','mgList','mgAll',F.g);
  $('msSearch').addEventListener('input',function(){
    var q=this.value.toLowerCase();
    $('msList').querySelectorAll('.ms-item').forEach(function(el){
      el.style.display=el.textContent.toLowerCase().indexOf(q)>=0?'':'none';
    });
  });

  var opt=MONTHS.map(function(m,i){return '<option value="'+i+'">'+m+(A.PARTIAL[i]?' (partial)':'')+'</option>';}).join('');
  $('cmpA').innerHTML=opt; $('cmpB').innerHTML=opt;
  $('cmpA').addEventListener('change',function(){ CMP.a=+this.value; render(); });
  $('cmpB').addEventListener('change',function(){ CMP.b=+this.value; render(); });
  $('cmpSwap').addEventListener('click',function(){ var t=CMP.a; CMP.a=CMP.b; CMP.b=t; render(); });

  $('cmpBy').querySelectorAll('button').forEach(function(b){
    b.addEventListener('click',function(){ A.setCmpBy(b.dataset.by); render(); });
  });
  document.querySelectorAll('.shead').forEach(function(hd){
    hd.addEventListener('click',function(e){
      if(e.target.classList.contains('cmpbtn')) return;
      var id=hd.parentElement.id; OPEN[id]=!OPEN[id]; render();
    });
  });
  document.querySelectorAll('.cmpbtn').forEach(function(b){
    b.addEventListener('click',function(e){
      e.stopPropagation();
      var id=b.dataset.cmp;
      if(!canCmp()){ $(id==='s-overview'?'ovCmpNote':'ovCmpNote'); alert('Pick two or more months, or two or more sources, in the filters at the top — then Compare works here.'); return; }
      SECCMP[id]=!SECCMP[id]; OPEN[id]=true; render();
    });
  });
  $('expandAll').addEventListener('click',function(){
    var anyClosed=Array.prototype.some.call(document.querySelectorAll('#sections section'),function(s){ return !OPEN[s.id]; });
    document.querySelectorAll('#sections section').forEach(function(s){ OPEN[s.id]=anyClosed; });
    render();
  });
}

function syncControls(){
  $('fFlow').value=F.w; $('fCamp').value=F.c; $('fState').value=F.t;
  $('cmpA').value=CMP.a; $('cmpB').value=CMP.b;
  $('msList').querySelectorAll('input').forEach(function(cb){ cb.checked=F.s.indexOf(+cb.value)>=0; });
  $('mmList').querySelectorAll('input').forEach(function(cb){ cb.checked=F.m.indexOf(+cb.value)>=0; });
  $('mgList').querySelectorAll('input').forEach(function(cb){ cb.checked=F.g.indexOf(+cb.value)>=0; });
  $('msBtn').textContent = F.s.length===0?'Main sources':F.s.length<=2?F.s.map(function(i){return nm(dict.S,i);}).join(', '):F.s.length+' sources';
  $('msBtn').classList.toggle('on',F.s.length>0);
  $('mmBtn').textContent = F.m.length===0?(MONTHS.length===1?MONTHS[0]:'All '+MONTHS.length+' months'):F.m.slice().sort().map(function(i){return MONTHS[i];}).join(', ');
  $('mmBtn').classList.toggle('on',F.m.length>0);
  $('mgBtn').textContent = F.g.length===0?'All lead stages':F.g.length<=2?F.g.map(function(i){return A.stageLabel(dict.G[i]);}).join(', '):F.g.length+' stages';
  $('mgBtn').classList.toggle('on',F.g.length>0);

  var by=cmpBy();
  $('cmpBy').style.display=canCmp()?'':'none';
  $('cmpBy').querySelectorAll('button').forEach(function(b){
    b.setAttribute('aria-pressed', b.dataset.by===by?'true':'false');
    b.disabled = (b.dataset.by==='src'&&F.s.length<2)||(b.dataset.by==='month'&&F.m.length<2)||(b.dataset.by==='stage'&&F.g.length<2);
    b.style.opacity=b.disabled?.4:1;
  });
  document.querySelectorAll('#sections section').forEach(function(s){
    s.classList.toggle('open',!!OPEN[s.id]);
    var b=s.querySelector('.cmpbtn');
    if(b && !b.hasAttribute('disabled')){
      b.setAttribute('aria-pressed', cmpOn(s.id)?'true':'false');
      b.textContent = cmpOn(s.id)?'⇄ Comparing':'⇄ Compare';
    }
  });
  var anyClosed=Array.prototype.some.call(document.querySelectorAll('#sections section'),function(s){ return !OPEN[s.id]; });
  $('expandAll').textContent=anyClosed?'Expand all':'Collapse all';

  var bits=[F.m.length===0?(MONTHS.length?(MONTHS.length===1?MONTHS[0]:MONTHS[0]+'–'+MONTHS[MONTHS.length-1]):'No data'):F.m.slice().sort().map(function(i){return MONTHS[i];}).join(' + ')];
  if(F.s.length) bits.push(F.s.length===1?nm(dict.S,F.s[0]):F.s.length+' sources');
  else { var nOff=Object.keys(A.OFF_SRC).length; if(nOff) bits.push('main sources ('+nOff+' off by default)'); }
  if(F.g.length) bits.push(F.g.length===1?A.stageLabel(dict.G[F.g[0]]):F.g.length+' stages');
  if(F.w>=0) bits.push(nm(dict.W,F.w));
  if(F.c>=0) bits.push('Campaign: '+nm(dict.C,F.c));
  if(F.t>=0) bits.push(nm(dict.T,F.t));
  $('scope').textContent=bits.join('  ·  ');
}
function show(id,on){ var e=$(id); if(e) e.style.display=on?'':'none'; }

/* ---------- Overview ---------- */
function renderKPI(){
  var rows=A.coreRows(), s=A.stats(rows);
  var cmp=cmpOn('s-overview');
  show('ovCmpWrap',cmp); $('kpis').style.display=cmp?'none':'';
  if(cmp){ if(!stageFallback($('ovCmpTable'),$('ovCmpNote'))) compareTable($('ovCmpTable'),$('ovCmpNote'),metricSet); }
  else {
    $('ovCmpNote').innerHTML='';
    var items=[
      {lab:'Total leads',val:fm(s.n),sub:(F.m.length===1&&A.PARTIAL[F.m[0]])?A.PARTIAL[F.m[0]]:''},
      {lab:'Contacted',val:fm(s.eng),sub:pcs(s.eng,s.n)+' of leads'},
      {lab:'Potential leads',val:fm(s.pot),sub:pcs(s.pot,s.n)+' qualified → negotiation'},
      {lab:'Sales stage',val:fm(s.sales),sub:pcs(s.sales,s.n,2)+' of leads'},
      {lab:'Churned',val:fm(s.churn),sub:pcs(s.churn,s.n)+' churn rate — click to split by type',click:'churn'},
      {lab:'New',val:fm(s.nw),sub:pcs(s.nw,s.n)+' — stage “Lead”'},
      {lab:'Untouched',val:fm(s.unt),sub:pcs(s.unt,s.n)+' — stage “Not Connected”'}
    ];
    $('kpis').innerHTML=items.map(function(k){
      return '<div class="kpi'+(k.click?' click" data-go="'+k.click+'"':'"')+'><div class="lab">'+k.lab+'</div>'+
        '<div class="val">'+k.val+'</div>'+(k.sub?'<div class="sub2">'+k.sub+'</div>':'')+'</div>';
    }).join('');
    $('kpis').querySelectorAll('[data-go]').forEach(function(el){
      el.addEventListener('click',function(){
        OPEN['s-churn']=true; A.setChurnTypes(true); render();
        setTimeout(function(){ $('s-churn').scrollIntoView({behavior:'smooth',block:'start'}); },40);
      });
    });
  }
  var parts=Object.keys(A.PARTIAL).filter(function(k){ return F.m.length===0||F.m.indexOf(+k)>=0; });
  $('ovNote').textContent = parts.length ? parts.map(function(k){ return MONTHS[k]+': '+A.PARTIAL[k]; }).join(' · ') : '';
  return s;
}
function renderInsights(s){
  var rows=A.coreRows(), out=[];
  function top(ix,arr){ var m=A.sumBy(rows,ix),best=null;
    m.forEach(function(v,k){ if(k!==0&&(!best||v>best.v)) best={k:k,v:v}; });
    return best?{name:nm(arr,best.k),v:best.v}:null; }
  var ts=top(1,dict.S), tc=top(4,dict.C), tt=top(5,dict.T);
  if(ts&&F.s.length!==1) out.push({t:'info',h:'Biggest source',b:'<b>'+esc(ts.name)+'</b> brings '+fm(ts.v)+' leads — '+pcs(ts.v,s.n)+' of everything in view.'});
  if(tc) out.push({t:'info',h:'Biggest campaign',b:'<b>'+esc(tc.name)+'</b> contributed '+fm(tc.v)+' leads ('+pcs(tc.v,s.n)+').'});
  if(tt) out.push({t:'info',h:'Biggest state',b:'<b>'+esc(tt.name)+'</b> accounts for '+fm(tt.v)+' leads ('+pcs(tt.v,s.n)+').'});
  var pr=pc(s.pot,s.n);
  out.push({t:pr>8?'good':pr>3?'warn':'bad',h:'Potential bucket',b:'<b>'+fm(s.pot)+'</b> leads ('+pr.toFixed(1)+'%) are in Qualified Lead / Demo Scheduled / Demo Done / Negotiation.'});
  var cr=pc(s.churn,s.n);
  out.push({t:cr>60?'bad':cr>40?'warn':'good',h:'Churn',b:'<b>'+cr.toFixed(1)+'%</b> already churned ('+fm(s.churn)+' of '+fm(s.n)+').'+(cr>55?' The single biggest leak in the funnel.':'')});
  var sr=pc(s.sales,s.n);
  out.push({t:sr<1?'bad':sr<3?'warn':'good',h:'Sales stage',b:'<b>'+fm(s.sales)+'</b> leads ('+sr.toFixed(2)+'%) reached the sales stage.'});
  var untag=A.sumBy(rows,4).get(0)||0;
  if(pc(untag,s.n)>35) out.push({t:'warn',h:'Attribution gap',b:fm(untag)+' leads ('+pcs(untag,s.n)+') have <b>no campaign</b> recorded.'});
  $('insights').innerHTML=out.map(function(o){
    return '<div class="ins '+o.t+'"><span class="dot"></span><span><b>'+o.h+'.</b> '+o.b+'</span></div>';
  }).join('');
}

/* ---------- Source contribution ---------- */
function srcAgg(rows){
  var agg=new Map();
  rows.forEach(function(r){
    var k=r[1],o=agg.get(k); if(!o){o={n:0,churn:0,sales:0,eng:0,pot:0}; agg.set(k,o);}
    o.n+=r[7];
    if(A.isChurn[r[3]])o.churn+=r[7]; if(A.isSales(r[3]))o.sales+=r[7];
    if(A.isEng[r[3]])o.eng+=r[7]; if(A.isPot[r[3]])o.pot+=r[7];
  });
  var list=[]; agg.forEach(function(v,k){ list.push({k:k,name:nm(dict.S,k),o:v}); });
  list.sort(function(a,b){return b.o.n-a.o.n;});
  return list;
}
function renderSource(){
  var cmp=cmpOn('s-source');
  show('srcNormal',!cmp); show('srcCmp',cmp);
  if(cmp){
    if(cmpBy()==='src') compareTable($('srcCmpTable'),$('srcCmpNote'),metricSet);
    else compareDim($('srcCmpTable'),$('srcCmpNote'),1,dict.S,false,'Source',null);
    return;
  }
  $('srcCmpNote').innerHTML='';
  var rows=A.coreRows({s:true}), tot=A.total(rows), list=srcAgg(rows);
  A.hbar($('srcChart'),list.slice(0,12).map(function(d){
    return {label:d.name,value:d.o.n,pct:pc(d.o.n,tot),
      color:F.s.indexOf(d.k)>=0?col('--s2'):undefined,
      extra:'Potential '+fm(d.o.pot)+' ('+pcs(d.o.pot,d.o.n)+') · Sales stage '+fm(d.o.sales)+' · Churn '+pcs(d.o.churn,d.o.n)+' — click to select'};
  }),{onClick:function(it){ var f=list.find(function(d){return d.name===it.label;}); if(f) toggleSrc(f.k); }});
  var maxN=list.length?list[0].o.n:1;
  A.table($('srcTable'),
    [{t:'Source'},{t:'Leads',num:true},{t:'% share',num:true},{t:'',num:false},{t:'Contacted',num:true},{t:'Potential',num:true},{t:'Potential %',num:true},{t:'Sales stage',num:true},{t:'Sales %',num:true},{t:'Churn %',num:true}],
    list.map(function(d){ return {click:String(d.k),cells:[
      {v:d.name,h:'<span class="swatch" style="background:'+(F.s.indexOf(d.k)>=0?'var(--s2)':'var(--axis)')+'"></span>'+esc(d.name)},
      {v:d.o.n,h:fm(d.o.n)},{v:pc(d.o.n,tot),h:pc(d.o.n,tot).toFixed(1)+'%'},{v:d.o.n,h:A.bar(d.o.n,maxN)},
      {v:d.o.eng,h:fm(d.o.eng)},{v:d.o.pot,h:'<b>'+fm(d.o.pot)+'</b>'},
      {v:pc(d.o.pot,d.o.n),h:'<span class="'+(pc(d.o.pot,d.o.n)>8?'tag win':'')+'">'+pcs(d.o.pot,d.o.n)+'</span>'},
      {v:d.o.sales,h:fm(d.o.sales)},{v:pc(d.o.sales,d.o.n),h:pcs(d.o.sales,d.o.n,2)},
      {v:pc(d.o.churn,d.o.n),h:'<span class="'+(pc(d.o.churn,d.o.n)>70?'tag bad':'')+'">'+pcs(d.o.churn,d.o.n)+'</span>'}
    ]};}),{sort:{i:1,dir:-1},onRow:toggleSrc});
}

/* ---------- Workflow & stage ---------- */
function stageRowsFor(rows){
  var m=A.sumBy(rows,3), tot=A.total(rows), out=[];
  A.FUNNEL_ORDER.forEach(function(n){
    var gi=dict.G.indexOf(n); if(gi<0) return;
    out.push({key:n,label:A.stageLabel(n),value:m.get(gi)||0,fmt:fm});
  });
  var ct=0; A.CHURN_IDS.forEach(function(i){ ct+=m.get(i)||0; });
  out.push({key:'__churn',label:'Churned (all types)',value:ct,fmt:fm,invert:true});
  A.CHURN_NAMES.forEach(function(n){
    var gi=dict.G.indexOf(n); if(gi<0) return;
    out.push({key:n,label:'   ↳ '+A.stageLabel(n),value:m.get(gi)||0,fmt:fm,invert:true});
  });
  out.push({key:'__tot',label:'Total leads',value:tot,fmt:fm});
  return out;
}
function renderStage(){
  var cmp=cmpOn('s-stage');
  show('stgNormal',!cmp); show('stgCmp',cmp);
  if(cmp){ if(!stageFallback($('stgCmpTable'),$('stgCmpNote'))) compareTable($('stgCmpTable'),$('stgCmpNote'),stageRowsFor); return; }
  $('stgCmpNote').innerHTML='';
  var rows=A.coreRows(), tot=A.total(rows), m=A.sumBy(rows,3);
  var gcol={'new':'--s4','unt':'--s5','eng':'--s1','pot':'--s7','sales':'--s6','churn':'--s8','other':'--s3'};
  var maxV=0; m.forEach(function(v){ if(v>maxV)maxV=v; });
  var churnTot=0; A.CHURN_IDS.forEach(function(i){ churnTot+=m.get(i)||0; });
  maxV=Math.max(maxV,churnTot);
  var h='';
  A.FUNNEL_ORDER.forEach(function(name){
    var gi=dict.G.indexOf(name); if(gi<0) return;
    var v=m.get(gi)||0; if(!v) return;
    var c=col(gcol[A.grp(gi)]), w=maxV?Math.max(1.2,v/maxV*100):0;
    h+='<div class="fstep"><div class="fname">'+esc(A.stageLabel(name))+'</div>'+
       '<div class="fbar" style="width:'+w+'%;background:'+c+'">'+(w>13?fm(v):'')+'</div>'+
       '<div class="fmeta">'+(w<=13?fm(v)+' · ':'')+pc(v,tot).toFixed(1)+'% of leads</div></div>';
  });
  if(churnTot){
    var open=A.getChurnTypes(), w=maxV?Math.max(1.2,churnTot/maxV*100):0;
    h+='<div class="fstep head" id="churnHead"><div class="fname">'+(open?'▾':'▸')+' Churned (all types)</div>'+
       '<div class="fbar" style="width:'+w+'%;background:'+col('--s8')+'">'+(w>13?fm(churnTot):'')+'</div>'+
       '<div class="fmeta">'+(w<=13?fm(churnTot)+' · ':'')+pc(churnTot,tot).toFixed(1)+'% of leads</div></div>';
    if(open){
      A.CHURN_NAMES.forEach(function(n){
        var gi=dict.G.indexOf(n); if(gi<0) return;
        var v=m.get(gi)||0; if(!v) return;
        var w2=maxV?Math.max(1.2,v/maxV*100):0;
        h+='<div class="fstep sub"><div class="fname">'+esc(A.stageLabel(n))+'</div>'+
           '<div class="fbar" style="width:'+w2+'%;background:'+col('--s8')+';opacity:.62">'+(w2>13?fm(v):'')+'</div>'+
           '<div class="fmeta">'+(w2<=13?fm(v)+' · ':'')+pc(v,churnTot).toFixed(1)+'% of churn</div></div>';
      });
    }
  }
  $('funnel').innerHTML=h||'<div class="empty">No leads match these filters.</div>';
  var ch=$('churnHead');
  if(ch) ch.addEventListener('click',function(){ A.setChurnTypes(!A.getChurnTypes()); render(); });
  $('stgNote').innerHTML='Click the red <b>Churned</b> bar to split it by type.';

  var fl=[]; A.sumBy(rows,2).forEach(function(v,k){ fl.push({label:nm(dict.W,k),value:v,pct:pc(v,tot)}); });
  fl.sort(function(a,b){return b.value-a.value;});
  A.hbar($('flowChart'),fl,{rowH:22,labW:130});
  var rl=[]; A.sumBy(rows,6).forEach(function(v,k){ rl.push({label:nm(dict.R,k),value:v,pct:pc(v,tot)}); });
  rl.sort(function(a,b){return b.value-a.value;});
  A.hbar($('regChart'),rl,{rowH:22,labW:130});
}

/* ---------- Potential ---------- */
function potRowsFor(rows){
  var m=A.sumBy(rows,3), tot=A.total(rows), out=[], pt=0;
  A.POTENTIAL_IDS.forEach(function(i){ pt+=m.get(i)||0; });
  A.POTENTIAL_NAMES.forEach(function(n){
    var gi=dict.G.indexOf(n); if(gi<0) return;
    out.push({key:n,label:A.stageLabel(n),value:m.get(gi)||0,fmt:fm});
  });
  out.push({key:'__tot',label:'Bucket total',value:pt,fmt:fm});
  out.push({key:'__pct',label:'Bucket % of leads',value:pc(pt,tot),fmt:function(v){return v.toFixed(1)+'%';}});
  return out;
}
function renderPotential(){
  var cmp=cmpOn('s-potential');
  show('potNormal',!cmp); show('potCmp',cmp);
  if(cmp){ if(!stageFallback($('potCmpTable'),$('potCmpNote'))) compareTable($('potCmpTable'),$('potCmpNote'),potRowsFor); return; }
  $('potCmpNote').innerHTML='';
  var rows=A.coreRows(), tot=A.total(rows), m=A.sumBy(rows,3), potTot=0;
  A.POTENTIAL_IDS.forEach(function(i){ potTot+=m.get(i)||0; });
  $('potNote').innerHTML='Qualified Lead · Demo Scheduled · Demo Done · Negotiation. <b>'+fm(potTot)+'</b> of '+fm(tot)+' leads ('+pcs(potTot,tot)+').';
  var order=A.POTENTIAL_NAMES;
  $('potKpis').innerHTML=order.map(function(n){
    var gi=dict.G.indexOf(n), v=gi<0?0:(m.get(gi)||0);
    return '<div class="kpi"><div class="lab">'+esc(A.stageLabel(n))+'</div><div class="val">'+fm(v)+'</div>'+
      '<div class="sub2">'+pcs(v,potTot)+' of bucket · '+pcs(v,tot)+' of leads</div></div>';
  }).join('')+'<div class="kpi" style="border-color:var(--s7)"><div class="lab">Bucket total</div>'+
    '<div class="val" style="color:var(--s7)">'+fm(potTot)+'</div><div class="sub2">'+pcs(potTot,tot)+' of leads in view</div></div>';
  A.hbar($('potChart'),order.map(function(n){
    var gi=dict.G.indexOf(n), v=gi<0?0:(m.get(gi)||0);
    return {label:A.stageLabel(n),value:v,pct:pc(v,potTot),color:col('--s7'),extra:pcs(v,tot)+' of all leads in view'};
  }).filter(function(d){return d.value>0;}),{rowH:26,labW:150});

  function breakdown(elId,dimIdx,dictArr,skipBlank,firstCol,clickable){
    var agg=new Map();
    rows.forEach(function(r){
      var k=r[dimIdx],o=agg.get(k); if(!o){o={n:0,pot:0,st:{}}; agg.set(k,o);}
      o.n+=r[7];
      if(A.isPot[r[3]]){ o.pot+=r[7]; o.st[r[3]]=(o.st[r[3]]||0)+r[7]; }
    });
    var list=[]; agg.forEach(function(v,k){ if(skipBlank&&k===0) return; list.push({k:k,name:nm(dictArr,k),o:v}); });
    var cols=[{t:firstCol},{t:'Leads',num:true},{t:'Potential',num:true},{t:'% of own leads',num:true},{t:'% of bucket',num:true}];
    order.forEach(function(n){ if(dict.G.indexOf(n)>=0) cols.push({t:A.stageLabel(n),num:true}); });
    A.table($(elId),cols,list.map(function(d){
      var cells=[{v:d.name},{v:d.o.n,h:fm(d.o.n)},{v:d.o.pot,h:'<b>'+fm(d.o.pot)+'</b>'},
        {v:pc(d.o.pot,d.o.n),h:'<span class="'+(pc(d.o.pot,d.o.n)>8?'tag win':pc(d.o.pot,d.o.n)<2?'tag bad':'')+'">'+pcs(d.o.pot,d.o.n)+'</span>'},
        {v:pc(d.o.pot,potTot),h:pcs(d.o.pot,potTot)}];
      order.forEach(function(n){ var gi=dict.G.indexOf(n); if(gi<0) return; cells.push({v:d.o.st[gi]||0,h:fm(d.o.st[gi]||0)}); });
      return {click:String(d.k),cells:cells};
    }),{sort:{i:2,dir:-1},onRow:clickable?toggleSrc:null});
  }
  breakdown('potSrcTable',1,dict.S,false,'Source',true);
  breakdown('potCampTable',4,dict.C,true,'Campaign',false);
  breakdown('potStateTable',5,dict.T,true,'State',false);
}

/* ---------- Sales stage ---------- */
function salesRowsFor(rows){
  var s=A.stats(rows);
  return [
    {key:'sales',label:'Sales stage',value:s.sales,fmt:fm},
    {key:'pct',  label:'Sales stage % of leads',value:pc(s.sales,s.n),fmt:function(v){return v.toFixed(2)+'%';}},
    {key:'pot',  label:'Potential leads',value:s.pot,fmt:fm},
    {key:'p2s',  label:'Potential → Sales stage',value:pc(s.sales,s.pot+s.sales),fmt:function(v){return v.toFixed(1)+'%';}},
    {key:'n',    label:'Leads',value:s.n,fmt:fm}
  ];
}
function renderSales(){
  var cmp=cmpOn('s-sales');
  show('salNormal',!cmp); show('salCmp',cmp);
  if(cmp){ if(!stageFallback($('salCmpTable'),$('salCmpNote'))) compareTable($('salCmpTable'),$('salCmpNote'),salesRowsFor); return; }
  $('salCmpNote').innerHTML='';
  var rows=A.coreRows(), tot=A.total(rows), s=A.stats(rows);
  $('salesKpis').innerHTML=
    '<div class="kpi"><div class="lab">Sales stage</div><div class="val" style="color:var(--s6)">'+fm(s.sales)+'</div><div class="sub2">'+pcs(s.sales,tot,2)+' of leads in view</div></div>'+
    '<div class="kpi"><div class="lab">Potential leads</div><div class="val" style="color:var(--s7)">'+fm(s.pot)+'</div><div class="sub2">'+pcs(s.pot,tot)+' of leads in view</div></div>'+
    '<div class="kpi"><div class="lab">Potential → Sales stage</div><div class="val">'+pcs(s.sales,s.pot+s.sales)+'</div><div class="sub2">of everything past demo</div></div>'+
    '<div class="kpi"><div class="lab">Leads per sale</div><div class="val">'+(s.sales?Math.round(tot/s.sales):'–')+'</div><div class="sub2">leads needed to reach one sale</div></div>';
  var list=srcAgg(rows);
  A.table($('salesTable'),
    [{t:'Source'},{t:'Leads',num:true},{t:'Potential',num:true},{t:'Sales stage',num:true},{t:'Sales %',num:true},{t:'Churn %',num:true}],
    list.map(function(d){ return {click:String(d.k),cells:[
      {v:d.name},{v:d.o.n,h:fm(d.o.n)},{v:d.o.pot,h:fm(d.o.pot)},
      {v:d.o.sales,h:'<b>'+fm(d.o.sales)+'</b>'},{v:pc(d.o.sales,d.o.n),h:pcs(d.o.sales,d.o.n,2)},
      {v:pc(d.o.churn,d.o.n),h:pcs(d.o.churn,d.o.n)}
    ]};}),{sort:{i:3,dir:-1},onRow:toggleSrc});
}

/* ---------- Campaigns ---------- */
function renderCampaign(){
  var cmp=cmpOn('s-campaign');
  show('campNormal',!cmp); show('campCmp',cmp);
  if(cmp){ compareDim($('campCmpTable'),$('campCmpNote'),4,dict.C,true,'Campaign',15); return; }
  $('campCmpNote').innerHTML='';
  var rows=A.coreRows({c:true}), tot=A.total(rows), agg=new Map();
  rows.forEach(function(r){
    var k=r[4],o=agg.get(k); if(!o){o={n:0,churn:0,sales:0,pot:0}; agg.set(k,o);}
    o.n+=r[7]; if(A.isChurn[r[3]])o.churn+=r[7]; if(A.isSales(r[3]))o.sales+=r[7]; if(A.isPot[r[3]])o.pot+=r[7];
  });
  var list=[]; agg.forEach(function(v,k){ if(k===0) return; list.push({k:k,name:nm(dict.C,k),o:v}); });
  list.sort(function(a,b){return b.o.n-a.o.n;});
  var tagged=list.reduce(function(a,b){return a+b.o.n;},0), untag=(agg.get(0)||{n:0}).n;
  $('campNote').innerHTML=list.length
    ? 'Top campaign: <b>'+esc(list[0].name)+'</b>, '+fm(list[0].o.n)+' leads ('+pcs(list[0].o.n,tagged)+' of tagged). '+fm(untag)+' leads ('+pcs(untag,tot)+') have no campaign tag.'
    : 'No campaign-tagged leads in this selection.';
  A.hbar($('campChart'),list.slice(0,12).map(function(d){
    return {label:d.name,value:d.o.n,pct:pc(d.o.n,tagged),
      extra:'Potential '+fm(d.o.pot)+' · Sales stage '+fm(d.o.sales)+' · Churn '+pcs(d.o.churn,d.o.n)};
  }),{labW:185,onClick:function(it){ var f=list.find(function(d){return d.name===it.label;}); if(f){F.c=(F.c===f.k?-1:f.k); render();} }});
  var maxN=list.length?list[0].o.n:1;
  A.table($('campTable'),
    [{t:'Campaign'},{t:'Leads',num:true},{t:'% of tagged',num:true},{t:'',num:false},{t:'Potential',num:true},{t:'Sales stage',num:true},{t:'Churn %',num:true}],
    list.map(function(d){ return {click:String(d.k),cells:[
      {v:d.name},{v:d.o.n,h:fm(d.o.n)},{v:pc(d.o.n,tagged),h:pc(d.o.n,tagged).toFixed(1)+'%'},
      {v:d.o.n,h:A.bar(d.o.n,maxN,'var(--s2)')},
      {v:d.o.pot,h:fm(d.o.pot)},{v:d.o.sales,h:fm(d.o.sales)},{v:pc(d.o.churn,d.o.n),h:pcs(d.o.churn,d.o.n)}
    ]};}),{sort:{i:1,dir:-1},onRow:function(k){ k=+k; F.c=(F.c===k?-1:k); render(); }});
}

/* ---------- Geography ---------- */
function renderGeo(){
  var cmp=cmpOn('s-geo');
  show('geoNormal',!cmp); show('geoCmp',cmp);
  if(cmp){ compareDim($('geoCmpTable'),$('geoCmpNote'),5,dict.T,true,'State',15); return; }
  $('geoCmpNote').innerHTML='';
  var rows=A.coreRows({t:true}), agg=new Map();
  rows.forEach(function(r){
    var k=r[5],o=agg.get(k); if(!o){o={n:0,churn:0,sales:0,pot:0}; agg.set(k,o);}
    o.n+=r[7]; if(A.isChurn[r[3]])o.churn+=r[7]; if(A.isSales(r[3]))o.sales+=r[7]; if(A.isPot[r[3]])o.pot+=r[7];
  });
  var list=[]; agg.forEach(function(v,k){ if(k===0) return; list.push({k:k,name:nm(dict.T,k),o:v}); });
  list.sort(function(a,b){return b.o.n-a.o.n;});
  var known=list.reduce(function(a,b){return a+b.o.n;},0);
  $('geoNote').innerHTML=list.length?'Top state: <b>'+esc(list[0].name)+'</b> — '+fm(list[0].o.n)+' leads, '+pcs(list[0].o.n,known)+' of leads with a state.':'';
  A.hbar($('stateChart'),list.slice(0,12).map(function(d){
    return {label:d.name,value:d.o.n,pct:pc(d.o.n,known),extra:'Potential '+fm(d.o.pot)+' · Sales stage '+fm(d.o.sales)+' · Churn '+pcs(d.o.churn,d.o.n)};
  }),{labW:140,onClick:function(it){ var f=list.find(function(d){return d.name===it.label;}); if(f){F.t=(F.t===f.k?-1:f.k); render();} }});
  var maxN=list.length?list[0].o.n:1;
  A.table($('stateTable'),
    [{t:'State'},{t:'Leads',num:true},{t:'% share',num:true},{t:'',num:false},{t:'Potential',num:true},{t:'Sales stage',num:true},{t:'Churn %',num:true}],
    list.map(function(d){ return {click:String(d.k),cells:[
      {v:d.name},{v:d.o.n,h:fm(d.o.n)},{v:pc(d.o.n,known),h:pc(d.o.n,known).toFixed(1)+'%'},
      {v:d.o.n,h:A.bar(d.o.n,maxN,'var(--s3)')},
      {v:d.o.pot,h:fm(d.o.pot)},{v:d.o.sales,h:fm(d.o.sales)},{v:pc(d.o.churn,d.o.n),h:pcs(d.o.churn,d.o.n)}
    ]};}),{sort:{i:1,dir:-1},onRow:function(k){ k=+k; F.t=(F.t===k?-1:k); render(); }});

  var crows=A.secRows(A.CITY,{m:0,s:1,g:2}), ct=new Map(), ctot=0;
  crows.forEach(function(r){ ct.set(r[3],(ct.get(r[3])||0)+r[4]); ctot+=r[4]; });
  var cl=[]; ct.forEach(function(v,k){ if(k===0) return; cl.push({name:nm(dict.Y,k),n:v}); });
  cl.sort(function(a,b){return b.n-a.n;});
  var cmax=cl.length?cl[0].n:1;
  $('cityNote').innerHTML=A.secCaveat();
  A.table($('cityTable'),[{t:'City'},{t:'Leads',num:true},{t:'% share',num:true},{t:'',num:false}],
    cl.map(function(d){ return {cells:[{v:d.name},{v:d.n,h:fm(d.n)},{v:pc(d.n,ctot),h:pc(d.n,ctot).toFixed(1)+'%'},{v:d.n,h:A.bar(d.n,cmax,'var(--s7)')}]};}),
    {sort:{i:1,dir:-1}});
}

/* ---------- Churn ---------- */
function churnRowsFor(rows){
  var m=A.sumBy(rows,3), tot=A.total(rows), ct=0;
  A.CHURN_IDS.forEach(function(i){ ct+=m.get(i)||0; });
  var out=[{key:'__all',label:'Churned (all types)',value:ct,fmt:fm,invert:true},
           {key:'__pct',label:'Churn %',value:pc(ct,tot),fmt:function(v){return v.toFixed(1)+'%';},invert:true}];
  A.CHURN_NAMES.forEach(function(n){
    var gi=dict.G.indexOf(n); if(gi<0) return;
    out.push({key:n,label:'   ↳ '+A.stageLabel(n),value:m.get(gi)||0,fmt:fm,invert:true});
  });
  return out;
}
function renderChurn(){
  var cmp=cmpOn('s-churn');
  show('chNormal',!cmp); show('chCmp',cmp);
  if(cmp){ if(!stageFallback($('chCmpTable'),$('chCmpNote'))) compareTable($('chCmpTable'),$('chCmpNote'),churnRowsFor); return; }
  $('chCmpNote').innerHTML='';
  var rows=A.coreRows(), tot=A.total(rows), m=A.sumBy(rows,3), churnTot=0;
  A.CHURN_IDS.forEach(function(i){ churnTot+=m.get(i)||0; });
  var open=A.getChurnTypes();
  $('churnNote').innerHTML='<b>'+fm(churnTot)+'</b> churned · <b>'+pcs(churnTot,tot)+'</b> churn rate. Click the tile to split by type.';
  $('churnKpis').innerHTML=
    '<div class="kpi click" id="churnTileA"><div class="lab">Churned</div><div class="val" style="color:var(--s8)">'+fm(churnTot)+'</div>'+
      '<div class="sub2">'+(open?'▾ hide types':'▸ click to show all churn types')+'</div></div>'+
    '<div class="kpi click" id="churnTileB"><div class="lab">Churn %</div><div class="val" style="color:var(--s8)">'+pcs(churnTot,tot)+'</div>'+
      '<div class="sub2">of '+fm(tot)+' leads in view</div></div>'+
    '<div class="kpi"><div class="lab">Not churned</div><div class="val">'+fm(tot-churnTot)+'</div>'+
      '<div class="sub2">'+pcs(tot-churnTot,tot)+' still alive</div></div>';
  ['churnTileA','churnTileB'].forEach(function(id){
    var e=$(id); if(e) e.addEventListener('click',function(){ A.setChurnTypes(!A.getChurnTypes()); render(); });
  });
  show('churnTypes',open);
  if(!open) return;
  var items=A.CHURN_IDS.map(function(i){
    return {label:A.CHURN_LABEL[dict.G[i]]||dict.G[i],value:m.get(i)||0,pct:pc(m.get(i)||0,churnTot),
      extra:pcs(m.get(i)||0,tot)+' of all leads in view',color:col('--s8'),gi:i};
  }).filter(function(d){return d.value>0;}).sort(function(a,b){return b.value-a.value;});
  A.hbar($('churnChart'),items,{labW:170,rowH:26});
  var agg=new Map();
  rows.forEach(function(r){
    var k=r[1],o=agg.get(k); if(!o){o={n:0,c:{}}; agg.set(k,o);}
    o.n+=r[7]; if(A.isChurn[r[3]]) o.c[r[3]]=(o.c[r[3]]||0)+r[7];
  });
  var list=[]; agg.forEach(function(v,k){
    var c=0; for(var g in v.c) c+=v.c[g];
    list.push({k:k,name:nm(dict.S,k),n:v.n,ct:c,c:v.c});
  });
  var cols=[{t:'Source'},{t:'Leads',num:true},{t:'Churned',num:true},{t:'Churn %',num:true}];
  items.forEach(function(it){ cols.push({t:it.label,num:true}); });
  A.table($('churnTable'),cols,list.map(function(d){
    var cells=[{v:d.name},{v:d.n,h:fm(d.n)},{v:d.ct,h:fm(d.ct)},
      {v:pc(d.ct,d.n),h:'<span class="'+(pc(d.ct,d.n)>70?'tag bad':pc(d.ct,d.n)<40?'tag win':'')+'">'+pcs(d.ct,d.n)+'</span>'}];
    items.forEach(function(it){ cells.push({v:d.c[it.gi]||0,h:fm(d.c[it.gi]||0)}); });
    return {click:String(d.k),cells:cells};
  }),{sort:{i:1,dir:-1},onRow:toggleSrc});
}

/* ---------- Daily trend ---------- */
function renderTrend(){
  var rows=A.secRows(A.DAILY,{s:1,g:2}), byDay=new Map();
  rows.forEach(function(r){
    var d=dict.D[r[0]]; if(!d) return;
    if(!A.monOK(A.monthIndexOfDate(d))) return;
    var o=byDay.get(d); if(!o){o={date:d,sales:0,pot:0,eng:0,nw:0,unt:0,churn:0}; byDay.set(d,o);}
    var g=A.grp(r[2]); if(o[g]!==undefined) o[g]+=r[3];
  });
  var days=Array.from(byDay.values()).sort(function(a,b){return a.date<b.date?-1:1;});
  days.forEach(function(d){
    d.label=d.date.slice(8,10);
    d.full=new Date(d.date+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
  });
  $('trendNote').innerHTML=A.secCaveat();
  A.stackCol($('trendChart'),days,['sales','pot','eng','nw','unt','churn'],
    [col('--s6'),col('--s7'),col('--s1'),col('--s4'),col('--s5'),col('--s8')]);
}

/* ---------- Month comparison ---------- */
function renderMoM(){
  var rows=A.coreRows({m:true});
  var per=MONTHS.map(function(){ return {n:0,churn:0,sales:0,eng:0,pot:0,nw:0,unt:0}; });
  while(per.length<3) per.push({n:0,churn:0,sales:0,eng:0,pot:0,nw:0,unt:0});
  rows.forEach(function(r){
    var o=per[r[0]]; if(!o) return; o.n+=r[7];
    if(A.isChurn[r[3]])o.churn+=r[7]; else if(A.isSales(r[3]))o.sales+=r[7];
    else if(A.isPot[r[3]])o.pot+=r[7]; else if(A.isEng[r[3]])o.eng+=r[7];
    else if(A.isNew[r[3]])o.nw+=r[7]; else if(A.isUnt[r[3]])o.unt+=r[7];
  });
  if(CMP.a>=MONTHS.length) CMP.a=0;
  if(CMP.b>=MONTHS.length) CMP.b=Math.max(0,MONTHS.length-1);
  var blank={n:0,churn:0,sales:0,eng:0,pot:0,nw:0,unt:0};
  var a=per[CMP.a]||blank, b=per[CMP.b]||blank, A_=MONTHS[CMP.a]||'—', B_=MONTHS[CMP.b]||'—';
  var P=function(v){return v.toFixed(1)+'%';};
  var metrics=[
    {t:'Total leads',f:function(o){return o.n;},fmt:fm},
    {t:'Contacted',f:function(o){return o.eng;},fmt:fm},
    {t:'Potential leads',f:function(o){return o.pot;},fmt:fm},
    {t:'Potential %',f:function(o){return pc(o.pot,o.n);},fmt:P},
    {t:'Sales stage',f:function(o){return o.sales;},fmt:fm},
    {t:'Sales stage %',f:function(o){return pc(o.sales,o.n);},fmt:function(v){return v.toFixed(2)+'%';}},
    {t:'Churned',f:function(o){return o.churn;},fmt:fm,invert:true},
    {t:'Churn %',f:function(o){return pc(o.churn,o.n);},fmt:P,invert:true},
    {t:'New (Lead)',f:function(o){return o.nw;},fmt:fm},
    {t:'Untouched (Not Connected)',f:function(o){return o.unt;},fmt:fm}
  ];
  A.table($('momTable'),
    [{t:'Metric'},{t:A_,num:true},{t:B_,num:true},{t:'Change',num:true},{t:'Difference',num:true}],
    metrics.map(function(mt,mi){
      var x=mt.f(a),y=mt.f(b),diff=y-x;
      return {cells:[{v:mi,h:esc(mt.t)},{v:x,h:mt.fmt(x)},{v:y,h:mt.fmt(y)},
        {v:x?(y-x)/x:0,h:A.delta(y,x,mt.invert)},
        {v:diff,h:'<span class="'+(Math.abs(diff)<1e-9?'muted':((mt.invert?diff<0:diff>0)?'up-txt':'dn-txt'))+'">'+(diff>0?'+':'')+mt.fmt(diff)+'</span>'}]};
    }),{sort:{i:0,dir:1}});

  var ins=[]; function d(x,y){ return y?(x-y)/y*100:0; }
  if(a.n&&b.n){
    var dv=d(b.n,a.n);
    ins.push({t:dv>=0?'good':'bad',h:'Lead volume',b:B_+' delivered <b>'+fm(b.n)+'</b> leads vs '+fm(a.n)+' in '+A_+' — '+(dv>=0?'up ':'down ')+'<b>'+Math.abs(dv).toFixed(1)+'%</b>.'});
    var ca=pc(a.churn,a.n),cb=pc(b.churn,b.n);
    ins.push({t:cb<=ca?'good':'bad',h:'Churn rate',b:'<b>'+ca.toFixed(1)+'%</b> → <b>'+cb.toFixed(1)+'%</b>, '+(cb<=ca?'an improvement of ':'a worsening of ')+Math.abs(cb-ca).toFixed(1)+' points.'});
    var pa=pc(a.pot,a.n),pb=pc(b.pot,b.n);
    ins.push({t:pb>=pa?'good':'bad',h:'Potential bucket',b:'<b>'+fm(a.pot)+'</b> ('+pa.toFixed(1)+'%) → <b>'+fm(b.pot)+'</b> ('+pb.toFixed(1)+'%).'});
    var sa=pc(a.sales,a.n),sb=pc(b.sales,b.n);
    ins.push({t:sb>=sa?'good':'bad',h:'Sales stage',b:'<b>'+fm(a.sales)+'</b> ('+sa.toFixed(2)+'%) → <b>'+fm(b.sales)+'</b> ('+sb.toFixed(2)+'%).'});
  }
  var bySrc=new Map();
  rows.forEach(function(r){ var o=bySrc.get(r[1]); if(!o){o=new Array(MONTHS.length).fill(0); bySrc.set(r[1],o);} o[r[0]]+=r[7]; });
  var movers=[]; bySrc.forEach(function(v,k){ if(v[CMP.a]+v[CMP.b]<30) return; movers.push({name:nm(dict.S,k),a:v[CMP.a],b:v[CMP.b],d:d(v[CMP.b],v[CMP.a])}); });
  movers.sort(function(x,y){return y.d-x.d;});
  if(movers.length){
    var up=movers[0],dn=movers[movers.length-1];
    if(up.d>1) ins.push({t:'good',h:'Biggest gain',b:'<b>'+esc(up.name)+'</b> grew '+up.d.toFixed(0)+'% ('+fm(up.a)+' → '+fm(up.b)+').'});
    if(dn.d<-1) ins.push({t:'bad',h:'Biggest drop',b:'<b>'+esc(dn.name)+'</b> fell '+Math.abs(dn.d).toFixed(0)+'% ('+fm(dn.a)+' → '+fm(dn.b)+').'});
  }
  [CMP.a,CMP.b].forEach(function(k){
    if(A.PARTIAL[k]) ins.push({t:'warn',h:MONTHS[k]+' is partial',b:A.PARTIAL[k]+' — only '+fm(per[k].n)+' leads loaded, so this is not like-for-like.'});
  });
  $('momInsights').innerHTML=ins.map(function(o){
    return '<div class="ins '+o.t+'"><span class="dot"></span><span><b>'+o.h+'.</b> '+o.b+'</span></div>';
  }).join('');

  function monthTable(elId,dimIdx,dictArr,skipBlank,firstCol,clickable){
    var m=new Map();
    rows.forEach(function(r){ var k=r[dimIdx],o=m.get(k); if(!o){o=new Array(MONTHS.length).fill(0); m.set(k,o);} o[r[0]]+=r[7]; });
    var list=[]; m.forEach(function(v,k){ if(skipBlank&&k===0) return; list.push({k:k,name:nm(dictArr,k),v:v}); });
    A.table($(elId),[{t:firstCol},{t:A_,num:true},{t:B_,num:true},{t:'Change',num:true},{t:'Diff',num:true}],
      list.map(function(d2){
        var x=d2.v[CMP.a],y=d2.v[CMP.b];
        return {click:String(d2.k),cells:[
          {v:d2.name},{v:x,h:fm(x)},{v:y,h:fm(y)},
          {v:x?(y-x)/x:(y?9e9:0),h:A.delta(y,x)},
          {v:y-x,h:'<span class="'+(y-x>0?'up-txt':y-x<0?'dn-txt':'muted')+'">'+(y-x>0?'+':'')+fm(y-x)+'</span>'}
        ]};}),{sort:{i:1,dir:-1},onRow:clickable?toggleSrc:null});
  }
  monthTable('momSrcTable',1,dict.S,false,'Source',true);
  monthTable('momCampTable',4,dict.C,true,'Campaign',false);
  monthTable('momStageTable',3,dict.G.map(function(g){return A.stageLabel(g);}),true,'Lead stage',false);
}

/* ---------- Owners ---------- */
function renderOwners(){
  var cmp=cmpOn('s-team');
  show('ownNormal',!cmp); show('ownCmp',cmp);
  if(cmp){
    var mbs=members(), base=A.secRows(A.OWN,{m:0,s:1,g:2});
    var tot=new Map(); base.forEach(function(r){ tot.set(r[3],(tot.get(r[3])||0)+r[4]); });
    var keys=Array.from(tot.keys()).sort(function(a,b){return tot.get(b)-tot.get(a);});
    var per=mbs.map(function(mb){
      var m=new Map();
      base.filter(function(r){ var b=cmpBy(); return b==='src'? r[1]===mb.key : b==='stage'? r[2]===mb.key : r[0]===mb.key; })
          .forEach(function(r){ m.set(r[3],(m.get(r[3])||0)+r[4]); });
      return m;
    });
    var cols=[{t:'Lead owner'}].concat(mbs.map(function(m){return {t:m.name,num:true};})).concat([{t:'Total',num:true}]);
    A.table($('ownCmpTable'),cols,keys.map(function(k){
      var vals=per.map(function(p){return p.get(k)||0;});
      var best=Math.max.apply(null,vals),worst=Math.min.apply(null,vals);
      var cells=[{v:nm(dict.O,k)}];
      vals.forEach(function(v){
        var cls=vals.length>1&&best!==worst?(v===best?'tag win':(v===worst?'tag bad':'')):'';
        cells.push({v:v,h:cls?'<span class="'+cls+'">'+fm(v)+'</span>':fm(v)});
      });
      cells.push({v:tot.get(k)||0,h:'<b>'+fm(tot.get(k)||0)+'</b>'});
      return {cells:cells};
    }),{sort:{i:cols.length-1,dir:-1}});
    $('ownCmpNote').innerHTML='<div class="cmpnote">Leads per owner across '+mbs.length+' '+cmpWord()+'. Not filtered by campaign / state / workflow.</div>';
    return;
  }
  $('ownCmpNote').innerHTML='';
  var rows=A.secRows(A.OWN,{m:0,s:1,g:2}), agg=new Map();
  rows.forEach(function(r){
    var k=r[3],o=agg.get(k); if(!o){o={n:0,churn:0,sales:0,eng:0,pot:0}; agg.set(k,o);}
    o.n+=r[4];
    if(A.isChurn[r[2]])o.churn+=r[4]; if(A.isSales(r[2]))o.sales+=r[4];
    if(A.isEng[r[2]])o.eng+=r[4]; if(A.isPot[r[2]])o.pot+=r[4];
  });
  var list=[]; agg.forEach(function(v,k){ list.push({name:nm(dict.O,k),o:v}); });
  var maxN=Math.max.apply(null,list.map(function(d){return d.o.n;}).concat([1]));
  $('ownNote').innerHTML=A.secCaveat();
  A.table($('ownTable'),
    [{t:'Lead owner'},{t:'Leads',num:true},{t:'',num:false},{t:'Contacted',num:true},{t:'Potential',num:true},{t:'Sales stage',num:true},{t:'Sales %',num:true},{t:'Churn %',num:true}],
    list.map(function(d){ return {cells:[
      {v:d.name},{v:d.o.n,h:fm(d.o.n)},{v:d.o.n,h:A.bar(d.o.n,maxN,'var(--s3)')},
      {v:d.o.eng,h:fm(d.o.eng)},{v:d.o.pot,h:'<b>'+fm(d.o.pot)+'</b>'},{v:d.o.sales,h:fm(d.o.sales)},
      {v:pc(d.o.sales,d.o.n),h:pcs(d.o.sales,d.o.n,2)},
      {v:pc(d.o.churn,d.o.n),h:'<span class="'+(pc(d.o.churn,d.o.n)>75?'tag bad':'')+'">'+pcs(d.o.churn,d.o.n)+'</span>'}
    ]};}),{sort:{i:1,dir:-1}});
}

/* ---------- master ---------- */
function render(){
  syncControls();
  var empty = A.CORE.length===0;
  var eb=$('emptyBanner');
  if(eb) eb.style.display = empty? '' : 'none';
  document.getElementById('sections').classList.toggle('isempty', empty);
  var s=renderKPI();
  renderInsights(s);
  if(OPEN['s-source'])    renderSource();
  if(OPEN['s-stage'])     renderStage();
  if(OPEN['s-potential']) renderPotential();
  if(OPEN['s-sales'])     renderSales();
  if(OPEN['s-campaign'])  renderCampaign();
  if(OPEN['s-geo'])       renderGeo();
  if(OPEN['s-churn'])     renderChurn();
  if(OPEN['s-trend'])     renderTrend();
  if(OPEN['s-mom'])       renderMoM();
  if(OPEN['s-team'])      renderOwners();
}
window.__render=render;

buildFilters();
['fFlow:w','fCamp:c','fState:t'].forEach(function(p){
  var q=p.split(':');
  $(q[0]).addEventListener('change',function(){ F[q[1]]=+this.value; render(); });
});
$('resetBtn').addEventListener('click',function(){
  F.m.length=0; F.s.length=0; F.g.length=0; F.w=-1; F.c=-1; F.t=-1;
  Object.keys(SECCMP).forEach(function(k){ delete SECCMP[k]; });
  render();
});
$('themeBtn').addEventListener('click',function(){
  var d=document.documentElement.getAttribute('data-theme')==='dark';
  document.documentElement.setAttribute('data-theme',d?'light':'dark');
  this.textContent=d?'Dark':'Light';
  render();
});
var rt; addEventListener('resize',function(){ clearTimeout(rt); rt=setTimeout(render,180); });
(function(){ var t=0; A.CORE.forEach(function(r){ t+=r[7]; });
  $('footStats').textContent=' '+t.toLocaleString('en-IN')+' leads loaded.'; })();
render();
})();
