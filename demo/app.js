const ASSET={'104':'Hospitality','103':'Pavilion','102':'Offices','101':'Residence'};
const PROJ=['104','103','102','101'];
const LABEL={'C':'Code C — Revise & resubmit','D':'Code D — Rejected','Submitted':'Submitted — awaiting review','Under review':'Under review'};
const BICLBL={'Contractor':'BIC: Contractor','Reviewer':'BIC: Reviewer','On hold':'On hold','Unclear':'No owner in log'};
const BICORD={'Contractor':0,'Reviewer':1,'On hold':2,'Unclear':3};
const dnum=(r)=>{const a=r.days_since_ea!=null?r.days_since_ea:r.days_since_blcc;return a==null?null:+a;};

const QF=['ref','trn','supplier','description','material','consultant_comments','blcc_remarks','sheet'];
function filt(rs,anyKind){const P=dash.params(),p=P.project||'',k=anyKind?'':(P.kind||''),q=(P.q||'').toLowerCase();
  return rs.filter(r=>(!p||r.project===p)&&(!k||r.kind===k)&&(!q||QF.some(f=>String(r[f]||'').toLowerCase().includes(q))||(SLBL[r.group]||r.group||'').toLowerCase().includes(q)||String(r.status||'').toLowerCase().includes(q)||String(r.compliance_cell||'').toLowerCase().includes(q)||String(r.bic||'').toLowerCase().includes(q)));}
const SLBL={'WT':'WT withdrawn','B':'Code B approved with comments','C':'Code C revise and resubmit','D':'Code D rejected','Submitted':'Submitted','Under review':'UR under review','To submit':'To submit','Superseded':'Superseded','On hold':'On hold'};
function tally(rs){const n=(f)=>rs.filter(f).length;return {pending:rs.length,blcc:n(r=>r.bic==='Contractor'),elegancia:n(r=>r.bic==='Reviewer'),on_hold:n(r=>r.bic==='On hold'),unclear:n(r=>r.bic==='Unclear'),other:n(r=>r.bic==='On hold'||r.bic==='Unclear'),c:n(r=>r.group==='C'),d:n(r=>r.group==='D'),submitted:n(r=>r.group==='Submitted'),under_review:n(r=>r.group==='Under review')};}

dash.calc('totals',{title:'Totals',description:'Pending submittals by ball in court and by code.',inputs:['submittals'],fn:(all)=>{
  const submittals=filt(all);const P=submittals.filter(r=>+r.pending===1);
  return [Object.assign(tally(P),{other:submittals.filter(r=>r.group==='On hold').length,to_submit:submittals.filter(r=>r.group==='To submit').length,withdrawn:submittals.filter(r=>r.group==='WT').length,not_pending:submittals.length-P.length,total:submittals.length,as_of:all.length?all[0].as_of:''})];
}});

dash.calc('by_asset',{title:'Pending by asset',description:'Pending submittals per asset, split by ball in court and by code.',inputs:['submittals'],fn:(submittals)=>{
  const P=submittals.filter(r=>+r.pending===1);
  return PROJ.map(p=>Object.assign({asset:ASSET[p]},tally(P.filter(r=>r.project===p)))).concat([Object.assign({asset:'All assets'},tally(P))]);
}});

dash.calc('pending_items',{title:'Pending records',description:'Pending submittals with their comments and remarks, grouped by ball in court, longest waiting first.',inputs:['submittals'],fn:(submittals)=>{
  const bf=dash.params().bic||'';
  return filt(submittals).filter(r=>+r.pending===1&&(!bf||r.bic===bf)).sort((a,b)=>{
    const o=BICORD[a.bic]-BICORD[b.bic];if(o)return o;
    const x=dnum(a),y=dnum(b);return (y==null?-1:y)-(x==null?-1:x);});
}});

dash.calc('other_items',{title:'Records that are not pending',description:'Code B, withdrawn, superseded and not-yet-submitted records.',inputs:['submittals'],fn:(submittals)=>filt(submittals).filter(r=>+r.pending!==1||r.group==='On hold'||r.bic==='On hold').map(r=>(r.bic==='On hold'&&r.group!=='On hold')?Object.assign({},r,{group:'On hold'}):r).sort((a,b)=>a.group<b.group?-1:a.group>b.group?1:(a.project<b.project?-1:a.project>b.project?1:String(a.trn).localeCompare(String(b.trn))))});

function setText(name,f){dash.draw(name,(el)=>{const g=dash.data('totals');el.textContent=g.status==='ok'&&g.data&&g.data.length?String(g.data[0][f]):'—';});}
[['c_other','other'],['c_tosub','to_submit'],['c_wt','withdrawn'],['c_blcc','blcc'],['c_eleg','elegancia'],['c_c','c'],['c_d','d'],['c_sub','submitted'],['c_ur','under_review'],['n_blcc','blcc'],['n_eleg','elegancia'],['stat_total','total']].forEach(([n,f])=>setText(n,f));
dash.draw('asof',(el)=>{const g=dash.data('totals');if(g.status!=='ok'||!g.data||!g.data.length){el.textContent='—';return;}el.textContent=d3.utcFormat('%d %b %Y')(new Date(g.data[0].as_of+'T00:00:00Z'));});

dash.draw('asset_rows',(tb)=>{
  const g=dash.data('by_asset');const rows=g.status==='ok'?g.data:[];
  const tr=d3.select(tb).selectAll('tr').data(rows,d=>d.asset).join('tr').attr('class',d=>d.asset==='All assets'?'total':null);
  tr.html('');
  tr.each(function(d){const row=d3.select(this);row.append('td').text(d.asset);
    ['pending','blcc','elegancia','on_hold','unclear','c','d','submitted','under_review'].forEach(k=>row.append('td').attr('class','n').text(d[k]));});
});

const _oldBic=(el)=>{
  const g=dash.data('by_asset');
  d3.select(el).selectAll('*').remove();
  if(g.status!=='ok'||!g.data.length){d3.select(el).append('div').attr('class','note').text(g.status==='error'?'Failed to load':'—');return;}
  const rows=g.data.filter(r=>r.asset!=='All assets');
  const SER=[['blcc','With Contractor','#9b6a4f'],['elegancia','With Reviewer','#4f4a44'],['other','On hold / no owner','#c9c2b3']];
  const val=(r,k)=>k==='other'?r.on_hold+r.unclear:r[k];
  const W=Math.max(el.clientWidth,280),rowH=30,m={t:4,r:40,b:4,l:90};
  const H=m.t+m.b+rowH*rows.length;
  const x=d3.scaleLinear().domain([0,d3.max(rows,r=>r.pending)||1]).range([m.l,W-m.r]);
  const svg=d3.select(el).append('svg').attr('width','100%').attr('viewBox','0 0 '+W+' '+H).attr('role','img').attr('aria-label','Pending submittals per asset, split by Contractor, Reviewer and other');
  const tip=d3.select(el).append('div').attr('class','tip');
  rows.forEach((r,i)=>{const y=m.t+i*rowH;let acc=0;
    svg.append('text').attr('x',m.l-8).attr('y',y+rowH/2+4).attr('text-anchor','end').style('font-size','12px').style('fill','var(--cds-text-secondary)').text(r.asset);
    SER.forEach(([k,label,color])=>{const v=val(r,k);if(!v)return;
      svg.append('rect').attr('x',x(acc)).attr('y',y+3).attr('width',Math.max(1,x(acc+v)-x(acc)-1)).attr('height',rowH-8).attr('rx',2).style('fill',color)
        .on('mousemove',(ev)=>{const b=el.getBoundingClientRect();tip.style('display','block').style('left',Math.min(ev.clientX-b.left+12,Math.max(0,b.width-190))+'px').style('top',(ev.clientY-b.top+12)+'px').text(r.asset+' · '+label+': '+v);})
        .on('mouseleave',()=>tip.style('display','none'));
      acc+=v;});
    svg.append('text').attr('x',x(r.pending)+6).attr('y',y+rowH/2+4).style('font-size','12px').style('fill','var(--cds-text-secondary)').text(r.pending);
  });
  const lg=d3.select(el).append('div').attr('class','legend');
  SER.forEach(([k,label,color])=>{const s=lg.append('span');s.append('i').style('background',color);s.append('span').text(label);});
};

function pills(name,key,opts){dash.draw(name,(el)=>{
  const cur=dash.params()[key]||'';
  el.replaceChildren(...opts.map(([v,l])=>{const b=document.createElement('button');b.type='button';b.textContent=l;b.setAttribute('aria-pressed',cur===v?'true':'false');b.onclick=()=>{const o={};o[key]=v||null;dash.setParams(o);};return b;}));
});}
pills('asset_btns','project',[['','All assets'],['101','Asset 101'],['102','Asset 102'],['103','Asset 103'],['104','Asset 104']]);
pills('reg_btns','kind',[['','All Registers'],['PQQ','PQQ'],['MAR','MAR'],['MST','MST']]);
let _qt=null;
dash.draw('search_box',(el)=>{
  if(document.activeElement!==el)el.value=dash.params().q||'';
  el.oninput=()=>{clearTimeout(_qt);_qt=setTimeout(()=>dash.setParams({q:el.value.trim()||null}),300);};
});

