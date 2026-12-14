/* Painel BI — Minhas finanças
   Lê os dados do app por window.MF (definido no index.html) e desenha tudo em SVG/HTML, sem bibliotecas.
   Segmentadores (período, pessoa, categoria, cartão, tipo) + clique nos gráficos para cruzar filtros, como no Power BI. */
(()=>{
const S={p:'6',from:'',to:'',pes:'todos',cat:'todas',car:'todos',tip:'todos',dim:'tipo',drill:null};
const $=id=>document.getElementById(id);
const X=new Proxy({},{get:(_,k)=>window.MF[k]});
const TC={Fixos:'#3457d5',Parcelados:'#9677d9',Avulsos:'#ff7d52'};
const PX=['#3457d5','#ff7d52','#62bd73','#9677d9','#e4bc4c','#4fb6c9','#e46f9a'];
const DOW=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'],DOWL=['domingos','segundas','terças','quartas','quintas','sextas','sábados'];
const sum=a=>a.reduce((s,x)=>s+(+x||0),0),sv=a=>sum(a.map(l=>l.valor));
const uniq=a=>{const s=new Set();return a.filter(l=>!s.has(l.id)&&s.add(l.id))};
const median=a=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const sd=a=>{if(a.length<2)return 0;const m=sum(a)/a.length;return Math.sqrt(sum(a.map(v=>(v-m)**2))/a.length)};
const kf=v=>{const a=Math.abs(v),s=a>=1e6?(a/1e6).toFixed(1).replace('.',',')+'M':a>=1e4?Math.round(a/1e3)+'k':a>=1e3?(a/1e3).toFixed(1).replace('.',',')+'k':String(Math.round(a));return(v<0?'−':'')+s};
const nice=x=>{const p=10**Math.floor(Math.log10(x||1)),f=x/p;return(f<=1?1:f<=2?2:f<=5?5:10)*p};
const f1=x=>+x.toFixed(1);
const ml=k=>`${X.MES[X.mi(k)%12]}/${k.slice(2,4)}`,mll=k=>`${X.MESL[X.mi(k)%12]} de ${k.slice(0,4)}`;
const pc=v=>(v*100).toFixed(1).replace('.',',')+'%';
const tipTxt=l=>l.tipo==='parcelado'?`Parcela ${Math.max(1,Math.min(l.parcelas,X.mi(X.todayK)-X.mi(l.inicio)+1))}/${l.parcelas}`:l.tipo==='fixo'?'Fixo':'Avulso';
const dayOf=l=>{const [y,m,d]=l.data.split('-').map(Number);return new Date(y,m-1,d)};

/* ---------- período e filtros ---------- */
function months(){const t=X.mi(X.todayK);let a,b;
  switch(S.p){case '3':a=t-2;b=t;break;case '6':a=t-5;b=t;break;case '12':a=t-11;b=t;break;
    case 'ano':a=X.mi(X.todayK.slice(0,4)+'-01');b=a+11;break;case 'fut':a=t;b=t+11;break;
    case 'tudo':{const ini=X.L.filter(l=>l.inicio).map(l=>X.mi(l.inicio));a=ini.length?Math.min(...ini):t-5;const ends=X.L.filter(l=>l.tipo==='parcelado'&&l.inicio).map(l=>X.mi(l.inicio)+(l.parcelas||1)-1);b=Math.min(t+24,Math.max(t,...ends));break}
    default:a=S.from?X.mi(S.from):t-5;b=S.to?X.mi(S.to):t;if(b<a)[a,b]=[b,a]}
  if(b-a>59)a=b-59;return Array.from({length:b-a+1},(_,i)=>X.mk(a+i))}
const bf=(l,noPes)=>(noPes||S.pes==='todos'||(S.pes==='Eu'?X.isEu(l):l.pessoa===S.pes))&&(S.cat==='todas'||(l.cat||'Outros')===S.cat)&&(S.car==='todos'||(l.cartao||'Sem cartão')===S.car)&&(S.tip==='todos'||l.tipo===S.tip);

/* ---------- modelo de dados ---------- */
let C;
function build(){const cache={},im=k=>cache[k]||(cache[k]=X.inMonth(k));
  const row=k=>{const it=im(k),f=it.filter(l=>bf(l)),mine=it.filter(X.isEu),ter=it.filter(l=>!X.isEu(l)&&bf(l,1));
    return{k,proj:k>X.todayK,it,f,mine,ter,tot:sv(f),eu:sv(mine),fix:sv(mine.filter(l=>l.tipo==='fixo')),par:sv(mine.filter(l=>l.tipo==='parcelado')),avu:sv(mine.filter(l=>l.tipo==='avulso')),ren:X.sum(X.rendaCalc(k))}};
  const Mall=months(),Mv=S.drill&&Mall.includes(S.drill)?[S.drill]:Mall,n=Mv.length;
  const prevMs=Array.from({length:n},(_,i)=>X.mk(X.mi(Mv[0])-n+i));
  C={im,row,Mall,Mv,rowsAll:Mall.map(row),rowsV:Mv.map(row),prevRows:prevMs.map(row)}}
function calc(rows){const A=rows.filter(r=>!r.proj),B=A.length?A:rows,nb=B.length||1,tots=B.map(r=>r.tot);
  const byT=t=>rows.reduce((s,r)=>s+sv(r.f.filter(l=>l.tipo===t)),0);
  const items=uniq(rows.flatMap(r=>r.f)),avu=uniq(rows.flatMap(r=>r.f.filter(l=>l.tipo==='avulso')));
  const days=sum(B.map(r=>r.k===X.todayK?X.now.getDate():X.daysIn(r.k))),avuB=sum(B.map(r=>sv(r.f.filter(l=>l.tipo==='avulso'))));
  const dow=Array(7).fill(0),dom=Array(31).fill(0);avu.filter(l=>l.data).forEach(l=>{dow[dayOf(l).getDay()]+=l.valor;dom[+l.data.slice(8,10)-1]+=l.valor});
  const total=sum(rows.map(r=>r.tot)),mean=sum(tots)/nb;
  const mx=rows.reduce((a,r)=>!a||r.tot>a.tot?r:a,null),mnA=B.filter(r=>r.tot>0).reduce((a,r)=>!a||r.tot<a.tot?r:a,null);
  const ren=sum(rows.map(r=>r.ren)),eu=sum(rows.map(r=>r.eu)),withRen=B.filter(r=>r.ren>0);
  let rec=0,pend=0,atr=0;const dev={};
  rows.forEach(r=>{if(r.k<X.COB_DESDE||r.k>X.todayK)return;const g={};r.ter.forEach(l=>(g[l.pessoa]??=[]).push(l));
    Object.entries(g).forEach(([p,a])=>{const v=sv(a),st=X.vencStatus(r.k,p);if(st==='pago')rec+=v;else{pend+=v;dev[p]=(dev[p]||0)+v;if(st==='atrasado')atr+=v}})});
  return{total,mean,median:median(tots),cv:mean?sd(tots)/mean:0,mx,mnA,nb,nProj:rows.length-A.length,items,avu,
    ticket:avu.length?sv(avu)/avu.length:0,maxAvu:avu.reduce((a,l)=>!a||l.valor>a.valor?l:a,null),dayAvg:days?avuB/days:0,dow,dom,
    ren,eu,sobra:ren-eu,poup:ren?(ren-eu)/ren:0,comp:withRen.length?sum(withRen.map(r=>r.eu/r.ren))/withRen.length:0,
    red:B.filter(r=>r.eu>r.ren).length,fixT:byT('fixo'),parT:byT('parcelado'),avuT:byT('avulso'),
    compFix:withRen.length?sum(withRen.map(r=>(r.fix+r.par)/r.ren))/withRen.length:0,
    ter:sum(rows.map(r=>sv(r.ter))),rec,pend,atr,taxa:rec+pend?rec/(rec+pend):null,top:Object.entries(dev).sort((a,b)=>b[1]-a[1])[0]}}
function catAgg(rows){const per={};rows.forEach((r,i)=>r.f.forEach(l=>{const c=l.cat||'Outros';(per[c]??=rows.map(()=>0))[i]+=l.valor}));
  const tot=Object.fromEntries(Object.entries(per).map(([c,a])=>[c,sum(a)]));return{per,tot,names:Object.keys(tot).sort((a,b)=>tot[b]-tot[a])}}
const debtAt=(k,pred)=>{const t=X.mi(k);return X.L.filter(l=>l.tipo==='parcelado'&&l.inicio&&pred(l)).reduce((s,l)=>{const end=X.mi(l.inicio)+(l.parcelas||1)-1;return end>t?s+(end-Math.max(t,X.mi(l.inicio)-1))*l.valor:s},0)};

/* ---------- peças visuais (SVG) ---------- */
const tipOf=(c,i,series,lines)=>{const parts=[c.tip||c.label];const sr=series.map(s=>[s.name,s.v[i]||0]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  sr.forEach(([n,v])=>parts.push(`${n}: ${X.brl(v)}`));if(series.length>1&&sr.length)parts.push(`Total: ${X.brl(sum(sr.map(x=>x[1])))}`);
  lines.forEach(l=>{if(l.v[i]!=null)parts.push(`${l.name}: ${X.brl(l.v[i])}`)});if(c.proj)parts.push('(projeção)');return parts.join('\n')};
function stack(cols,series,lines,o={}){const W=o.w||760,H=o.h||260,pl=44,pr=10,pt=10,pb=26,iw=W-pl-pr,ih=H-pt-pb,n=cols.length||1;
  const tots=cols.map((_,i)=>series.reduce((s,x)=>s+(x.v[i]||0),0)),lv=lines.flatMap(l=>l.v).filter(v=>v!=null);
  let max=Math.max(1,...tots,...lv),min=Math.min(0,...lv);const st=nice((max-min)/4);max=Math.ceil(max/st)*st;min=Math.floor(min/st)*st;if(max===min)max=min+st;
  const y=v=>f1(pt+ih*(1-(v-min)/(max-min))),bw=iw/n,cx=i=>f1(pl+bw*(i+.5)),w=Math.min(44,bw*.64);
  let s=`<svg class="bisvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${X.esc(o.label||'Gráfico')}"><defs><pattern id="bihat" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="6" fill="#fff" opacity=".6"/></pattern></defs>`;
  for(let v=min;v<=max+st/1e3;v+=st)s+=`<line x1="${pl}" x2="${W-pr}" y1="${y(v)}" y2="${y(v)}" stroke="${Math.abs(v)<st/1e3?'#cfd2d9':'#eeeeea'}"/><text x="${pl-6}" y="${f1(+y(v)+4)}" text-anchor="end" class="ax">${kf(v)}</text>`;
  cols.forEach((c,i)=>{if(c.sel)s+=`<rect x="${f1(pl+bw*i)}" y="${pt}" width="${f1(bw)}" height="${ih}" fill="#eff2ff"/>`;
    let acc=0;series.forEach(x=>{const v=x.v[i]||0;if(v<=0)return;const y1=y(acc+v),h=y(acc)-y1;s+=`<rect x="${f1(cx(i)-w/2)}" y="${y1}" width="${f1(w)}" height="${f1(Math.max(0,h-.6))}" rx="2" fill="${x.color}"/>`;acc+=v});
    if(c.proj&&acc>0)s+=`<rect x="${f1(cx(i)-w/2)}" y="${y(acc)}" width="${f1(w)}" height="${f1(y(0)-y(acc))}" fill="url(#bihat)"/>`;
    if(!o.show||o.show(i))s+=`<text x="${cx(i)}" y="${H-8}" text-anchor="middle" class="ax${c.sel?' b':''}">${X.esc(c.label)}</text>`});
  lines.forEach(l=>{let d='',pen=false;l.v.forEach((v,i)=>{if(v==null){pen=false;return}d+=`${pen?'L':'M'}${cx(i)} ${y(v)}`;pen=true});
    s+=`<path d="${d}" fill="none" stroke="${l.color}" stroke-width="2" ${l.dash?`stroke-dasharray="${l.dash}"`:''} stroke-linejoin="round" stroke-linecap="round"/>`;
    if(n<=16)l.v.forEach((v,i)=>{if(v!=null)s+=`<circle cx="${cx(i)}" cy="${y(v)}" r="2.6" fill="#fff" stroke="${l.color}" stroke-width="1.6"/>`})});
  cols.forEach((c,i)=>{s+=`<rect x="${f1(pl+bw*i)}" y="${pt}" width="${f1(bw)}" height="${ih}" fill="transparent"${c.m?` data-m="${c.m}" style="cursor:pointer"`:''} data-tip="${X.esc(tipOf(c,i,series,lines))}"/>`});
  return`<div class="chw">${s}</svg></div>`}
const legend=(series,lines)=>`<div class="bleg">${series.map(s=>`<span><i style="background:${s.color}"></i>${X.esc(s.name)}</span>`).join('')}${lines.map(l=>`<span><i class="ln" style="border-top:2px ${l.dash?'dashed':'solid'} ${l.color}"></i>${X.esc(l.name)}</span>`).join('')}</div>`;
function bars(labels,vals,o={}){const W=o.w||360,H=170,pl=6,pr=6,pt=18,pb=22,iw=W-pl-pr,ih=H-pt-pb,max=Math.max(1,...vals),n=vals.length,bw=iw/n,w=bw*.66,mx=vals.indexOf(Math.max(...vals));
  let s=`<svg class="bisvg${W<=360?' sm':''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${X.esc(o.label||'Gráfico')}"><line x1="${pl}" x2="${W-pr}" y1="${H-pb}" y2="${H-pb}" stroke="#cfd2d9"/>`;
  vals.forEach((v,i)=>{const h=v/max*ih,x=pl+bw*i+(bw-w)/2,hi=i===mx&&v>0;
    s+=`<rect x="${f1(x)}" y="${f1(H-pb-h)}" width="${f1(w)}" height="${f1(Math.max(0,h))}" rx="2" fill="${hi?'#ff7d52':'#cad2f8'}"/>`;
    if(v>0&&(n<=8||hi))s+=`<text x="${f1(x+w/2)}" y="${f1(H-pb-h-5)}" text-anchor="middle" class="ax b">${kf(v)}</text>`;
    if(o.show?o.show(i):true)s+=`<text x="${f1(x+w/2)}" y="${H-7}" text-anchor="middle" class="ax">${labels[i]}</text>`;
    s+=`<rect x="${f1(pl+bw*i)}" y="${pt}" width="${f1(bw)}" height="${ih}" fill="transparent" data-tip="${X.esc(`${o.tipL?o.tipL(i):labels[i]}\n${X.brl(v)}`)}"/>`});return`<div class="chw">${s}</svg></div>`}
function water(steps){const W=520,H=240,pl=8,pr=8,pt=24,pb=34,iw=W-pl-pr,ih=H-pt-pb;let run=0;
  const bs=steps.map(s=>{if(s.t){run=s.v;return{...s,a:0,b:s.v}}const a=run;run+=s.v;return{...s,a,b:run}});
  const all=bs.flatMap(b=>[b.a,b.b,0]),max=Math.max(...all),min=Math.min(...all),y=v=>f1(pt+ih*(1-(v-min)/((max-min)||1))),bw=iw/bs.length,w=Math.min(64,bw*.66);
  let s=`<svg class="bisvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Da renda até a sobra"><line x1="${pl}" x2="${W-pr}" y1="${y(0)}" y2="${y(0)}" stroke="#cfd2d9"/>`;
  bs.forEach((b,i)=>{const x=pl+bw*i+(bw-w)/2,top=Math.min(b.a,b.b),bot=Math.max(b.a,b.b);
    s+=`<rect x="${f1(x)}" y="${y(bot)}" width="${f1(w)}" height="${f1(Math.max(2,y(top)-y(bot)))}" rx="3" fill="${b.c}" data-tip="${X.esc(`${b.l}\n${X.brl(Math.abs(b.v))}`)}"/>`;
    s+=`<text x="${f1(x+w/2)}" y="${f1(y(bot)-6)}" text-anchor="middle" class="ax b">${b.t?'':b.v<0?'−':''}${kf(Math.abs(b.v))}</text><text x="${f1(x+w/2)}" y="${H-12}" text-anchor="middle" class="ax">${b.l}</text>`;
    if(i<bs.length-1)s+=`<line x1="${f1(x+w)}" x2="${f1(x+bw)}" y1="${y(b.b)}" y2="${y(b.b)}" stroke="#c9ccd3" stroke-dasharray="3 3"/>`});return`<div class="chw">${s}</svg></div>`}
const spark=(a,c)=>{const mx=Math.max(1,...a),n=a.length;if(n<2)return'';return`<svg class="spk" viewBox="0 0 70 22"><polyline fill="none" stroke="${c}" stroke-width="1.6" stroke-linejoin="round" points="${a.map((v,i)=>`${f1(i/(n-1)*68+1)},${f1(20-v/mx*18)}`).join(' ')}"/></svg>`};
function cal(rows){const av=uniq(rows.flatMap(r=>r.f.filter(l=>l.tipo==='avulso'&&l.data)));const by={};av.forEach(l=>by[l.data]=(by[l.data]||0)+l.valor);
  const k0=rows[0].k,k1=rows[rows.length-1].k,t=new Date(X.now.getFullYear(),X.now.getMonth(),X.now.getDate());let start=new Date(+k0.slice(0,4),+k0.slice(5,7)-1,1),end=new Date(+k1.slice(0,4),+k1.slice(5,7),0);if(end>t)end=t;
  if(end<start||!av.length)return'<div class="empty">Nenhum gasto avulso com data neste recorte.</div>';
  if((end-start)/864e5>371)start=new Date(end.getFullYear(),end.getMonth(),end.getDate()-371);
  const vals=Object.values(by).sort((a,b)=>a-b),q=p=>vals[Math.min(vals.length-1,Math.floor(p*vals.length))],th=[q(.25),q(.5),q(.75)],CL=['#dfe5fb','#b4c1f3','#7d94e8','#3457d5'];
  const weeks=Math.ceil(((end-start)/864e5+1+start.getDay())/7),P=weeks<=30?24:16,Z=P-3;
  let s='',idx=0,cols=0,lastM=-1;
  for(let d=new Date(start);d<=end;d.setDate(d.getDate()+1),idx++){const pos=idx+start.getDay(),c=Math.floor(pos/7),r=pos%7,iso=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,v=by[iso]||0;cols=c+1;
    if(d.getMonth()!==lastM&&(d.getDate()<=7)){s+=`<text x="${30+c*P}" y="10" class="ax">${X.MES[d.getMonth()]}</text>`;lastM=d.getMonth()}
    const lv=!v?-1:v<=th[0]?0:v<=th[1]?1:v<=th[2]?2:3;
    s+=`<rect x="${30+c*P}" y="${16+r*P}" width="${Z}" height="${Z}" rx="${Z>14?4:3}" fill="${lv<0?'#f1f2ee':CL[lv]}" data-tip="${X.esc(`${d.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'short'})}\n${v?X.brl(v):'Sem gastos avulsos'}`)}"/>`}
  [1,3,5].forEach(r=>s+=`<text x="0" y="${16+r*P+Z*.7}" class="ax">${DOW[r]}</text>`);
  return`<div class="calw"><svg class="bisvg cal" style="width:${34+cols*P}px;max-width:none" viewBox="0 0 ${34+cols*P} ${20+7*P}">${s}</svg></div><div class="bleg" style="justify-content:flex-start"><span>Menos</span>${['#f1f2ee',...CL].map(c=>`<i style="background:${c};border-radius:3px"></i>`).join('')}<span>Mais</span></div>`}

/* ---------- blocos de HTML ---------- */
const box=(w,t,sub,body,right)=>`<section class="box s${w}"><div class="bh"><div><h3>${t}</h3>${sub?`<p>${sub}</p>`:''}</div>${right||''}</div><div class="bpad">${body}</div></section>`;
const tbl=(head,rows,o={})=>`<div class="tw"><table class="bt"><thead><tr>${head.map((h,i)=>`<th${o.num&&o.num.includes(i)?' class="n"':''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')||`<tr><td colspan="${head.length}" class="empty">Sem dados neste recorte.</td></tr>`}</tbody></table></div>`;
const dl=(a,b,goodUp)=>{if(!b||!isFinite(a)||!isFinite(b))return'';const p=(a-b)/Math.abs(b);if(Math.abs(p)<.0005)return'';return`<em class="dl ${(p>0)===goodUp?'good':'bad'}">${p>0?'▲':'▼'} ${pc(Math.abs(p))} vs. período anterior</em>`};
const kc=(l,v,s,d)=>`<div class="kpi"><span>${l}</span><b>${v}</b><small>${s||'&nbsp;'}</small>${d||''}</div>`;
const strip=(t,cards)=>`<h4 class="bih">${t}</h4><div class="kgrid">${cards.join('')}</div>`;
const B=v=>X.brl(v);

function slicers(){const ps=['Eu',...X.people()],cats=[...new Set([...X.CATS,...X.L.map(l=>l.cat||'Outros')])],cars=[...new Set(X.L.map(l=>l.cartao||'Sem cartão'))].sort();
  const P=[['3','3 meses'],['6','6 meses'],['12','12 meses'],['ano','Ano '+X.todayK.slice(0,4)],['fut','Próx. 12 meses'],['tudo','Tudo'],['custom','Personalizado']];
  const sel=(id,l,opts,val)=>`<label class="fs"><span>${l}</span><select data-sel="${id}">${opts.map(([v,t])=>`<option value="${X.esc(v)}"${v===val?' selected':''}>${X.esc(t)}</option>`).join('')}</select></label>`;
  const act=S.pes!=='todos'||S.cat!=='todas'||S.car!=='todos'||S.tip!=='todos'||S.drill;
  return`<section class="box slc"><div class="pills" style="margin:0">${P.map(([v,t])=>`<button class="pill all${S.p===v?' on':''}" data-p="${v}">${t}</button>`).join('')}${S.p==='custom'?`<span class="rng"><input type="month" data-rng="from" value="${S.from||C.Mall[0]}" aria-label="De"><i>até</i><input type="month" data-rng="to" value="${S.to||C.Mall[C.Mall.length-1]}" aria-label="Até"></span>`:''}</div>
    <div class="fsel">${sel('pes','Pessoa',[['todos','Todas'],...ps.map(p=>[p,X.pname(p)])],S.pes)}${sel('cat','Categoria',[['todas','Todas'],...cats.map(c=>[c,c])],S.cat)}${sel('car','Cartão / pagamento',[['todos','Todos'],...cars.map(c=>[c,c])],S.car)}${sel('tip','Tipo',[['todos','Todos'],['fixo','Fixos'],['parcelado','Parcelados'],['avulso','Avulsos']],S.tip)}
    ${S.drill?`<button class="chip" data-clr="drill">Mês: ${mll(S.drill)} ✕</button>`:''}${act?`<button class="btn" data-clr="all">Limpar filtros</button>`:''}<span class="push"></span><button class="btn" data-act="csv">${X.ic('download',15)}CSV</button><button class="btn" data-act="print">Imprimir / PDF</button></div>
    <p class="scope">${C.Mall.length} ${C.Mall.length>1?'meses':'mês'} · ${ml(C.Mall[0])} a ${ml(C.Mall[C.Mall.length-1])}${S.drill?` · foco em ${mll(S.drill)} (clique no mês de novo para soltar)`:' · clique em uma barra, categoria ou pessoa para cruzar os filtros'}${C.rowsAll.some(r=>r.proj)?' · barras listradas = projeção (fixos e parcelas já conhecidos)':''}</p></section>`}

function insights(cur,prev,cat,pcat){const I=[];const add=(i,t)=>I.push(`<li><i>${X.ic(i,16)}</i><span>${t}</span></li>`);
  if(cat.names.length){const c=cat.names[0],tt=sum(Object.values(cat.tot));add('chart',`<b>${X.esc(c)}</b> é a maior categoria: ${pc(cat.tot[c]/tt)} dos gastos (${B(cat.tot[c])}).`);
    let a=0,k=0;cat.names.forEach((n,i)=>{a+=cat.tot[n];if(a/tt<.8)k=i+1});if(cat.names.length>3)add('info',`${Math.min(cat.names.length,k+1)} de ${cat.names.length} categorias respondem por 80% do gasto (regra de Pareto).`)}
  const dif=cat.names.map(n=>[n,cat.tot[n]-(pcat.tot[n]||0)]).filter(x=>pcat.names.length);const up=dif.sort((a,b)=>b[1]-a[1])[0],dn=[...dif].sort((a,b)=>a[1]-b[1])[0];
  if(up&&up[1]>0)add('alert',`<b>${X.esc(up[0])}</b> foi a que mais subiu: +${B(up[1])} vs. o período anterior.`);
  if(dn&&dn[1]<0)add('check',`<b>${X.esc(dn[0])}</b> foi a que mais caiu: −${B(-dn[1])} vs. o período anterior.`);
  if(cur.ren>0){add(cur.sobra>=0?'check':'alert',cur.sobra>=0?`Você ficou com <b>${B(cur.sobra)}</b> de sobra (${pc(cur.poup)} da renda).`:`Seus gastos passaram da renda em <b>${B(-cur.sobra)}</b> no período.`);
    if(cur.compFix>0)add(cur.compFix>.6?'alert':'info',`Fixos + parcelas comprometem em média <b>${pc(cur.compFix)}</b> da renda${cur.compFix>.6?' — acima de 60% sobra pouco espaço para imprevistos':''}.`)}
  const mxd=cur.dow.indexOf(Math.max(...cur.dow));if(cur.dow[mxd]>0)add('calendar',`Nos avulsos, você gasta mais às <b>${DOWL[mxd]}</b> (${B(cur.dow[mxd])} no total).`);
  const t=X.mi(X.todayK),lib=sum(X.L.filter(l=>l.tipo==='parcelado'&&l.inicio&&X.isEu(l)&&X.mi(l.inicio)+l.parcelas-1>=t&&X.mi(l.inicio)+l.parcelas-1<t+3).map(l=>l.valor));
  if(lib)add('check',`<b>${B(lib)}/mês</b> em parcelas suas terminam nos próximos 3 meses.`);
  if(cur.pend>0)add('people',`<b>${B(cur.pend)}</b> a receber de outras pessoas${cur.atr?`, sendo <b>${B(cur.atr)}</b> em atraso`:''}${cur.top?` (maior pendência: ${X.esc(X.pname(cur.top[0]))}, ${B(cur.top[1])})`:''}.`);
  return`<section class="box ins"><div class="bh"><div><h3>Leitura automática</h3><p>O que os números do recorte estão dizendo</p></div></div><ul>${I.join('')||'<li><span>Sem dados suficientes neste recorte.</span></li>'}</ul></section>`}

function kpis(c,p){const n1=c.mx?`${ml(c.mx.k)}`:'—',eu=X.pname('Eu');
  const part=(v)=>c.total?pc(v/c.total)+' do total':'—';
  return strip('Gastos',[
    kc('Total no período',B(c.total),c.nProj?`inclui ${c.nProj} ${c.nProj>1?'meses projetados':'mês projetado'}`:`${C.Mv.length} ${C.Mv.length>1?'meses':'mês'}`,dl(c.total,p.total,false)),
    kc('Média por mês',B(c.mean),`${c.nb} ${c.nb>1?'meses realizados':'mês realizado'}`,dl(c.mean,p.mean,false)),
    kc('Mediana mensal',B(c.median),'metade dos meses abaixo disso',dl(c.median,p.median,false)),
    kc('Maior mês',c.mx?B(c.mx.tot):'—',n1),
    kc('Menor mês',c.mnA?B(c.mnA.tot):'—',c.mnA?ml(c.mnA.k):'—'),
    kc('Oscilação mensal',pc(c.cv),'desvio ÷ média (quanto menor, mais estável)',dl(c.cv,p.cv,false))]
  )+strip('Lançamentos',[
    kc('Lançamentos',String(c.items.length),`${c.avu.length} avulsos · ${c.items.filter(l=>l.tipo==='fixo').length} fixos · ${c.items.filter(l=>l.tipo==='parcelado').length} parcelados`),
    kc('Ticket médio avulso',B(c.ticket),'valor médio por compra',dl(c.ticket,p.ticket,false)),
    kc('Maior avulso',c.maxAvu?B(c.maxAvu.valor):'—',c.maxAvu?X.esc(c.maxAvu.desc):'—'),
    kc('Gasto médio por dia',B(c.dayAvg),'só avulsos, dias já vividos',dl(c.dayAvg,p.dayAvg,false)),
    kc('Dia da semana mais caro',c.dow.some(v=>v>0)?DOW[c.dow.indexOf(Math.max(...c.dow))]:'—',c.dow.some(v=>v>0)?B(Math.max(...c.dow)):'sem avulsos com data'),
    kc('Dia do mês mais pesado',c.dom.some(v=>v>0)?'Dia '+(c.dom.indexOf(Math.max(...c.dom))+1):'—',c.dom.some(v=>v>0)?B(Math.max(...c.dom)):'sem avulsos com data')]
  )+strip(`Suas finanças <small>(${eu}; não mudam com os filtros)</small>`,[
    kc('Renda no período',B(c.ren),'rendas que somam nas contas',dl(c.ren,p.ren,true)),
    kc('Sua parte nos gastos',B(c.eu),c.ren?pc(c.eu/c.ren)+' da renda':'sem renda cadastrada',dl(c.eu,p.eu,false)),
    kc('Sobra acumulada',(c.sobra<0?'−':'')+B(Math.abs(c.sobra)),c.sobra>=0?'renda − seus gastos':'déficit no período',dl(c.sobra,p.sobra,true)),
    kc('Taxa de poupança',c.ren?pc(c.poup):'—','quanto da renda sobrou',dl(c.poup,p.poup,true)),
    kc('Renda comprometida',c.ren?pc(c.comp):'—','média dos meses realizados',dl(c.comp,p.comp,false)),
    kc('Meses no vermelho',String(c.red),`de ${c.nb} ${c.nb>1?'meses realizados':'mês realizado'}`)]
  )+strip('Estrutura dos gastos',[
    kc('Fixos',B(c.fixT),part(c.fixT)),kc('Parcelados',B(c.parT),part(c.parT)),kc('Avulsos',B(c.avuT),part(c.avuT)),
    kc('Compromisso fixo',c.ren?pc(c.compFix):'—','(fixos + parcelas) ÷ renda'),
    kc('Dívida parcelada',B(debtAt(X.todayK,X.isEu)),`falta pagar (sua) · outras pessoas: ${B(debtAt(X.todayK,l=>!X.isEu(l)))}`),
    kc('Libera em 3 meses',B(sum(X.L.filter(l=>l.tipo==='parcelado'&&l.inicio&&X.isEu(l)&&X.mi(l.inicio)+l.parcelas-1>=X.mi(X.todayK)&&X.mi(l.inicio)+l.parcelas-1<X.mi(X.todayK)+3).map(l=>l.valor)))+'/mês','parcelas suas que terminam')]
  )+strip('Outras pessoas nos seus cartões',[
    kc('Gasto por terceiros',B(c.ter),c.ter+c.eu?pc(c.ter/(c.ter+c.eu))+' de tudo que passou nos cartões':'—',dl(c.ter,p.ter,false)),
    kc('Já recebido',B(c.rec),'meses com cobrança ativa'),
    kc('Ainda a receber',B(c.pend),c.pend?'em aberto':'tudo em dia'),
    kc('Taxa de recebimento',c.taxa==null?'—':pc(c.taxa),'recebido ÷ cobrado'),
    kc('Em atraso',B(c.atr),c.atr?'venceu e não foi marcado':'nada atrasado'),
    kc('Maior pendência',c.top?B(c.top[1]):'—',c.top?X.esc(X.pname(c.top[0])):'ninguém devendo')])}

function evolucao(){const rows=C.rowsAll,dim=S.dim;
  const key={tipo:l=>({fixo:'Fixos',parcelado:'Parcelados',avulso:'Avulsos'})[l.tipo]||'Outros',pessoa:l=>X.pname(l.pessoa),cat:l=>l.cat||'Outros',cartao:l=>l.cartao||'Sem cartão'}[dim];
  const tot={};rows.forEach(r=>r.f.forEach(l=>tot[key(l)]=(tot[key(l)]||0)+l.valor));
  let names=Object.keys(tot).sort((a,b)=>tot[b]-tot[a]);if(dim==='tipo')names=['Fixos','Parcelados','Avulsos'].filter(n=>tot[n]);
  const top=names.slice(0,7),rest=names.slice(7);
  const series=top.map((n,i)=>({name:n,color:dim==='tipo'?TC[n]:PX[i%PX.length],v:rows.map(r=>sum(r.f.filter(l=>key(l)===n).map(l=>l.valor)))}));
  if(rest.length)series.push({name:'Outros',color:'#c9ccd3',v:rows.map(r=>sum(r.f.filter(l=>rest.includes(key(l))).map(l=>l.valor)))});
  const tots=rows.map(r=>r.tot),ma=tots.map((_,i)=>{const a=tots.slice(Math.max(0,i-2),i+1);return sum(a)/a.length});
  const lines=[{name:'Renda (para comparar com sua parte)',color:'#121a2a',dash:'',v:rows.map(r=>r.ren||null)},{name:'Média móvel 3 meses',color:'#ff7d52',dash:'5 4',v:ma}];
  const cols=rows.map(r=>({label:ml(r.k),tip:mll(r.k),proj:r.proj,m:r.k,sel:S.drill===r.k}));
  const sg=`<div class="seg2" id="dimSeg">${[['tipo','Tipo'],['pessoa','Pessoa'],['cat','Categoria'],['cartao','Cartão']].map(([v,t])=>`<button data-dim="${v}" class="${dim===v?'on':''}">${t}</button>`).join('')}</div>`;
  return box(12,'Evolução mensal','Empilhado por '+({tipo:'tipo de gasto',pessoa:'pessoa',cat:'categoria',cartao:'cartão'})[dim]+' · clique em um mês para focar nele',legend(series,lines)+stack(cols,series,lines,{label:'Evolução mensal dos gastos',show:i=>cols.length<=14||i%2===0}),sg)}
function cascata(rows){const c=calc(rows),fix=sum(rows.map(r=>r.fix)),par=sum(rows.map(r=>r.par)),avu=sum(rows.map(r=>r.avu)),ren=c.ren,sob=ren-fix-par-avu;
  return box(6,'Da renda até a sobra','Suas finanças no recorte, sem os filtros de categoria e cartão',water([{l:'Renda',v:ren,t:1,c:'#121a2a'},{l:'Fixos',v:-fix,c:TC.Fixos},{l:'Parcelas',v:-par,c:TC.Parcelados},{l:'Avulsos',v:-avu,c:TC.Avulsos},{l:sob>=0?'Sobra':'Déficit',v:sob,t:1,c:sob>=0?'#62bd73':'#e5533d'}]))}
function ritmo(){const k=X.cur,pk=X.mk(X.mi(k)-1),isNow=k===X.todayK,dim=X.daysIn(k);
  const daily=m=>{const a=Array(31).fill(0);X.L.filter(l=>l.tipo==='avulso'&&l.data&&l.data.slice(0,7)===m&&X.isEu(l)&&(S.cat==='todas'||(l.cat||'Outros')===S.cat)&&(S.car==='todos'||(l.cartao||'Sem cartão')===S.car)).forEach(l=>a[+l.data.slice(8,10)-1]+=l.valor);return a};
  const cum=a=>{let s=0;return a.map(v=>s+=v)},cu=cum(daily(k)),pr=cum(daily(pk)),p3=[1,2,3].map(i=>cum(daily(X.mk(X.mi(k)-i)))),lim=isNow?X.now.getDate():dim;
  const r=C.row(k),orc=Math.max(0,r.ren-r.fix-r.par),lines=[{name:'Este mês',color:'#3457d5',v:cu.slice(0,dim).map((v,i)=>i<lim?v:null)},{name:'Mês anterior',color:'#9aa0aa',dash:'5 4',v:pr.slice(0,dim)},{name:'Média dos 3 anteriores',color:'#ff7d52',dash:'2 4',v:Array.from({length:dim},(_,i)=>sum(p3.map(a=>a[i]))/3)}];
  const topo=Math.max(0,...cu.slice(0,dim),...pr.slice(0,dim));
  if(r.ren>0&&(orc<=topo*2.5||!topo))lines.push({name:'Sobra p/ avulsos (renda − fixos − parcelas)',color:'#62bd73',dash:'8 4',v:Array(dim).fill(orc)});
  const cols=Array.from({length:dim},(_,i)=>({label:String(i+1),tip:`Dia ${i+1} de ${X.MESL[X.mi(k)%12].toLowerCase()}`}));
  const proj=isNow&&lim>0?cu[lim-1]/lim*dim:null;
  return box(6,'Ritmo dos avulsos no mês',`${X.MESL[X.mi(k)%12]} (mês do cabeçalho) · seus avulsos acumulados dia a dia`,legend([],lines)+stack(cols,[],lines,{w:600,h:230,label:'Gasto avulso acumulado no mês',show:i=>i===0||(i+1)%5===0})+(proj!=null?`<p class="note">No ritmo atual, os avulsos fecham o mês em <b>${B(proj)}</b>${r.ren>0?` (sobra prevista para avulsos: ${B(orc)} → ${proj>orc?'<b class="bad">acima</b>':'<b class="good">dentro</b>'})`:''}.</p>`:''))}
function categorias(c,cat,pcat){const tt=sum(Object.values(cat.tot)),nm=C.rowsV.length;let acc=0;
  const rows=cat.names.map(n=>{const v=cat.tot[n],cls=acc/tt<.8?'A':acc/tt<.95?'B':'C';acc+=v;const dv=v-(pcat.tot[n]||0),on=S.cat===n;
    return`<tr class="clk${on?' on':''}" data-fcat="${X.esc(n)}"><td><i class="pb" style="width:${(v/(tt||1)*100).toFixed(1)}%"></i><b>${X.esc(n)}</b></td><td class="n">${B(v)}</td><td class="n">${pc(v/tt)}</td><td class="n">${pc(acc/tt)}</td><td><span class="abc ${cls}">${cls}</span></td><td class="n">${B(v/nm)}</td><td class="n ${pcat.names.length?dv>0?'bad':'good':''}">${pcat.names.length?(dv>0?'+':'−')+B(Math.abs(dv)):'—'}</td><td>${spark(cat.per[n],PX[0])}</td></tr>`}).slice(0,16);
  return box(12,'Categorias (curva ABC)','Classe A = até 80% do gasto · clique numa linha para filtrar',tbl(['Categoria','Total','% do total','% acumulado','Classe','Média/mês','vs. anterior','Tendência'],rows,{num:[1,2,3,5,6]}))}
function calor(){const rows=C.rowsAll,ms=rows.slice(-12),cat=catAgg(rows),names=cat.names.slice(0,10),idx=rows.length-ms.length;let mx=1;names.forEach(n=>ms.forEach((_,i)=>mx=Math.max(mx,cat.per[n][idx+i])));
  const body=names.map(n=>`<tr><th class="clk" data-fcat="${X.esc(n)}">${X.esc(n)}</th>${ms.map((r,i)=>{const v=cat.per[n][idx+i],a=v?.1+.85*v/mx:0;return`<td class="hm${a>.5?' w':''}" style="${v?`background:rgba(52,87,213,${a.toFixed(2)})`:''}" data-tip="${X.esc(`${n} · ${mll(r.k)}\n${B(v)}`)}">${v?kf(v):''}</td>`}).join('')}</tr>`);
  return box(12,'Mapa de calor: categoria × mês','Quanto mais escuro, mais você gastou naquela categoria naquele mês',`<div class="tw"><table class="bt hmt"><thead><tr><th></th>${ms.map(r=>`<th class="n clk" data-m="${r.k}">${ml(r.k)}</th>`).join('')}</tr></thead><tbody>${body.join('')||'<tr><td class="empty">Sem dados neste recorte.</td></tr>'}</tbody></table></div>`)}
function dias(c){return box(4,'Por dia da semana','Avulsos com data · o mais caro em laranja',bars(DOW,c.dow,{label:'Gasto avulso por dia da semana',tipL:i=>DOWL[i]}))+
  box(8,'Por dia do mês','Em que dias do mês os avulsos pesam mais',bars(Array.from({length:31},(_,i)=>String(i+1)),c.dom,{w:760,label:'Gasto avulso por dia do mês',show:i=>i===0||(i+1)%5===0,tipL:i=>'Dia '+(i+1)}))}
function pessoas(rows){const g={};uniq(rows.flatMap(r=>r.it.filter(l=>bf(l,1)))).forEach(l=>(g[l.pessoa]??=[]).push(l));const nm=rows.length;
  const info=Object.keys(g).map(p=>{let tot=0,rec=0,pend=0,atr=0;rows.forEach(r=>{const a=r.it.filter(l=>l.pessoa===p&&bf(l,1)),v=sv(a);tot+=v;if(!X.isEu({pessoa:p})&&v&&r.k>=X.COB_DESDE&&r.k<=X.todayK){const st=X.vencStatus(r.k,p);if(st==='pago')rec+=v;else{pend+=v;if(st==='atrasado')atr+=v}}});return{p,tot,rec,pend,atr,n:g[p].length}}).sort((a,b)=>b.tot-a.tot);const T=sum(info.map(i=>i.tot));
  return box(6,'Pessoas','Quem gerou os gastos nos seus cartões · clique para filtrar',tbl(['Pessoa','Itens','Total','% do total','Média/mês','Recebido','Pendente'],info.map(i=>`<tr class="clk${S.pes===i.p?' on':''}" data-fpes="${X.esc(i.p)}"><td><span class="owner">${X.av(i.p)}${X.esc(X.pname(i.p))}</span></td><td class="n">${i.n}</td><td class="n">${B(i.tot)}</td><td class="n">${pc(i.tot/(T||1))}</td><td class="n">${B(i.tot/nm)}</td><td class="n">${X.isEu({pessoa:i.p})?'—':B(i.rec)}</td><td class="n ${i.atr?'bad':''}">${X.isEu({pessoa:i.p})?'—':B(i.pend)}</td></tr>`),{num:[1,2,3,4,5,6]}))}
function cartoes(rows){const g={};uniq(rows.flatMap(r=>r.f)).forEach(l=>(g[l.cartao||'Sem cartão']??=[]).push(l));const nm=rows.length;
  const info=Object.entries(g).map(([c,a])=>{const cat=a.reduce((o,l)=>(o[l.cat||'Outros']=(o[l.cat||'Outros']||0)+l.valor,o),{});const top=Object.entries(cat).sort((x,y)=>y[1]-x[1])[0];
    let tot=0;rows.forEach(r=>tot+=sv(r.f.filter(l=>(l.cartao||'Sem cartão')===c)));return{c,tot,n:a.length,top:top&&top[0],np:new Set(a.map(l=>l.pessoa)).size}}).sort((a,b)=>b.tot-a.tot);const T=sum(info.map(i=>i.tot));
  return box(6,'Cartões e formas de pagamento','Onde o dinheiro passou · clique para filtrar',tbl(['Cartão','Itens','Total','% do total','Média/mês','Maior categoria'],info.map(i=>`<tr class="clk${S.car===i.c?' on':''}" data-fcar="${X.esc(i.c)}"><td><b>${X.esc(i.c)}</b></td><td class="n">${i.n}</td><td class="n">${B(i.tot)}</td><td class="n">${pc(i.tot/(T||1))}</td><td class="n">${B(i.tot/nm)}</td><td>${X.esc(i.top||'—')}</td></tr>`),{num:[1,2,3,4]}))}
function projecao(){const t=X.mi(X.todayK),ks=Array.from({length:12},(_,i)=>X.mk(t+i)),rs=ks.map(k=>{const it=C.im(k).filter(X.isEu);return{k,fix:sv(it.filter(l=>l.tipo==='fixo')),par:sv(it.filter(l=>l.tipo==='parcelado')),avu:sv(it.filter(l=>l.tipo==='avulso')),ren:X.sum(X.rendaCalc(k))}});
  const series=[{name:'Fixos',color:TC.Fixos,v:rs.map(r=>r.fix)},{name:'Parcelas',color:TC.Parcelados,v:rs.map(r=>r.par)},{name:'Avulsos já lançados',color:TC.Avulsos,v:rs.map(r=>r.avu)}],
    lines=[{name:'Renda',color:'#121a2a',v:rs.map(r=>r.ren||null)},{name:'Folga (renda − compromissos)',color:'#62bd73',dash:'5 4',v:rs.map(r=>r.ren?r.ren-r.fix-r.par-r.avu:null)}],
    cols=rs.map(r=>({label:ml(r.k),tip:mll(r.k),m:r.k}));
  return box(6,'Projeção dos próximos 12 meses','Seus compromissos já conhecidos contra a renda (não muda com os filtros)',legend(series,lines)+stack(cols,series,lines,{w:600,h:240,label:'Projeção de 12 meses',show:i=>i%2===0}))}
function divida(){const t=X.mi(X.todayK),ks=Array.from({length:18},(_,i)=>X.mk(t+i));
  const series=[{name:'Sua dívida parcelada',color:TC.Parcelados,v:ks.map(k=>debtAt(k,X.isEu))},{name:'De outras pessoas',color:'#c9ccd3',v:ks.map(k=>debtAt(k,l=>!X.isEu(l)))}];
  return box(6,'Dívida parcelada restante','Quanto ainda falta pagar em parcelas, mês a mês, sem novas compras',legend(series,[])+stack(ks.map(k=>({label:ml(k),tip:'Ao fim de '+mll(k),m:k})),series,[],{w:600,h:240,label:'Dívida parcelada restante',show:i=>i%2===0}))}
function terminam(){const t=X.mi(X.todayK),ls=X.L.filter(l=>l.tipo==='parcelado'&&l.inicio&&bf(l)&&X.mi(l.inicio)+l.parcelas-1>=t).map(l=>({l,end:X.mi(l.inicio)+l.parcelas-1,p:Math.max(0,Math.min(l.parcelas,t-X.mi(l.inicio)+1))})).sort((a,b)=>a.end-b.end||b.l.valor-a.l.valor).slice(0,10);
  return box(6,'Parcelas que vão terminar','As próximas a liberar dinheiro no mês',tbl(['Descrição','Pessoa','Progresso','Termina','Por mês','Falta'],ls.map(({l,end,p})=>`<tr><td><b>${X.esc(l.desc)}</b><small>${X.esc(l.cat||'Outros')}</small></td><td>${X.esc(X.pname(l.pessoa))}</td><td>${p} de ${l.parcelas}</td><td>${X.MES[end%12]}/${String(Math.floor(end/12)).slice(2)}</td><td class="n">${B(l.valor)}</td><td class="n">${B((l.parcelas-p)*l.valor)}</td></tr>`),{num:[4,5]}))}
function limites(){const k=S.drill||X.cur,lim=X.META.limites||{},by={};C.im(k).filter(X.isEu).forEach(l=>by[l.cat||'Outros']=(by[l.cat||'Outros']||0)+l.valor);const cs=Object.keys(lim).filter(c=>lim[c]>0).sort((a,b)=>(by[b]||0)/lim[b]-(by[a]||0)/lim[a]);
  return box(6,'Limites × realizado',`${mll(k)} · só os seus gastos`,cs.length?cs.map(c=>{const v=by[c]||0,p=v/lim[c];return`<div class="lm"><div><b>${X.esc(c)}</b><small>${B(v)} de ${B(lim[c])} · ${Math.round(p*100)}%</small></div><div class="bar"><i class="${p>=1?'over':p>=.8?'warn':''}" style="width:${Math.min(100,p*100).toFixed(1)}%"></i></div></div>`}).join(''):'<div class="empty">Nenhum limite definido. Defina em Análise → Limites por categoria.</div>')}
function topo(rows){const it=uniq(rows.flatMap(r=>r.f)).sort((a,b)=>b.valor-a.valor).slice(0,10);
  return box(6,S.drill?'Maiores lançamentos do mês':'Maiores lançamentos do período','Valor de cada compra, parcela ou conta fixa (por mês)',tbl(['Descrição','Pessoa','Tipo','Valor'],it.map(l=>`<tr><td><b>${X.esc(l.desc)}</b><small>${X.esc(l.cat||'Outros')}${l.data?' · '+l.data.split('-').reverse().slice(0,2).join('/'):''}</small></td><td>${X.esc(X.pname(l.pessoa))}</td><td>${tipTxt(l)}</td><td class="n">${B(l.valor)}</td></tr>`),{num:[3]}))}
function recorrentes(rows){const g={};uniq(rows.flatMap(r=>r.f.filter(l=>l.tipo==='avulso'))).forEach(l=>{const k=(l.desc||'').trim().toLowerCase();(g[k]??=[]).push(l)});
  const ls=Object.values(g).map(a=>({d:a[0].desc,n:a.length,t:sv(a),last:a.map(l=>l.data||'').sort().pop()})).sort((a,b)=>b.t-a.t).slice(0,10);
  return box(6,'Onde você mais gasta (avulsos)','Compras agrupadas pela descrição',tbl(['Descrição','Vezes','Total','Média','Última'],ls.map(x=>`<tr><td><b>${X.esc(x.d)}</b></td><td class="n">${x.n}</td><td class="n">${B(x.t)}</td><td class="n">${B(x.t/x.n)}</td><td>${x.last?x.last.split('-').reverse().slice(0,2).join('/'):'—'}</td></tr>`),{num:[1,2,3]}))}
function recebiveis(){const ms=C.Mall.filter(k=>k>=X.COB_DESDE&&k<=X.todayK).slice(-8),ps=[...new Set(ms.flatMap(k=>C.im(k).filter(l=>!X.isEu(l)&&bf(l,1)).map(l=>l.pessoa)))];
  const lab={pago:'Pago',atrasado:'Atrasado',hoje:'Vence hoje',perto:'A vencer',futuro:'A vencer'};
  const body=ps.map(p=>`<tr><th>${X.esc(X.pname(p))}</th>${ms.map(k=>{const v=sv(C.im(k).filter(l=>l.pessoa===p&&bf(l,1)));if(!v)return'<td class="n">—</td>';const st=X.vencStatus(k,p);return`<td class="n"><span class="st ${st}">${B(v)}<small>${lab[st]}</small></span></td>`}).join('')}</tr>`);
  return box(12,'Cobranças por pessoa e mês','Gastos de cada mês, cobrados até o dia 03 do mês seguinte',ps.length?`<div class="tw"><table class="bt"><thead><tr><th></th>${ms.map(k=>`<th class="n">${ml(k)}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table></div>`:`<div class="empty">Nenhuma cobrança neste recorte (o controle começa em ${ml(X.COB_DESDE)}).</div>`)}
function detalhe(){const rs=C.rowsAll.slice(-24);const rows=rs.map(r=>{const i=C.rowsAll.indexOf(r),pv=i>0?C.rowsAll[i-1]:C.row(X.mk(X.mi(r.k)-1)),ya=C.row(X.mk(X.mi(r.k)-12)),d=r.tot-pv.tot;
    return`<tr class="clk${S.drill===r.k?' on':''}" data-m="${r.k}"><td><b>${ml(r.k)}</b>${r.proj?' <span class="tag">proj.</span>':''}</td><td class="n">${B(r.tot)}</td><td class="n ${pv.tot?d>0?'bad':d<0?'good':'':''}">${pv.tot?(d>0?'+':'−')+B(Math.abs(d)):'—'}</td><td class="n ${pv.tot?d>0?'bad':d<0?'good':'':''}">${pv.tot?(d>0?'+':'−')+pc(Math.abs(d)/pv.tot):'—'}</td><td class="n">${ya.tot?(r.tot>=ya.tot?'+':'−')+pc(Math.abs(r.tot-ya.tot)/ya.tot):'—'}</td><td class="n">${B(r.eu)}</td><td class="n">${B(r.ren)}</td><td class="n ${r.ren-r.eu<0?'bad':''}">${r.ren?B(r.ren-r.eu):'—'}</td><td class="n">${r.ren?pc(r.eu/r.ren):'—'}</td><td class="n">${B(r.fix)}</td><td class="n">${B(r.par)}</td><td class="n">${B(r.avu)}</td></tr>`});
  const T=k=>sum(rs.map(r=>r[k]));
  rows.push(`<tr class="tot"><td>Total</td><td class="n">${B(T('tot'))}</td><td></td><td></td><td></td><td class="n">${B(T('eu'))}</td><td class="n">${B(T('ren'))}</td><td class="n">${B(T('ren')-T('eu'))}</td><td class="n">${T('ren')?pc(T('eu')/T('ren')):'—'}</td><td class="n">${B(T('fix'))}</td><td class="n">${B(T('par'))}</td><td class="n">${B(T('avu'))}</td></tr>`);
  return box(12,'Tabela mensal detalhada','Total filtrado e, ao lado, a sua parte (sem filtros) · clique numa linha para focar no mês',tbl(['Mês','Total filtrado','Δ R$','Δ %','vs. ano anterior','Sua parte','Renda','Sobra','% da renda','Seus fixos','Suas parcelas','Seus avulsos'],rows,{num:[1,2,3,4,5,6,7,8,9,10,11]}))}

/* ---------- montagem ---------- */
function render(){const root=$('v-bi');if(!root)return;build();
  const c=calc(C.rowsV),p=calc(C.prevRows),cat=catAgg(C.rowsV),pcat=catAgg(C.prevRows);
  root.innerHTML=slicers()+insights(c,p,cat,pcat)+kpis(c,p)+`<h4 class="bih">Gráficos e análises</h4><div class="bigrid">`+
    evolucao()+cascata(C.rowsV)+ritmo()+categorias(c,cat,pcat)+calor()+dias(c)+`<section class="box s12"><div class="bh"><div><h3>Calendário de gastos avulsos</h3><p>Cada quadradinho é um dia · quanto mais escuro, mais você gastou</p></div></div><div class="bpad">${cal(C.rowsV)}</div></section>`+
    pessoas(C.rowsV)+cartoes(C.rowsV)+projecao()+divida()+terminam()+limites()+topo(C.rowsV)+recorrentes(C.rowsV)+recebiveis()+detalhe()+`</div>`}
function csv(){build();const q=s=>`"${String(s??'').replace(/"/g,'""')}"`;
  const rows=[['Mês','Projeção','Descrição','Pessoa','Tipo','Parcela','Categoria','Cartão','Data','Valor'],...C.rowsAll.flatMap(r=>r.f.map(l=>[r.k,r.proj?'sim':'não',l.desc,X.pname(l.pessoa),l.tipo,l.tipo==='parcelado'?`${X.mi(r.k)-X.mi(l.inicio)+1}/${l.parcelas}`:'',l.cat,l.cartao,l.data,String(l.valor).replace('.',',')]))];
  const url=URL.createObjectURL(new Blob(['﻿'+rows.map(r=>r.map(q).join(';')).join('\n')],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download=`painel-bi-${C.Mall[0]}-a-${C.Mall[C.Mall.length-1]}.csv`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}

/* ---------- interação ---------- */
const root=()=>$('v-bi'),tg=(k,v)=>{S[k]=S[k]===v?(k==='cat'?'todas':'todos'):v};
document.addEventListener('click',e=>{const r=root();if(!r||!r.contains(e.target))return;const t=e.target.closest('[data-p],[data-dim],[data-m],[data-fcat],[data-fpes],[data-fcar],[data-clr],[data-act]');if(!t)return;const d=t.dataset;
  if(d.p){S.p=d.p;S.drill=null;if(d.p==='custom'&&!S.from){const m=months();S.from=m[0];S.to=m[m.length-1]}}
  else if(d.dim)S.dim=d.dim;else if(d.m)S.drill=S.drill===d.m?null:d.m;
  else if(d.fcat)tg('cat',d.fcat);else if(d.fpes)tg('pes',d.fpes);else if(d.fcar)tg('car',d.fcar);
  else if(d.clr==='drill')S.drill=null;else if(d.clr==='all'){S.pes='todos';S.cat='todas';S.car='todos';S.tip='todos';S.drill=null}
  else if(d.act==='csv'){csv();return}else if(d.act==='print'){window.print();return}
  render()});
document.addEventListener('change',e=>{const r=root();if(!r||!r.contains(e.target))return;const t=e.target;
  if(t.dataset.sel){S[t.dataset.sel]=t.value;render()}else if(t.dataset.rng){S[t.dataset.rng]=t.value;S.drill=null;render()}});
const tip=document.createElement('div');tip.id='bitip';document.body.appendChild(tip);
const mv=e=>{const t=e.target.closest&&e.target.closest('#v-bi [data-tip]');if(!t){tip.style.display='none';return}tip.textContent=t.dataset.tip;tip.style.display='block';
  const w=tip.offsetWidth,h=tip.offsetHeight;tip.style.left=Math.max(6,Math.min(innerWidth-w-6,e.clientX+14))+'px';tip.style.top=Math.max(6,e.clientY-h-12<6?e.clientY+18:e.clientY-h-12)+'px'};
document.addEventListener('mousemove',mv);document.addEventListener('click',mv);document.addEventListener('scroll',()=>tip.style.display='none',{passive:true});
window.BI={render,state:S};
})();
