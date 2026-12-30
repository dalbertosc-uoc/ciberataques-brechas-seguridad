'use strict';
const el = id => document.getElementById(id);
const fmt = n => Number.isFinite(n) ? n.toLocaleString('de-DE',{maximumFractionDigits:2}) : '—';
const colors = ['#53efcd','#91b5ff','#ff937d'];
const causes = ['Ciberataque','Acceso no autorizado','Robo o error'];
const fields = ['afectados','dias_identificacion','dias_notificacion','dias_exposicion'];
const valid = (rows,key) => rows.filter(r=>Number.isFinite(r[key]));
const count = (rows,key,value) => rows.filter(r=>r[key]===value).length;
const escapeText = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
let data,groups;

// El CSV exportado desde Colab contiene campos de una sola línea.
function parse(text) {
  const lines=text.trim().split(/\r?\n/);
  const headers=lines.shift().split(',');
  for(const name of ['id','anio','causa','sector','tipo_ataque',...fields]){
    if(!headers.includes(name)) throw Error('Falta la columna '+name);
  }
  return lines.filter(Boolean).map(line=>{
    const values=line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/);
    if(values.length!==headers.length) throw Error('Fila con formato incorrecto');
    const r=Object.fromEntries(headers.map((h,i)=>[h,values[i].replace(/^"|"$/g,'').replaceAll('""','"')]));
    for(const k of ['anio',...fields]) r[k]=r[k].trim()!=='' && +r[k]>=0 ? +r[k] : null;
    return r;
  });
}
function median(rows,k){
  const v=valid(rows,k).map(r=>r[k]).sort((a,b)=>a-b);
  const m=Math.floor(v.length/2);
  return v.length%2?v[m]:(v[m-1]+v[m])/2;
}
// Los empates reciben el rango medio.
function ranks(values){
  const sorted=values.map((v,i)=>({v,i})).sort((a,b)=>a.v-b.v), result=[];
  for(let i=0,j;i<sorted.length;i=j){
    j=i+1;
    while(j<sorted.length && sorted[j].v===sorted[i].v) j++;
    for(let k=i;k<j;k++) result[sorted[k].i]=(i+j-sorted.length)/2;
  }
  return result;
}
function spearman(rows){
  const x=ranks(rows.map(r=>r.dias_exposicion)),y=ranks(rows.map(r=>r.afectados));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  return dot(x,y)/Math.sqrt(dot(x,x)*dot(y,y));
}
function cover(){
  const totals=causes.map(c=>count(data,'causa',c));
  let n=0,svg='';
  totals.forEach((value,j)=>{
    for(let i=0;i<value;i++,n++){
      const angle=n*2.39996323,r=Math.sqrt(35**2+n/data.length*(150**2-35**2));
      svg+='<circle fill="'+colors[j]+'" cx="'+(180+r*Math.cos(angle))+'" cy="'+(160+r*Math.sin(angle))+'" r="2.66"/>';
    }
  });
  el('dots').innerHTML=svg+'<text x="180" y="166" fill="white" text-anchor="middle" font-weight="bold" font-size="19">'+fmt(data.length)+'</text>';
  el('leyenda').innerHTML=causes.map((c,i)=>'<span><i style="background:'+colors[i]+'"></i>'+c+' · '+fmt(totals[i])+'</span>').join('');
  const metrics=[[fmt(data.length),'Notificaciones'],[fmt(+(100*totals[0]/data.length).toFixed(1))+' %','Ciberataques'],[fmt(median(data,'afectados')),'Afectados por aviso · mediana'],[fmt(median(data,'dias_identificacion'))+' días','Detección · mediana']];
  el('stats').innerHTML=metrics.map(([v,t])=>'<div><span>'+v+'</span>'+t+'</div>').join('');
  el('periodo').textContent='* Se incluyen los '+count(data,'anio',2027)+' avisos de 2027, salvo en la evolución anual porque el periodo está incompleto. Las dos medianas usan '+fmt(valid(data,'afectados').length)+' y '+fmt(valid(data,'dias_identificacion').length)+' avisos, respectivamente.';
}
const axis={gridcolor:'#263f52',zeroline:false,automargin:true};
const layout={paper_bgcolor:'transparent',plot_bgcolor:'transparent',font:{color:'#c6d9e8',family:'Arial'},margin:{l:55,r:22,t:22,b:50},separators:',.',showlegend:false};
const config={responsive:true,displayModeBar:false,scrollZoom:false};
function evolution(){
  const c=el('causa').value,rows=data.filter(r=>!c||r.causa===c);
  const years=Array.from({length:11},(_,i)=>2016+i),y=years.map(a=>count(rows,'anio',a));
  const peak=Math.max(...y),sum=y.reduce((a,b)=>a+b);
  el('tendencia').textContent='El máximo se registró en '+years[y.indexOf(peak)]+' con '+peak+' de las '+fmt(sum)+' notificaciones del periodo seleccionado.';
  el('anual').innerHTML=years.map((a,i)=>'<span>'+a+' · <b>'+y[i]+'</b></span>').join('');
  Plotly.react('linea',[{x:years,y,mode:'lines+markers',line:{width:3,color:colors[Math.max(0,causes.indexOf(c))]},marker:{size:9},hovertemplate:'%{x} · %{y} avisos<extra></extra>'}],
  {...layout,dragmode:false,xaxis:{...axis,showgrid:false,tick0:2016,dtick:innerWidth<600?2:1,fixedrange:true},yaxis:{...axis,rangemode:'tozero',fixedrange:true,title:'Notificaciones'}},config);
}
function bar(label,n,max,color,info='',button=false){
  const tag=button?'button':'div';
  return '<'+tag+' class="bar"><span>'+escapeText(label)+'</span><span class="track"><i style="width:'+100*n/max+'%;background:'+color+'"></i></span><output>'+fmt(n)+info+'</output></'+tag+'>';
}
function origin(index){
  const totals=causes.map(c=>count(data,'causa',c));
  if(!el('causas').children.length){
    el('causas').innerHTML=causes.map((c,i)=>bar(c,totals[i],Math.max(...totals),colors[i],'',true)).join('');
  }
  Array.from(el('causas').children).forEach((btn,i)=>{
    btn.setAttribute('aria-pressed',i===index);
    btn.onclick=()=>origin(i);
  });
  const rows=data.filter(r=>r.causa===causes[index]);
  el('detalle').textContent=index===0?'Tipos de ciberataque':causes[index];
  if(index===0){
    const freq=[...new Set(rows.map(r=>r.tipo_ataque))].map(t=>[t,count(rows,'tipo_ataque',t)]).sort((a,b)=>b[1]-a[1]);
    el('tipos').innerHTML=freq.map(([t,v])=>bar(t,v,freq[0][1],colors[0])).join('');
  }else{
    const known=rows.filter(r=>r.tipo_ataque).length;
    el('tipos').textContent='En '+fmt(rows.length-known)+' de '+fmt(rows.length)+' avisos no consta un tipo de ataque. '+(known?'Los '+known+' restantes sí incluyen ese campo, aunque su causa principal es acceso no autorizado.':'Esta causa agrupa robos y errores.');
  }
}
function impact(){
  const k=el('metrica').value;
  const list=groups.map(([name,rows])=>({name,n:k?median(rows,k):rows.length,size:valid(rows,k).length})).sort((a,b)=>b.n-a.n);
  el('sectores').innerHTML=list.map(o=>bar(o.name,o.n,list[0].n,k?colors[1]:colors[0],k?'<sub>'+o.size+' avisos con dato</sub>':'')).join('');
  el('comparacion').textContent=list[0].name+(k?' presenta la mayor mediana de afectados por notificación, con ':' encabeza el recuento de avisos, con ')+fmt(list[0].n)+'.';
}
function response(){
  const key=el('orden').value,keys=['dias_identificacion','dias_notificacion'];
  const list=[...groups].sort((a,b)=>median(b[1],key)-median(a[1],key));
  const max=Math.max(...list.flatMap(([,rows])=>keys.map(k=>median(rows,k))));
  el('tiempos').innerHTML=list.map(([name,rows])=>{
    const [x,y]=keys.map(k=>median(rows,k));
    return '<div class="time"><span>'+escapeText(name)+'</span><span class="track"><i style="left:'+100*x/max+'%"></i><i style="left:'+100*y/max+'%"></i></span><output><b>● '+fmt(x)+'</b> &nbsp; <strong>◆ '+fmt(y)+'</strong> días<sub>'+keys.map(k=>valid(rows,k).length).join(' / ')+' avisos</sub></output></div>';
  }).join('');
  el('contraste').textContent='La mediana de '+(key===keys[0]?'detección':'notificación')+' va de '+fmt(median(list.at(-1)[1],key))+' días en '+list.at(-1)[0]+' a '+fmt(median(list[0][1],key))+' días en '+list[0][0]+'.';
}
function scatter(){
  const s=el('sector').value,scale=el('escala').value;
  const rows=data.filter(r=>(!s||r.sector===s)&&Number.isFinite(r.dias_exposicion)&&Number.isFinite(r.afectados));
  const rho=spearman(rows);
  el('rho').textContent=fmt(rows.length)+' avisos con ambos datos · Correlación de Spearman = '+fmt(rho)+'. '+(!s?'En el conjunto de avisos, una exposición más larga apenas se asocia con un mayor o menor número de afectados.':'El coeficiente se calcula para este sector completo, independientemente del zoom.');
  el('explica').textContent=scale==='log'?'En el eje vertical, cada salto de una potencia de diez a la siguiente multiplica por diez el número de afectados.':'En la escala lineal, los incidentes más grandes comprimen el resto cerca de la base.';
  Plotly.react('nube',[{type:'scatter',mode:'markers',x:rows.map(r=>r.dias_exposicion),y:rows.map(r=>r.afectados),marker:{color:colors[0],opacity:.48,size:7},text:rows.map(r=>escapeText(r.sector)+' · '+r.anio+'<br>'+fmt(r.dias_exposicion)+' días · '+fmt(r.afectados)+' afectados'),hovertemplate:'%{text}<extra></extra>'}],
  {...layout,dragmode:'zoom',xaxis:{...axis,title:'Días de exposición',rangemode:'tozero',autorange:true},yaxis:{...axis,type:scale,title:'Personas afectadas',autorange:true,tickformat:',d',...(scale==='log'?{dtick:1}:{})}},config);
}
async function start(){
  try{
    let text=window.csvLocal;
    if(!text){
      const res=await fetch('data/brechas.csv');
      if(!res.ok) throw Error('Falta data/brechas.csv');
      text=await res.text();
    }else el('csv').href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));
    data=parse(text);
    groups=[...new Set(data.map(r=>r.sector))].sort().map(s=>[s,data.filter(r=>r.sector===s)]);
    causes.forEach(c=>el('causa').add(new Option(c,c)));
    groups.forEach(([s])=>el('sector').add(new Option(s,s)));
    el('causa').onchange=evolution;
    el('metrica').onchange=impact;
    el('orden').onchange=response;
    el('sector').onchange=el('escala').onchange=scatter;
    el('reset').onclick=()=>{el('sector').value='';el('escala').value='log';scatter()};
    cover();origin(0);impact();response();
    el('fin').textContent='Las empresas concentran 772 notificaciones, frente a 347 en sanidad. Al comparar el impacto típico, el orden se invierte. La mediana es de 2.997 personas afectadas por aviso en sanidad y de 1.608 en empresas.';
    evolution();scatter();
    el('estado').hidden=true;
  }catch(e){
    el('estado').textContent='No se pudo iniciar la visualización. Abre index.html con Live Server y comprueba las carpetas data y assets. '+e.message;
  }
}
start();