[['card_blcc','Contractor'],['card_eleg','Reviewer'],['card_other','Other'],['card_tosub','ToSubmit'],['card_wt','Withdrawn']].forEach(([n,v])=>dash.draw(n,(el)=>{
  const on=(dash.params().pop||'')===v||LASTCARD===v;
  el.setAttribute('role','button');el.setAttribute('tabindex','0');el.setAttribute('aria-pressed',on?'true':'false');
  el.style.cursor='pointer';el.style.outline=on?'3px solid #C49061':'none';el.style.outlineOffset='0';el.style.background=on?'rgba(196,144,97,.16)':'transparent';
  el.title='Click to see these records';
  const go=()=>{LASTCARD=v;dash.setParams({pop:v});};
  el.onclick=go;el.onkeydown=(e)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go();}};
}));
var LASTCARD='',LASTSUP='',LASTFU='';
let DONE=new Set();try{DONE=new Set(JSON.parse(localStorage.getItem('demo-done')||'[]'));}catch(e){}
function markDone(k){DONE.add(k);try{localStorage.setItem('demo-done',JSON.stringify(Array.from(DONE)));}catch(e){}}
const STAT=[['B','B','#85837a'],['WT','WT','#57554d'],['C','C','#C49061'],['D','D','#9b5f47'],['Under review','UR','#b89c82'],['Submitted','SUB','#7d8a99']];
const STATX=[['To submit'],['On hold']];
const KINDS=[['PQQ','PQQ','Prequalification'],['MAR','MAR','Material Submittals'],['MST','MST','Method Statements']];
dash.calc('status_counts',{title:'Records by status',description:'Number of records per register and status for the current asset filter.',inputs:['submittals'],fn:(submittals)=>{
  const rs=filt(submittals,true);
  const out=[];KINDS.forEach(([k])=>{const kr=rs.filter(r=>r.kind===k);STAT.concat(STATX).forEach(([g])=>{const gr=kr.filter(r=>r.group===g);out.push({kind:k,status:g,n:gr.length,with_blcc:gr.filter(r=>+r.pending===1&&r.bic==='Contractor').length,with_elegancia:gr.filter(r=>+r.pending===1&&r.bic==='Reviewer').length,register_total:kr.length});});});
  return out;
}});
dash.draw('status_panel',(el)=>{
  const g=dash.data('status_counts');
  d3.select(el).selectAll('*').remove();
  if(g.status!=='ok'||!g.data.length){d3.select(el).append('div').attr('class','note').text(g.status==='error'?'Failed to load':'—');return;}
  const kf=dash.params().kind||'';
  const mx=Math.max(10,d3.max(g.data,r=>r.n));const top=Math.ceil(mx/50)*50;
  KINDS.forEach(([k,lab,sub])=>{
    const rows=g.data.filter(r=>r.kind===k);const tot=rows.length?rows[0].register_total:0;
    const c=d3.select(el).append('div').attr('class','stat-c').style('outline',kf===k?'2px solid #C49061':null).style('outline-offset','2px');
    const t=c.append('div').attr('class','t');t.append('b').text(lab);t.append('span').text(tot+' records');
    c.append('div').attr('class','s').text(sub);
    const W=300,H=190,m={t:14,r:6,b:20,l:30};
    const x=d3.scaleBand().domain(STAT.map(s=>s[0])).range([m.l,W-m.r]).padding(.3);
    const y=d3.scaleLinear().domain([0,top]).range([H-m.b,m.t]);
    const svg=c.append('svg').attr('width','100%').attr('viewBox','0 0 '+W+' '+H).attr('role','img').attr('aria-label',lab+' records by status');
    y.ticks(3).forEach(v=>{svg.append('line').attr('x1',m.l).attr('x2',W-m.r).attr('y1',y(v)).attr('y2',y(v)).style('stroke','#d3d1ca');
      svg.append('text').attr('x',m.l-4).attr('y',y(v)+3).attr('text-anchor','end').style('font-size','9px').style('fill','#595750').text(v);});
    STAT.forEach(([gname,ab,col])=>{const r=rows.find(q=>q.status===gname);const v=r?r.n:0;
      svg.append('rect').attr('x',x(gname)).attr('y',y(v)).attr('width',x.bandwidth()).attr('height',Math.max(1,y(0)-y(v))).attr('rx',2).style('fill',col);
      svg.append('text').attr('x',x(gname)+x.bandwidth()/2).attr('y',H-m.b+12).attr('text-anchor','middle').style('font-size','9px').style('font-weight','700').style('fill','#1C1A15').text(ab);
      if(gname==='C'&&r&&r.with_blcc>0){svg.append('rect').attr('x',x(gname)).attr('y',y(r.with_blcc)).attr('width',x.bandwidth()).attr('height',Math.max(1,y(0)-y(r.with_blcc))).attr('rx',2).style('fill','#8a5a33');}
      svg.append('text').attr('x',x(gname)+x.bandwidth()/2).attr('y',y(v)-4).attr('text-anchor','middle').style('font-size','9px').style('fill','#1C1A15').text(v);});
    const gv=(s,f)=>{const r=rows.find(q=>q.status===s);return r?r[f]:0;};
    const eC=gv('C','with_elegancia'),eD=gv('D','with_elegancia'),eS=gv('Submitted','with_elegancia'),eU=gv('Under review','with_elegancia');
    const bC=gv('C','with_blcc'),bD=gv('D','with_blcc'),bS=gv('Submitted','with_blcc'),bU=gv('Under review','with_blcc');
    const part=(a)=>a.filter(x=>x[1]>0).map(x=>x[0]+' '+x[1]).join(' + ')||'0';
    const sumE=eC+eD+eS+eU,sumB=bC+bD+bS+bU;
    const tl=c.append('div').style('font-size','12.5px').style('line-height','1.55').style('margin-top','6px').style('border-top','1px solid #d3d1ca').style('padding-top','6px');
    const ln=(lab,txt,tot)=>{const d=tl.append('div');d.append('b').text(lab+': ');d.append('span').text(txt+(txt.indexOf('+')>0?' = '+tot:''));};
    ln('With Reviewer',part([['C',eC],['D',eD],['SUB',eS],['UR',eU]]),sumE);
    ln('With Contractor',part([['C',bC],['D',bD],['SUB',bS],['UR',bU]]),sumB);
    if(gv('To submit','n'))ln('To submit (TS)',String(gv('To submit','n')),0);
    if(gv('On hold','n'))ln('On hold (OH)',String(gv('On hold','n')),0);
  });
});
dash.calc('materials',{title:'Material classification',description:'MAR records per material group for the current asset filter.',inputs:['submittals'],fn:(submittals)=>{
  const rs=filt(submittals).filter(r=>r.kind==='MAR'&&r.material&&r.group!=='WT'&&r.group!=='Superseded');
  const m=new Map();rs.forEach(r=>m.set(r.material,(m.get(r.material)||0)+1));
  return Array.from(m,([material,n])=>({material,n,share:rs.length?n/rs.length:0})).sort((a,b)=>b.n-a.n||(a.material<b.material?-1:1));
}});
dash.draw('mat_panel',(el)=>{
  const g=dash.data('materials');
  d3.select(el).selectAll('*').remove();
  if(g.status!=='ok'||!g.data.length){d3.select(el).append('div').attr('class','note').style('padding','16px 24px').text(g.status==='error'?'Failed to load':'—');return;}
  const mx=d3.max(g.data,r=>r.n)||1;
  g.data.forEach(r=>{
    const row=d3.select(el).append('div').attr('class','mat-r').attr('role','button').attr('tabindex','0').attr('title','Click to see these submittals')
      .on('click',()=>dash.setParams({pop:'MAT:'+r.material}))
      .on('keydown',(e)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();dash.setParams({pop:'MAT:'+r.material});}});
    row.append('div').attr('class','mn').text(r.material);
    const tr=row.append('div').attr('class','mt');tr.append('div').attr('class','mb').style('width',Math.max(1.5,r.n/mx*100)+'%');
    row.append('div').attr('class','mv').text(r.n+' · '+d3.format('.1%')(r.share));
  });
});
const POPT={'Contractor':'Pending with Contractor','Reviewer':'Pending with Reviewer / consultant','Other':'On hold','ToSubmit':'To submit','Withdrawn':'Withdrawn'};
dash.calc('popup_items',{title:'Records in the open card',description:'Pending records for the card that was clicked, using the current filters.',inputs:['submittals'],fn:(submittals)=>{
  const v=dash.params().pop||'';if(!v)return [];
  if(v.indexOf('MAT:')===0){const m=v.slice(4);return filt(submittals).filter(r=>r.kind==='MAR'&&r.material===m&&r.group!=='WT'&&r.group!=='Superseded');}
  if(v.indexOf('ID:')===0){const id=v.slice(3);return submittals.filter(r=>r.id===id);}
  if(v.indexOf('FU:')===0){const fp=v.slice(3);const P=dash.params();return submittals.filter(r=>r.project===fp&&(!P.kind||r.kind===P.kind)&&+r.pending===1&&(r.bic==='Contractor'||r.bic==='Reviewer')&&(r.review_days||0)>FU).sort((a,b)=>b.review_days-a.review_days);}
  if(v.indexOf('GRP:')===0){const gk=v.slice(4);return filt(submittals).filter(r=>gk==='On hold'?(r.group==='On hold'||r.bic==='On hold'):(+r.pending!==1&&r.group===gk)).sort((a,b)=>a.project<b.project?-1:a.project>b.project?1:String(a.trn).localeCompare(String(b.trn)));}
  if(v.indexOf('SUP:')===0){const sn=v.slice(4);return filt(submittals).filter(r=>+r.pending===1&&(r.bic==='Contractor'||r.bic==='Reviewer')&&supName(r.supplier)===sn);}
  if(v==='Withdrawn')return filt(submittals).filter(r=>r.group==='WT');
  if(v==='ToSubmit')return filt(submittals).filter(r=>r.group==='To submit');
  return filt(submittals).filter(r=>+r.pending===1&&(v==='Other'?(r.bic==='On hold'||r.bic==='Unclear'):r.bic===v));
}});
dash.draw('popup',(el)=>{
  const v=dash.params().pop||'';
  while(el.firstChild)el.removeChild(el.firstChild);
  document.onkeydown=null;
  if(!v)return;
  const g=dash.data('popup_items');const rows=g.status==='ok'?g.data:[];
  const close=()=>dash.setParams({pop:null});
  const ov=d3.select(el).append('div').attr('class','ov');
  ov.on('click',(e)=>{if(e.target===ov.node())close();});
  document.onkeydown=(e)=>{if(e.key==='Escape')close();};
  const ttl=POPT[v]||(v.indexOf('MAT:')===0?'Material submittals — '+v.slice(4):v.indexOf('ID:')===0?'Submittal details':v.indexOf('SUP:')===0?'Pending — '+v.slice(4):v.indexOf('FU:')===0?'Follow up — Asset '+ASSET[v.slice(3)]+' (over 21 days with current holder)':v.indexOf('GRP:')===0?(({'B':'Code B — Approved with comments','To submit':'To submit','On hold':'On hold','WT':'WT — Withdrawn','Superseded':'Superseded'})[v.slice(4)]||v.slice(4)):v);
  const p=ov.append('div').attr('class','pop').attr('role','dialog').attr('aria-modal','true').attr('aria-label',ttl);
  const h=p.append('div').attr('class','pop-h');
  h.append('b').text(ttl+' · '+(g.status==='ok'?rows.length:'…')+' records');
  const cp=h.append('button').attr('class','cp').attr('type','button').text('Copy Table');
  h.append('button').attr('class','x').attr('type','button').attr('aria-label','Close').text('✕').on('click',close);
  const b=p.append('div').attr('class','pop-b');
  if(g.status!=='ok'){b.append('div').attr('class','note').text(g.status==='error'?'Failed to load':'Loading…');return;}
  if(!rows.length){b.append('div').attr('class','note').text('No records for this selection.');return;}
  const wrapc=b.append('div').attr('class','pcards');
  MSRC='popup_items';
  try{rows.forEach(d=>wrapc.node().appendChild(card(d)));}finally{MSRC='pending_items';}
  cp.on('click',()=>{
    const esc=(s)=>'"'+String(s||'').replace(/"/g,'""')+'"';
    const lines=[['Code Status','Official Reference No.','Description','Supplier','Asset','Contractor Initial Submission','Ball in Court','Dropbox Link','Consultant / Reviewer Comments','Contractor Remarks','TRN No.'].join('\t')];
    rows.forEach(d=>lines.push([LABEL[d.group]||d.group,d.ref,d.description,d.supplier,ASSET[d.project],d.blcc_date,+d.pending===1?d.bic:(d.group==='To submit'?'To submit (Contractor)':''),d.link,d.consultant_comments,d.blcc_remarks,d.trn].map(esc).join('\t')));
    const done=()=>{cp.text('Copied');setTimeout(()=>cp.text('Copy Table'),1500);};
    const h=(s)=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>');
    const TD="border:1px solid #D3D1CA;padding:6px 8px;vertical-align:top;font-family:Arial,sans-serif;font-size:12px;color:#1C1A15;";
    const TH="border:1px solid #1C1A15;padding:7px 8px;background:#1C1A15;color:#FAFAF8;font-family:Arial,sans-serif;font-size:12px;text-align:left;vertical-align:top;";
    let html="<table cellpadding='0' cellspacing='0' width='92%' style='width:92%;border-collapse:collapse;table-layout:fixed;'><tr><th style='"+TH+"width:11%'>Code Status</th><th style='"+TH+"width:21%'>Submittal Information</th><th style='"+TH+"width:28%'>Consultant / Reviewer Comments</th><th style='"+TH+"width:28%'>Contractor Remarks and Action Taken</th><th style='"+TH+"width:12%'>TRN No.</th></tr>";
    rows.forEach(d=>{
      const info=[['Official Reference No.',d.ref||' '],[d.kind==='MAR'?'MAT Description':'Scope',d.description],['Supplier / Manufacturer',d.supplier],['Asset',ASSET[d.project]],['Contractor Initial Submission Date',fdt(d.blcc_date)],['Date Reviewer Received',fdt(d.ea_date)],['Ball in Court',+d.pending===1?({'Contractor':'Contractor','Reviewer':'Reviewer / consultant','On hold':'On hold'}[d.bic]||d.bic):(d.group==='To submit'?'To submit (Contractor)':'')]].filter(x=>x[1]).map(([k,v])=>'<b>'+h(k)+'</b><br>'+h(v)).join('<br>')+(d.link&&/^https?:\/\//i.test(d.link)?"<br><b>Dropbox Source Link</b><br><a href='"+h(d.link).replace(/'/g,'%27')+"' style='display:inline-block;background:#1C1A15;color:#EDEDEB;padding:2px 8px;border-radius:3px;text-decoration:none;font-size:12px;'>Open in Dropbox</a>":'');
      html+="<tr><td style='"+TD+"background:#1C1A15;color:#FAFAF8;font-weight:bold'>"+h(LABEL[d.group]||STL(d))+"</td><td style='"+TD+"background:#E3E2DD'>"+info+"</td><td style='"+TD+"background:#FAFAF8'>"+h(d.consultant_comments||'—')+"</td><td style='"+TD+"background:#EDEDEB'>"+h(d.blcc_remarks||'—')+"</td><td style='"+TD+"background:#E3E2DD;white-space:nowrap'>"+h(d.trn||'—')+"</td></tr>";
    });
    html+="</table>";
    const plain=lines.join('\n');
    const legacy=()=>{const box=document.createElement('div');box.contentEditable='true';box.style.cssText='position:fixed;left:-9999px;top:0;';box.innerHTML=html;p.node().appendChild(box);const r=document.createRange();r.selectNodeContents(box);const s=window.getSelection();s.removeAllRanges();s.addRange(r);let ok=false;try{ok=document.execCommand('copy');}catch(e){}s.removeAllRanges();box.remove();ok?done():cp.text('Copy failed');};
    if(window.ClipboardItem&&navigator.clipboard&&navigator.clipboard.write){
      navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([plain],{type:'text/plain'})})]).then(done,legacy);
    }else legacy();
  });
  setTimeout(()=>{const x=p.select('.x').node();if(x)x.focus();},0);
});
dash.calc('report_items',{title:'Report records',description:'Pending and to-submit records for the PDF report, using the current filters.',inputs:['submittals'],fn:(s)=>filt(s).filter(r=>+r.pending===1||r.group==='To submit').sort((a,b)=>a.kind<b.kind?-1:a.kind>b.kind?1:String(a.trn).localeCompare(String(b.trn)))});
const PREP='Moonyen "Amira" Nacalaban';
const fdt=(x)=>{if(!x)return '';const d=new Date(x+'T00:00:00Z');return isNaN(d)?x:d3.utcFormat('%d-%b-%Y')(d);};
function scopeTxt(){const P=dash.params();return (P.project?'Asset '+ASSET[P.project]:'All assets')+' · '+(P.kind||'All registers')+(P.q?' · search "'+P.q+'"':'');}
const OWN=(d)=>d.group==='To submit'?'To submit':({'Contractor':'Contractor','Reviewer':'Reviewer / consultant','On hold':'On hold'}[d.bic]||'No owner');
const RSEC=[['With Contractor — action needed',d=>OWN(d)==='Contractor'],['With Reviewer / consultant — waiting for review',d=>OWN(d)==='Reviewer / consultant'],['On hold',d=>OWN(d)==='On hold'],['No owner in the log',d=>OWN(d)==='No owner'],['To submit',d=>OWN(d)==='To submit']];
function reportFile(el){
  const ks=el.closest('.ks');const clone=ks.cloneNode(true);
  clone.querySelectorAll('img[data-legacy]').forEach(i=>i.setAttribute('src','data:image/png;base64,'+i.getAttribute('data-legacy')));
  clone.querySelectorAll('.ov').forEach(n=>n.remove());
  const css=Array.from(document.querySelectorAll('style')).map(s=>s.outerHTML).join('');
  const P=dash.params();const nm='DEMO-Submittal-Report-'+(P.project?ASSET[P.project]:'All-assets')+(P.kind?'-'+P.kind:'')+'.html';
  const html="<!DOCTYPE html><html><head><meta charset='utf-8'><title>DEMO Submittal Status Report</title><link rel='stylesheet' href='https://fonts.googleapis.com/css2?family=Marcellus&display=swap'>"+css+"<style>body{margin:16px;background:#fff}.ks .pills,.ks .sbox,.ks .pdfbtn{display:none!important}.ks .print-only{display:block}.ks .pr-foot{position:static}</style></head><body>"+clone.outerHTML+"<scr"+"ipt>window.onload=function(){setTimeout(function(){window.print()},400)}</scr"+"ipt></body></html>";
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download=nm;a.style.display='none';el.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},4000);
  return nm;
}
dash.draw('pdf_btn',(el)=>{
  if(!el.dataset.busy)el.textContent='Download PDF';
  el.onclick=()=>{
    const t0=Date.now();let ok=true;
    try{window.print();}catch(e){ok=false;}
    if(!ok||Date.now()-t0<400){
      try{reportFile(el);el.dataset.busy='1';el.textContent='Report downloaded — open it, then Save as PDF';setTimeout(()=>{delete el.dataset.busy;el.textContent='Download PDF';},8000);}
      catch(e){el.textContent='Blocked here — press Ctrl+P';}
    }
  };
});
dash.draw('print_head',(el)=>{
  while(el.firstChild)el.removeChild(el.firstChild);
  const g=dash.data('totals');if(g.status!=='ok'||!g.data.length)return;const t=g.data[0];
  const h=d3.select(el).append('div').attr('class','pr-h');
  h.append('b').text('Submittal Status Report');
  h.append('span').text(scopeTxt()+' · Data as of '+fdt(t.as_of)+' · Prepared by '+PREP+', Document Controller');
  const p=d3.select(el).append('p').attr('class','pr-sum');
  const n=(f)=>p.append('b').attr('data-source','totals').attr('data-field',f).attr('data-row','0').text(t[f]);
  p.append('span').text('There are ');n('pending');p.append('span').text(' pending submittals: ');n('blcc');p.append('span').text(' with Contractor for action, ');n('elegancia');p.append('span').text(' with Reviewer / consultant for review and ');n('on_hold');p.append('span').text(' on hold. ');n('to_submit');p.append('span').text(' still to be submitted.');
});
dash.draw('print_report',(el)=>{
  while(el.firstChild)el.removeChild(el.firstChild);
  const g=dash.data('report_items');if(g.status!=='ok')return;
  const rows=g.data;const root=d3.select(el).append('div').attr('class','pr');
  const mk=(s,f,d)=>s.attr('data-source','report_items').attr('data-field',f).attr('data-where','id='+d.id);
  const reg=root.append('section').attr('class','pr-sec first');
  const rh=reg.append('h3');rh.append('em').style('font-style','normal').text('Pending register — summary');rh.append('span').text(rows.length);
  const it=reg.append('table').attr('class','ix');
  it.append('thead').append('tr').selectAll('th').data([['TRN No.','12%'],['Official Reference No.','26%'],['Description','40%'],['Code','9%'],['Ball in court','13%']]).join('th').style('width',d=>d[1]).text(d=>d[0]);
  const ib=it.append('tbody');
  RSEC.forEach(([,test])=>rows.filter(test).forEach(d=>{const tr=ib.append('tr');
    mk(tr.append('td').text(d.trn||'—'),'trn',d);mk(tr.append('td').text(d.ref||'—'),'ref',d);
    mk(tr.append('td').text(String(d.description||'').split('\n')[0].slice(0,120)),'description',d);
    tr.append('td').text((LABEL[d.group]||d.group).split(' — ')[0]);tr.append('td').text(OWN(d));}));
  RSEC.forEach(([title,test],i)=>{
    const rs=rows.filter(test);if(!rs.length)return;
    const sec=root.append('section').attr('class','pr-sec'+(i===0?' first':''));
    const h=sec.append('h3');h.append('em').style('font-style','normal').text(title);h.append('span').text(rs.length);
    const t=sec.append('table');
    t.append('thead').append('tr').selectAll('th').data([['Submittal Information','28%'],['Consultant / Reviewer Comments','31%'],['Contractor Remarks and Action Taken','31%'],['TRN No.','10%']]).join('th').style('width',d=>d[1]).text(d=>d[0]);
    const tb=t.append('tbody');
    rs.forEach(d=>{const tr=tb.append('tr');const si=tr.append('td').attr('class','si');
      [['Official Reference No.',d.ref,'ref'],[d.kind==='MAR'?'MAT Description':'Scope',d.description,'description'],['Supplier / Manufacturer',d.supplier,'supplier'],['Register',d.sheet,null],['Code Status',LABEL[d.group]||d.group,null],['Contractor Initial Submission Date',fdt(d.blcc_date),'blcc_date'],['Date Reviewer Received',fdt(d.ea_date),'ea_date']].forEach(([k,v,f])=>{if(!v)return;si.append('b').text(k);si.append('br');const s=si.append('span').text(v);if(f)mk(s,f,d);si.append('br');});
      mk(tr.append('td').text(d.consultant_comments||'—'),'consultant_comments',d);
      mk(tr.append('td').text(d.blcc_remarks||'—'),'blcc_remarks',d);
      mk(tr.append('td').text(d.trn||'—'),'trn',d);});
  });
  const st=root.append('section').attr('class','pr-sign').append('table');
  st.append('thead').append('tr').selectAll('th').data(['Prepared by','Reviewed by','Approved by']).join('th').text(d=>d);
  const sb=st.append('tbody');
  const r1=sb.append('tr');const c1=r1.append('td');c1.append('b').text(PREP);c1.append('br');c1.append('span').text('Document Controller');c1.append('br');c1.append('span').text('Portfolio Demonstration');r1.append('td');r1.append('td');
  const r2=sb.append('tr');['Signature:\n\nDate:','Signature:\n\nDate:','Signature:\n\nDate:'].forEach(x=>r2.append('td').text(x));
  root.append('div').attr('class','pr-foot').text('DEMO Project · Submittal Status Report · '+scopeTxt()+' · Prepared by: '+PREP+', Document Controller');
});
dash.calc('search_items',{title:'Search results',description:'Every record that matches the search box, whatever its status, using the asset and register filters.',inputs:['submittals'],fn:(s)=>{const q=dash.params().q||'';if(!q)return [];
  const O={'Contractor':0,'Reviewer':1,'On hold':2};return filt(s).slice().sort((a,b)=>(+b.pending-+a.pending)||String(a.sheet).localeCompare(String(b.sheet))||String(a.trn).localeCompare(String(b.trn)));}});
const STL=(d)=>({'WT':'WT — Withdrawn','B':'Code B — Approved with comments','C':'Code C — Revise & resubmit','D':'Code D — Rejected','Submitted':'Submitted','Under review':'UR — Under review','To submit':'To submit','Superseded':'Superseded'}[d.group]||d.group);
const OWN2=(d)=>d.group==='To submit'?'To submit (Contractor)':+d.pending===1?({'Contractor':'Contractor','Reviewer':'Reviewer / consultant','On hold':'On hold'}[d.bic]||'No owner'):'—';
dash.draw('search_results',(el)=>{
  while(el.firstChild)el.removeChild(el.firstChild);
  const q=dash.params().q||'';if(!q)return;
  const g=dash.data('search_items');
  const p=d3.select(el).append('div').attr('class','stat-panel sr');
  const h=p.append('div').attr('class','stat-h');
  h.append('b').text('Search results');
  h.append('span').text(g.status==='ok'?(g.data.length+' records match "'+q+'" — all statuses, including Code B, Code D, on hold, to submit and withdrawn. Click a row to see its full details.'):'Searching…');
  if(g.status!=='ok'||!g.data.length){if(g.status==='ok')p.append('div').attr('class','note').style('padding','12px 24px').text('No records match. Try a shorter word, a TRN number or part of the reference.');return;}
  const t=p.append('div').attr('class','wrap').style('max-height','460px').style('overflow','auto').append('table').attr('data-source','search_items').attr('data-row-key','id');
  t.append('thead').append('tr').selectAll('th').data([['sheet','Register'],['trn','TRN No.'],['ref','Official Reference No.'],['description','Description'],['group','Status'],['bic','Ball in court']]).join('th').attr('data-field',d=>d[0]).text(d=>d[1]);
  const tb=t.append('tbody');
  g.data.forEach(d=>{const tr=tb.append('tr').attr('data-key',d.id).attr('class','sr-row').attr('tabindex','0').on('click',()=>dash.setParams({pop:'ID:'+d.id})).on('keydown',(e)=>{if(e.key==='Enter'){e.preventDefault();dash.setParams({pop:'ID:'+d.id});}});
    tr.append('td').text(d.sheet);tr.append('td').text(d.trn||'—');tr.append('td').text(d.ref||'—');tr.append('td').text(String(d.description||'').split('\n')[0].slice(0,140));tr.append('td').text(STL(d));tr.append('td').text(OWN2(d));});
});
const DARK_CSS=`@media screen{
html,body{background:#1C1A15!important;color:#EDEDEB}
.ks{color:#EDEDEB!important;color-scheme:dark}
.ks h1,.ks h2,.ks summary,.ks .stat-h b,.ks .stat-c .t b,.ks .stat-f b,.ks .sync b,.ks .pop-h b,.ks .pc h4{color:#EDEDEB!important}
.ks .note,.ks .legend,.ks .stat-h span,.ks .stat-c .t span,.ks .stat-c .s,.ks .stat-f,.ks .sync,.ks .card .l,.ks th,.ks .mat-r .mv,.ks .pc .lab,.ks .pc .small{color:#AEADA6!important}
.ks .brandbar{border-bottom-color:#45433B!important}
.ks .brandbar img{filter:invert(.92)}
.ks .eyebrow.demo{text-shadow:1px 1px 0 #3A3832,2px 2px 0 #302E29,3px 3px 0 #27251F,4px 5px 6px rgba(0,0,0,.6)!important}
.ks .tsw{color:#EDEDEB!important}.ks .tsw .tr{background:#45433B;border-color:#5A584F}
.ks .card,.ks .stat-panel,.ks .pc,.ks .pop{background:#24221D!important;border-color:#45433B!important;color:#EDEDEB!important}
.ks .card .v{color:#EDEDEB!important}.ks .card.tosub{border-top-color:#EDEDEB!important}
.ks .stat-h,.ks .stat-f,.ks .stat-panel .legend,.ks .pop-h{border-color:#45433B!important}
.ks .stat-c{background:#2C2A24!important;border-color:#45433B!important}
.ks .stat-c svg line{stroke:#45433B!important}.ks .stat-c svg text{fill:#E3E2DD!important}
.ks svg rect[style*="87, 85, 77"],.ks svg rect[style*="57554d"]{fill:#8C8A80!important}.ks .legend i[style*="57554d"]{background:#8C8A80!important}
.ks .pills button{background:#24221D!important;border-color:#45433B!important;color:#EDEDEB!important}
.ks .pills button:hover{background:#2C2A24!important}
.ks .pills button[aria-pressed='true']{background:#C49061!important;border-color:#C49061!important;color:#1C1A15!important}
.ks .sbox{background:#24221D!important;border-color:#45433B!important;color:#AEADA6!important}
.ks .sbox:focus-within{border-color:#C49061!important}
.ks .sbox input{color:#EDEDEB!important}.ks .sbox input::placeholder{color:#8E8C84}
.ks th,.ks td{border-color:#45433B!important}
.ks .mat-r:hover,.ks .mat-r:focus-visible{background:#2C2A24!important}
.ks .mat-r .mt{background:#35332C!important}.ks .mat-r .mb{background:#C49061!important}
.ks .grp-h{background:#2C2A24!important;border-bottom:2px solid #C49061!important}
.ks .grp-h h2{color:#EDEDEB!important}.ks .grp-h .cnt{color:#C49061!important}
#grp-blcc{background:#2A2823!important}#grp-eleg{background:#211F1A!important}#grp-other,#grp-none{background:#2C2A24!important}
.ks .pc-h{border-color:#45433B!important;border-top-color:#C49061!important}
.ks .pc-l{background:#3A3027!important}.ks .pc-m{background:#24221D!important;border-color:#45433B!important}.ks .pc-r{background:#2A2823!important;border-color:#45433B!important}.ks .pc-s{background:#121110!important}.ks .pc-t{background:#2C2A24!important;border-color:#45433B!important}
.ks .tag-code{background:#35332C!important;color:#EDEDEB!important}
.ks .tag-Contractor{background:#C49061!important;color:#1C1A15!important}
.ks .tag-Reviewer{background:transparent!important;color:#EDEDEB!important;border-color:#AEADA6!important}
.ks .tag-On\\ hold,.ks .tag-Unclear{background:#35332C!important;color:#D6D5CF!important}
.ks .pc a.dbx{background:#C49061!important;color:#1C1A15!important}
.ks .ov{background:rgba(0,0,0,.62)!important}
.ks .pop th{background:#121110!important;color:#EDEDEB!important}
.ks .pop-h .cp{background:#C49061!important;border-color:#C49061!important;color:#1C1A15!important}
.ks .pop-h .x{background:#2C2A24!important;border-color:#45433B!important;color:#EDEDEB!important}
.ks .pop tbody tr td{border-top-color:#6B6960!important}
.ks .pop tbody tr:nth-child(odd) td{background:#24221D!important}
.ks .pop tbody tr:nth-child(odd) td.si{background:#4A3A2B!important}
.ks .pop tbody tr:nth-child(even) td{background:#2C2A24!important}
.ks .pop tbody tr:nth-child(even) td.si{background:#3E3A31!important}
.ks .sr th{background:#24221D!important}
.ks .pop .pcards{background:#2A2823!important}
.ks .sr-row:hover td,.ks .sr-row:focus-visible td{background:#35332C!important}
.ks .up-box{background:#24221D!important;border-color:#45433B!important}.ks .up-h b{color:#EDEDEB!important}.ks .upn,.ks .uleg,.ks .supv{color:#AEADA6!important}.ks .supv b{color:#EDEDEB!important}
.ks .ast{background:#2C2A24!important;border-color:#45433B!important;border-top-color:#C49061!important;color:#EDEDEB}.ks .ast .al{color:#AEADA6!important}.ks .ast .ab{border-top-color:#45433B!important}
.ks .up th{background:#121110!important;color:#EDEDEB!important}.ks .up .uprow:hover td,.ks .supr:hover{background:#35332C!important}.ks .supb{background:#35332C!important}
.ks .up svg line{stroke:#45433B!important}.ks .up svg text{fill:#E3E2DD!important}.ks .okt{background:#35332C!important;color:#D6D5CF!important}
.ks a.draft{background:#C49061!important;color:#1C1A15!important}.ks button.draft{background:#2C2A24!important;color:#EDEDEB!important;border-color:#C49061!important}.ks .ogbox{background:#2A2823!important}.ks .ogbar{color:#AEADA6!important}.ks .ogcp{background:#C49061!important;border-color:#C49061!important;color:#1C1A15!important}.ks .ast[aria-pressed='true'],.ks .supr.on{background:#3A3027!important}.ks .npdiv{border-bottom-color:#45433B!important}.ks a.draft.done{background:#EDEDEB!important;color:#1C1A15!important}.ks button.draft.done{background:#C49061!important;color:#1C1A15!important}.ks .grp-tg[aria-expanded='true']{background:#C49061!important;color:#1C1A15!important;border-color:#C49061!important}
}`;
function darkOn(){const t=dash.params().theme;if(t==='dark')return true;if(t==='light')return false;try{return localStorage.getItem('demo-theme')==='dark';}catch(e){return false;}}
dash.draw('theme_css',(el)=>{
  while(el.firstChild)el.removeChild(el.firstChild);
  if(!darkOn())return;
  const s=document.createElement('style');s.textContent=DARK_CSS;el.appendChild(s);
});
dash.draw('theme_toggle',(el)=>{
  const on=darkOn();
  while(el.firstChild)el.removeChild(el.firstChild);
  const b=document.createElement('button');b.type='button';b.className='tsw';b.setAttribute('role','switch');b.setAttribute('aria-checked',on?'true':'false');b.setAttribute('aria-label','Dark mode');
  const tr=document.createElement('span');tr.className='tr';const kn=document.createElement('span');kn.className='kn';tr.appendChild(kn);
  const lb=document.createElement('span');lb.textContent='Dark mode';
  b.appendChild(tr);b.appendChild(lb);
  b.onclick=()=>{const n=!on;try{localStorage.setItem('demo-theme',n?'dark':'light');}catch(e){}dash.setParams({theme:n?'dark':'light'});};
  el.appendChild(b);
});
let MSRC='pending_items';
function mark(sel,field,d){return sel.attr('data-source',MSRC).attr('data-field',field).attr('data-where','id='+d.id);}
function fld(parent,label,value,field,d,cls){if(!value)return;parent.append('div').attr('class','lab').text(label);const v=parent.append('div').attr('class','val'+(cls?' '+cls:'')).text(value);if(field)mark(v,field,d);}
function card(d){
  const root=d3.create('div').attr('class','pc');
  const h=root.append('div').attr('class','pc-h');
  h.append('div').text(ASSET[d.project]+' · '+d.kind+' · '+(d.ref||d.trn||'(no reference)'));
  const tags=h.append('div').attr('class','pc-tags');
  tags.append('span').attr('class','tag tag-code').text(LABEL[d.group]||STL(d));
  if(d.bic&&+d.pending===1)mark(tags.append('span').attr('class','tag tag-'+d.bic).text(BICLBL[d.bic]||d.bic),'bic',d);
  const b=root.append('div').attr('class','pc-b');
  const sc=b.append('div').attr('class','pc-s');sc.append('h4').text('Code status');sc.append('div').attr('class','val big').text(LABEL[d.group]||STL(d));
  const l=b.append('div').attr('class','pc-l');
  l.append('h4').text('Submittal information');
  fld(l,d.kind==='MAR'?'MAT description':'Scope',d.description,'description',d,'big');
  fld(l,'Official reference no.',d.ref,'ref',d);
  if(d.link){l.append('div').attr('class','lab').text('Dropbox source link');const a=l.append('div').attr('class','val').append('a').attr('class','dbx').attr('target','_blank').attr('rel','noopener').text('Open in Dropbox');a.node().setAttribute('href',d.link);}
  fld(l,'Supplier / manufacturer',d.supplier,'supplier',d);
  fld(l,'Asset',ASSET[d.project],null,d);
  fld(l,'Contractor initial submission date',fdt(d.blcc_date),'blcc_date',d);
  fld(l,'Date Reviewer received',fdt(d.ea_date),'ea_date',d);
  if(+d.pending===1){fld(l,'Ball in court',(BICLBL[d.bic]||d.bic),null,d);l.append('div').attr('class','small').text(d.bic_reason);}
  const m=b.append('div').attr('class','pc-m');m.append('h4').text('Consultant / Reviewer comments');
  m.append('div').attr('class','txt').text(d.consultant_comments||'No comments recorded.');
  const r=b.append('div').attr('class','pc-r');r.append('h4').text('Contractor remarks and actions');
  r.append('div').attr('class','txt').text(d.blcc_remarks||'No remarks recorded.');
  const tn=b.append('div').attr('class','pc-t');tn.append('h4').text('TRN No.');mark(tn.append('div').attr('class','val big').text(d.trn||'—'),'trn',d);
  if(+d.pending===1&&(d.bic==='Contractor'||d.bic==='Reviewer')){if(d.review_days!=null){tn.append('div').attr('class','lab').text('Review period');tn.append('div').attr('class','val').text(d.review_days+' days with '+HOLD(d));if(d.total_days!=null){tn.append('div').attr('class','lab').text('Total since first submission');tn.append('div').attr('class','val').text(d.total_days+' days');}if(d.review_days>FU)tn.append('div').style('margin-top','6px').append('span').attr('class','ftag').text('Follow up');}draftLink(tn.append('div'),d);}
  return root.node();
}
const COLL=()=>(dash.params().collapse||'').split(',').filter(Boolean);
const POPN=()=>(dash.params().popen||'').split(',').filter(Boolean);
function tg(name,key){dash.draw(name,(el)=>{const c=!POPN().includes(key);el.textContent=c?'Show ▾':'Hide ▴';el.setAttribute('aria-expanded',c?'false':'true');
  el.onclick=()=>{const s=new Set(POPN());if(c)s.add(key);else s.delete(key);dash.setParams({popen:Array.from(s).join(',')||null});};});}
tg('tg_blcc','blcc');tg('tg_eleg','eleg');
const GKEY={grp_blcc:'blcc',grp_eleg:'eleg',grp_hold:'hold',grp_none:'none'};
function group(name,test){dash.draw(name,(el)=>{
  const g=dash.data('pending_items');
  while(el.firstChild)el.removeChild(el.firstChild);
  if(!POPN().includes(GKEY[name])){const s=document.createElement('div');s.className='note';s.style.margin='0';s.textContent='Hidden. Click "Show" to open this list.';el.appendChild(s);return;}
  if(g.status!=='ok'){const s=document.createElement('div');s.className='note';s.textContent=g.status==='error'?'Failed to load':'—';el.appendChild(s);return;}
  const rows=g.data.filter(test);
  if(!rows.length){const s=document.createElement('div');s.className='note';s.textContent='None for this selection.';el.appendChild(s);return;}
  rows.forEach(d=>el.appendChild(card(d)));
});}
group('grp_blcc',d=>d.bic==='Contractor');
group('grp_eleg',d=>d.bic==='Reviewer');


const OG=[['B','Code B — Approved with comments'],['To submit','To submit (not yet submitted)'],['On hold','On hold'],['WT','WT — Withdrawn'],['Superseded','Superseded']];
dash.draw('other_groups',(el)=>{
  const g=dash.data('other_items');
  const open=new Set(Array.from(el.querySelectorAll('details[open]')).map(x=>x.dataset.g));
  while(el.firstChild)el.removeChild(el.firstChild);
  if(g.status!=='ok'){const s=document.createElement('div');s.className='note';s.textContent=g.status==='error'?'Failed to load':'—';el.appendChild(s);return;}
  const known=OG.map(o=>o[0]);
  const groups=OG.concat(Array.from(new Set(g.data.map(r=>r.group).filter(x=>!known.includes(x)))).map(x=>[x,x]));
  groups.forEach(([k,lab])=>{
    const rows=g.data.filter(r=>r.group===k);if(!rows.length)return;
    const OPEN=(dash.params().ogopen||'').split(',').filter(Boolean);const isOpen=OPEN.includes(k);
    const hd=d3.select(el).append('div').attr('class','grp-h');
    hd.append('h2').text(lab);hd.append('span').attr('class','cnt').text(rows.length);
    hd.append('button').attr('type','button').attr('class','grp-tg').attr('aria-expanded',isOpen?'true':'false').text(isOpen?'Hide ▴':'Show ▾').on('click',()=>{const s=new Set(OPEN);if(isOpen)s.delete(k);else s.add(k);dash.setParams({ogopen:Array.from(s).join(',')||null});});
    const bx=d3.select(el).append('div').attr('class','ogbox');
    const bar=bx.append('div').attr('class','ogbar');
    bar.append('span').text(rows.length+' records — same card format as the pending lists.');
    bar.append('button').attr('type','button').attr('class','ogcp').text('Copy Table').on('click',()=>dash.setParams({pop:'GRP:'+k}));
    const holder=bx.append('div').attr('class','ogcards');
    const render=()=>{if(holder.node().childElementCount)return;MSRC='other_items';try{rows.forEach(d=>holder.node().appendChild(card(d)));}finally{MSRC='pending_items';}};
    if(isOpen)render();else{bar.remove();holder.append('div').attr('class','note').style('margin','0').text('Hidden. Click "Show" to open this list.');}
  });
});
/* ===== Upper sections (added) ===== */
const TREND=[{"d": "06 Nov", "blcc": 27, "eleg": 48}, {"d": "13 Nov", "blcc": 25, "eleg": 45}, {"d": "20 Nov", "blcc": 22, "eleg": 41}, {"d": "27 Nov", "blcc": 20, "eleg": 37}];
const FU=21;
const HOLD=(d)=>d.bic==='Contractor'?'Contractor':d.bic==='Reviewer'?'Reviewer':d.bic;
function supName(s){return String(s||'—').replace(/\s+/g,' ').trim().slice(0,48);}
function upFilt(rs){const P=dash.params(),k=P.kind||'',q=(P.q||'').toLowerCase();return rs.filter(r=>(!k||r.kind===k));}
dash.calc('up_assets',{title:'Asset summary',description:'Pending submittals per asset by who holds them, with follow-up counts. Follows the register filter.',inputs:['submittals'],fn:(s)=>{
  const rs=upFilt(s).filter(r=>+r.pending===1&&(r.bic==='Contractor'||r.bic==='Reviewer'));
  return PROJ.slice().sort().map(p=>{const a=rs.filter(r=>r.project===p);return {project:p,asset:ASSET[p],pending:a.length,blcc:a.filter(r=>r.bic==='Contractor').length,elegancia:a.filter(r=>r.bic==='Reviewer').length,follow_up:a.filter(r=>(r.review_days||0)>FU).length};});
}});
dash.draw('up_strip',(el)=>{
  while(el.firstChild)el.removeChild(el.firstChild);
  const g=dash.data('up_assets');if(g.status!=='ok'){const s=document.createElement('div');s.className='note';s.textContent=g.status==='error'?'Failed to load':'—';el.appendChild(s);return;}
  const cur=dash.params().project||'';
  g.data.forEach(r=>{const t=d3.select(el).append('div').attr('class','ast').attr('role','button').attr('tabindex','0').attr('aria-pressed',cur===r.project?'true':'false').attr('title','Click to filter to Asset '+r.asset+' (click again to clear)');
    const go=()=>dash.setParams({project:cur===r.project?null:r.project});t.on('click',go).on('keydown',(e)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go();}});
    t.append('div').attr('class','an').text('Asset '+r.asset);
    t.append('div').attr('class','av').attr('data-source','up_assets').attr('data-field','pending').attr('data-where','project='+r.project).text(r.pending);
    t.append('div').attr('class','al').text('pending submittals (Contractor + Reviewer)');
    const ab=t.append('div').attr('class','ab');
    const sp=(lab,f,cls)=>{const s=ab.append('span').attr('class',cls||null);s.append('span').text(lab+' ');s.append('b').attr('data-source','up_assets').attr('data-field',f).attr('data-where','project='+r.project).text(r[f]);};
    sp('With Contractor','blcc');sp('With Reviewer','elegancia');sp('Follow up','follow_up','fu');
    ab.select('.fu').attr('role','button').attr('tabindex','0').attr('title','Click to see the follow-up items for Asset '+r.asset)
      .on('click',(e)=>{e.stopPropagation();LASTFU=r.project;dash.setParams({pop:'FU:'+r.project});})
      .on('keydown',(e)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();LASTFU=r.project;dash.setParams({pop:'FU:'+r.project});}})
      .classed('on',LASTFU===r.project);});
});
dash.calc('up_changes',{title:'Changes since last sync',description:'Records whose status changed since the previous reading of the log, using the current filters.',inputs:['submittals'],fn:(s)=>filt(s).filter(r=>r.prev_group)});
const GNM={'C':'Code C','D':'Code D','Submitted':'SUB','Under review':'UR','WT':'Withdrawn','B':'Code B','On hold':'On hold','To submit':'To submit','Superseded':'Superseded'};
dash.draw('up_changed',(el)=>{
  while(el.firstChild)el.removeChild(el.firstChild);
  const g=dash.data('up_changes');if(g.status!=='ok'){const s=document.createElement('div');s.className='note';s.textContent=g.status==='error'?'Failed to load':'—';el.appendChild(s);return;}
  if(!g.data.length){const s=document.createElement('div');s.className='note';s.textContent='No status changes since the last sync for this selection.';el.appendChild(s);return;}
  const w=d3.select(el).append('div').attr('class','wrap').style('max-height','300px').style('overflow','auto');
  const t=w.append('table').attr('data-source','up_changes').attr('data-row-key','id');
  t.append('thead').append('tr').selectAll('th').data([['project','Asset'],['trn','TRN No.'],['description','Description'],['group','Status change']]).join('th').attr('data-field',d=>d[0]).text(d=>d[1]);
  const tb=t.append('tbody');
  g.data.forEach(d=>{const tr=tb.append('tr').attr('data-key',d.id).attr('class','uprow').attr('tabindex','0').on('click',()=>dash.setParams({pop:'ID:'+d.id})).on('keydown',(e)=>{if(e.key==='Enter'){e.preventDefault();dash.setParams({pop:'ID:'+d.id});}});
    tr.append('td').text(ASSET[d.project]);tr.append('td').text(d.trn||'—');tr.append('td').text(String(d.description||'').split('\n')[0].slice(0,90));
    const c=tr.append('td');c.append('span').attr('class','was').text(GNM[d.prev_group]||d.prev_group);c.append('span').text(' → ');c.append('b').text(GNM[d.group]||d.group);});
});
dash.draw('up_trend',(el)=>{
  d3.select(el).selectAll('*').remove();
  const W=460,H=200,m={t:22,r:20,b:26,l:34};
  const mx=d3.max(TREND,r=>Math.max(r.blcc,r.eleg))||10;const top=Math.ceil((mx+5)/10)*10;
  const x=d3.scalePoint().domain(TREND.map(r=>r.d)).range([m.l+16,W-m.r-16]);const y=d3.scaleLinear().domain([0,top]).range([H-m.b,m.t]);
  const svg=d3.select(el).append('svg').attr('width','100%').attr('viewBox','0 0 '+W+' '+H).attr('role','img').attr('aria-label','Pending trend with Contractor and Reviewer by sync date');
  y.ticks(4).forEach(v=>{svg.append('line').attr('x1',m.l).attr('x2',W-m.r).attr('y1',y(v)).attr('y2',y(v)).style('stroke','#d3d1ca');svg.append('text').attr('x',m.l-6).attr('y',y(v)+3).attr('text-anchor','end').style('font-size','10px').style('fill','#595750').text(v);});
  [['eleg','#595750'],['blcc','#C49061']].forEach(([k,col])=>{
    svg.append('path').attr('d',d3.line().x(r=>x(r.d)).y(r=>y(r[k]))(TREND)).style('fill','none').style('stroke',col).style('stroke-width',2.5);
    TREND.forEach(r=>{svg.append('circle').attr('cx',x(r.d)).attr('cy',y(r[k])).attr('r',4).style('fill',col);svg.append('text').attr('x',x(r.d)).attr('y',y(r[k])-8).attr('text-anchor','middle').style('font-size','11px').style('font-weight','700').style('fill','#1C1A15').text(r[k]);});});
  TREND.forEach(r=>svg.append('text').attr('x',x(r.d)).attr('y',H-8).attr('text-anchor','middle').style('font-size','11px').style('fill','#1C1A15').text(r.d));
  const lg=d3.select(el).append('div').attr('class','uleg');
  [['With Contractor','#C49061'],['With Reviewer','#595750']].forEach(([l,c])=>{const s=lg.append('span');s.append('i').style('background',c);s.append('span').text(l);});
});
dash.calc('up_review_items',{title:'Review period tracker',description:'Pending records with Contractor or Reviewer, with days in the current review and total days since first submission, longest first.',inputs:['submittals'],fn:(s)=>filt(s).filter(r=>r.review_days!=null).sort((a,b)=>b.review_days-a.review_days)});
function subjLine(d){
  let t=String(d.description||'').split('\n')[0].replace(/\s+/g,' ').trim();
  t=t.replace(/^(MAR|Material\s+Submitt?a[lk]?|Material\s+Approval\s+Request|Pre-?Qualification\s+Documents?|Prequalification\s+Document(s)?|PQD|PQQ|Method\s+Statement|MST)\b\s*(\([^)]*\))?\s*(of|for)?\s*(the\s+supply\s+of\s+)?/i,'').replace(/^(the\s+supply\s+of|supply\s+of|for)\s+/i,'');
  if(d.kind==='PQQ')t=t.replace(/^.*?\bfor\s+(the\s+)?supply(\s+and\s+apply)?\s+of\s+/i,'').replace(/^.*?\)\s*for\s+/i,'').replace(/^.*\b(Ltd|LLC|Co|Company|Est)\.?\)?\s+for\s+/i,'');
  t=t.replace(/\s+(by|from)\s+(?=[A-Z])[\s\S]*$/,'').replace(/\s*\((Reviewer\s+Fit\s*-?\s*out)\)\s*$/i,'').trim();
  let s=String(d.supplier||'').replace(/\s+/g,' ').trim();
  if(s.indexOf(' - ')>0)s=s.split(' - ').pop().trim();
  s=s.replace(/\s*\([^)]*\)/g,'').trim();
  if(/vetonit|saveto/i.test(s))s='SAVETO';
  if(t.length>90)t=t.slice(0,90).replace(/\s+\S*$/,'')+'…';
  const kind=d.kind==='PQQ'?'Manufacturer/Supplier PQQ Documents':d.kind==='MST'?'Method Statement':'Material Submittal';
  return 'DEMO ('+d.project+') | '+kind+' - '+(d.trn||d.ref||'')+(t?' for '+t:'')+(s?' by '+s:'');
}
function mailText(d){
  const since=d.review_from?fdt(d.review_from):'';
  if(d.bic==='Contractor')return {hi:'Dear Team,',intro:'For your action: the consultant comments on the submittal below were received on '+since+' ('+d.review_days+' days ago) and are still open with Contractor. Kindly advise the status of the revision and resubmission.'};
  return {hi:'Dear Sir,',intro:'A kind reminder on the submittal below, which has been with Reviewer / consultant for review for '+d.review_days+' days (since '+since+'). Could you please share the current review status or the document control transmittal?'};
}
function mailHtml(d){
  const h=(s)=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>');
  const m=mailText(d);
  const F="font-family:Arial,sans-serif;font-size:13px;color:#1C1A15;";
  const TD="border:1px solid #D3D1CA;padding:6px 8px;vertical-align:top;font-family:Arial,sans-serif;font-size:12px;color:#1C1A15;";
  const TH="border:1px solid #1C1A15;padding:7px 8px;background:#1C1A15;color:#FAFAF8;font-family:Arial,sans-serif;font-size:12px;text-align:left;vertical-align:top;";
  const info=[['Official Reference No.',d.ref||' '],[d.kind==='MAR'?'MAT Description':'Scope',d.description],['Supplier / Manufacturer',d.supplier],['Asset',ASSET[d.project]],['Contractor Initial Submission Date',fdt(d.blcc_date)],['Date Reviewer Received',fdt(d.ea_date)],['Ball in Court',{'Contractor':'Contractor','Reviewer':'Reviewer / consultant'}[d.bic]||d.bic]].filter(x=>x[1]).map(([k,v])=>'<b>'+h(k)+'</b><br>'+h(v)).join('<br>')+(d.link&&/^https?:\/\//i.test(d.link)?"<br><b>Dropbox Source Link</b><br><a href='"+h(d.link).replace(/'/g,'%27')+"' style='display:inline-block;background:#1C1A15;color:#EDEDEB;padding:2px 8px;border-radius:3px;text-decoration:none;font-size:12px;'>Open in Dropbox</a>":'');
  return "<div style='"+F+"'>"+h(m.hi)+"<br><br>"+h(m.intro)+"<br><br></div>"+
   "<table cellpadding='0' cellspacing='0' width='92%' style='width:92%;border-collapse:collapse;table-layout:fixed;'><tr><th style='"+TH+"width:11%'>Code Status</th><th style='"+TH+"width:21%'>Submittal Information</th><th style='"+TH+"width:28%'>Consultant / Reviewer Comments</th><th style='"+TH+"width:28%'>Contractor Remarks and Action Taken</th><th style='"+TH+"width:12%'>TRN No.</th></tr>"+
   "<tr><td style='"+TD+"background:#1C1A15;color:#FAFAF8;font-weight:bold'>"+h(LABEL[d.group]||STL(d))+"</td><td style='"+TD+"background:#E3E2DD'>"+info+"</td><td style='"+TD+"background:#FAFAF8'>"+h(d.consultant_comments||'—')+"</td><td style='"+TD+"background:#EDEDEB'>"+h(d.blcc_remarks||'—')+"</td><td style='"+TD+"background:#E3E2DD;white-space:nowrap'>"+h(d.trn||'—')+"</td></tr></table>"+
   "<div style='"+F+"'><br>Thank you.<br><br>Best regards,<br>"+h(PREP)+"<br>Document Controller</div>";
}
function copyMail(btn,d){
  const html=mailHtml(d);const m=mailText(d);
  const plain=m.hi+'\n\n'+m.intro+'\n\nCode Status: '+(LABEL[d.group]||STL(d))+'\nOfficial Reference No.: '+(d.ref||'—')+'\nTRN No.: '+(d.trn||'—')+'\n\nThank you.\n\nBest regards,\n'+PREP+'\nDocument Controller';
  const done=()=>{btn.textContent='Copied — paste in Gmail';setTimeout(()=>{btn.textContent='⧉ Copy email';},2000);};
  const legacy=()=>{const box=document.createElement('div');box.contentEditable='true';box.style.cssText='position:fixed;left:-9999px;top:0;';box.innerHTML=html;document.body.appendChild(box);const r=document.createRange();r.selectNodeContents(box);const s=window.getSelection();s.removeAllRanges();s.addRange(r);let ok=false;try{ok=document.execCommand('copy');}catch(e){}s.removeAllRanges();box.remove();ok?done():(btn.textContent='Copy failed');};
  if(window.ClipboardItem&&navigator.clipboard&&navigator.clipboard.write){navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([plain],{type:'text/plain'})})]).then(done,legacy);}else legacy();
}
function draftHref(d){
  const desc=String(d.description||'').split('\n')[0];
  const info='Code Status: '+(LABEL[d.group]||STL(d))+'\nOfficial Reference No.: '+(d.ref||'—')+'\n'+(d.kind==='MAR'?'MAT Description: ':'Scope: ')+desc+'\nSupplier / Manufacturer: '+(d.supplier||'—')+'\nAsset: '+ASSET[d.project]+'\nTRN No.: '+(d.trn||'—')+(d.link?'\nDropbox Link: '+d.link:'');
  const since=d.review_from?fdt(d.review_from):'';
  let su,body;
  if(d.bic==='Contractor'){su=subjLine(d);
    body='Dear Team,\n\nFor your action: the consultant comments on the submittal below were received on '+since+' ('+d.review_days+' days ago) and are still open with Contractor. Kindly advise the status of the revision and resubmission.\n\n'+info+'\n\nThank you.\n\nBest regards,\n'+PREP+'\nDocument Controller';}
  else{su=subjLine(d);
    body='Dear Sir,\n\nA kind reminder on the submittal below, which has been with Reviewer / consultant for review for '+d.review_days+' days (since '+since+'). Could you please share the current review status or the document control transmittal?\n\n'+info+'\n\nThank you.\n\nBest regards,\n'+PREP+'\nDocument Controller';}
  return 'https://mail.google.com/mail/?view=cm&fs=1&su='+encodeURIComponent(su)+'&body='+encodeURIComponent(body);
}
function draftLink(sel,d){const a=sel.append('a').attr('class','draft').attr('target','_blank').attr('rel','noopener').attr('title','Preview a sample follow-up email').text('Preview follow-up');a.node().setAttribute('href','#email-preview');a.on('click.preview',(e)=>{e.preventDefault();window.alert('Sample follow-up email\n\nSubject: '+subjLine(d)+'\n\n'+mailText(d).intro);});
  a.classed('done',DONE.has('d:'+d.id)).on('click',(e)=>{e.stopPropagation();markDone('d:'+d.id);a.classed('done',true);});
  const cb=sel.append('button').attr('type','button').attr('class','draft cpm').attr('title','Copies the reminder with the coloured table — paste it into the Gmail draft body').text('⧉ Copy email');
  cb.classed('done',DONE.has('c:'+d.id)).on('click',(e)=>{e.stopPropagation();markDone('c:'+d.id);cb.classed('done',true);copyMail(cb.node(),d);});
  return a;}
dash.draw('up_review',(el)=>{
  while(el.firstChild)el.removeChild(el.firstChild);
  const g=dash.data('up_review_items');if(g.status!=='ok'){const s=document.createElement('div');s.className='note';s.textContent=g.status==='error'?'Failed to load':'—';el.appendChild(s);return;}
  if(!g.data.length){const s=document.createElement('div');s.className='note';s.textContent='No pending records with Contractor or Reviewer for this selection.';el.appendChild(s);return;}
  const n=g.data.filter(r=>r.review_days>FU).length;
  const sm=d3.select(el).append('div').style('font-size','13px').style('margin-bottom','8px');
  sm.append('b').text(n);sm.append('span').text(' of '+g.data.length+' pending items have been in their current review for more than '+FU+' days and are tagged "Follow up".');
  const w=d3.select(el).append('div').attr('class','wrap').style('max-height','420px').style('overflow','auto');
  const t=w.append('table').attr('data-source','up_review_items').attr('data-row-key','id');
  t.append('thead').append('tr').selectAll('th').data([['review_days',''],['trn','TRN No.'],['project','Asset'],['group','Code'],['bic','With'],['review_days','Review period'],['total_days','Total since first submission'],['description','Description'],['','']]).join('th').attr('data-field',d=>d[0]||null).text(d=>d[1]);
  const tb=t.append('tbody');
  g.data.forEach(d=>{const tr=tb.append('tr').attr('data-key',d.id).attr('class','uprow');
    const open=()=>dash.setParams({pop:'ID:'+d.id});
    tr.append('td').append('span').attr('class',d.review_days>FU?'ftag':'okt').text(d.review_days>FU?'Follow up':'In review');
    tr.append('td').text(d.trn||'—').on('click',open);tr.append('td').text(ASSET[d.project]).on('click',open);
    tr.append('td').text((GNM[d.group]||d.group)).on('click',open);tr.append('td').text(HOLD(d)).on('click',open);
    const rp=tr.append('td').on('click',open);rp.append('b').text(d.review_days+' days with '+HOLD(d));rp.append('br');rp.append('span').style('font-size','11px').style('color','#595750').text('since '+d.review_basis+', '+fdt(d.review_from));
    const tt=tr.append('td').on('click',open);if(d.total_days!=null){tt.append('b').text(d.total_days+' days');tt.append('br');tt.append('span').style('font-size','11px').style('color','#595750').text('since '+fdt(d.total_from));}else tt.text('—');
    tr.append('td').text(String(d.description||'').split('\n')[0].slice(0,90)).on('click',open);
    draftLink(tr.append('td'),d);});
});
dash.calc('up_suppliers',{title:'Supplier view',description:'Pending records with Contractor or Reviewer grouped by supplier, using the current filters.',inputs:['submittals'],fn:(s)=>{
  const m=new Map();filt(s).filter(r=>+r.pending===1&&(r.bic==='Contractor'||r.bic==='Reviewer')).forEach(r=>{const k=supName(r.supplier);const o=m.get(k)||{supplier:k,blcc:0,elegancia:0,total:0};o[r.bic==='Contractor'?'blcc':'elegancia']++;o.total++;m.set(k,o);});
  return Array.from(m.values()).sort((a,b)=>b.total-a.total||(a.supplier<b.supplier?-1:1));
}});
dash.draw('up_supplier',(el)=>{
  while(el.firstChild)el.removeChild(el.firstChild);
  const g=dash.data('up_suppliers');if(g.status!=='ok'){const s=document.createElement('div');s.className='note';s.textContent=g.status==='error'?'Failed to load':'—';el.appendChild(s);return;}
  if(!g.data.length){const s=document.createElement('div');s.className='note';s.textContent='No pending records for this selection.';el.appendChild(s);return;}
  const mx=d3.max(g.data,r=>r.total)||1;
  const box=d3.select(el).append('div').style('max-height','360px').style('overflow','auto');
  g.data.forEach(r=>{const row=box.append('div').attr('class','supr').attr('role','button').attr('tabindex','0').attr('title','Click to see these records');
    if(LASTSUP===r.supplier)row.classed('on',true);
    const go=()=>{LASTSUP=r.supplier;dash.setParams({pop:'SUP:'+r.supplier});};row.on('click',go).on('keydown',(e)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go();}});
    row.append('div').text(r.supplier);
    const b=row.append('div').attr('class','supb');b.append('i').style('width',(r.blcc/mx*100)+'%').style('background','#C49061');b.append('i').style('width',(r.elegancia/mx*100)+'%').style('background','#595750');
    const v=row.append('div').attr('class','supv');v.append('b').text(r.total);v.append('span').text('  ('+r.blcc+' Contractor · '+r.elegancia+' Reviewer)');});
  const lg=d3.select(el).append('div').attr('class','uleg');
  [['With Contractor','#C49061'],['With Reviewer','#595750']].forEach(([l,c])=>{const s=lg.append('span');s.append('i').style('background',c);s.append('span').text(l);});
});
