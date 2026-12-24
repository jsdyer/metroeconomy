import {label,value,trend,delta,exportData} from './model.mjs';
const $=id=>document.getElementById(id);
const months={'05':'May','06':'June','07':'July','08':'August'};
const short=group=>group.startsWith('Total,')?'All youth':group;
const definitions=[
  'Unemployed people as a share of those in the labour force.',
  'Employed people as a share of everyone in the selected group.',
  'People employed or unemployed as a share of everyone in the selected group.'
];
const tags=['a','first','b','second'];
const groupNames=['First group','Second group'];
const hues=['#006659','#ae451c'];
const query=new URLSearchParams(location.hash.slice(1));
const node=(tag,text,cls)=>{
  const elem=document.createElement(tag);
  if(text!=null)elem.textContent=text;
  if(cls)elem.className=cls;
  return elem;
};
function menu(id,items,wanted){
  $(id).replaceChildren(...items.map(([value,title])=>new Option(title,value)));
  if(items.some(([v])=>String(v)===wanted))$(id).value=wanted;
}
function svg(tag,keys,text){
  const elem=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(keys))elem.setAttribute(k,v);
  if(text!=null)elem.textContent=text;
  return elem;
}
function plot(series,index,inspect){
  const target=$('chart'),w=Math.max(235,target.clientWidth),h=w<500?205:264;
  const width=w-54,height=h-43, count=series[0].length;
  const x=i=>36+width*(i/Math.max(count-1,1));
  const vals=series.flatMap(data=>data.map(r=>value(r.rate))).filter(n=>n!=null);
  const max=Math.max(10,Math.ceil(Math.max(...vals)/10)*10), y=n=>13+height*(1-n/max);
  const chart=svg('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':$('title').textContent+'. Use the year slider or values table below.'});
  for(let i=0;i<=4;i++){
    const v=i*max/4;
    chart.append(svg('line',{x1:36,x2:w-18,y1:y(v),y2:y(v),stroke:'#cbddd9'}),
      svg('text',{x:31,y:y(v)+4,'text-anchor':'end'},v+'%'));
  }
  const ticks=new Set([0,count-1]);
  const step=w<520?20:10;
  series[0].forEach(({date},i)=>{
    if(i>2&&i<count-4&&+date.slice(0,4)%step===0)ticks.add(i);
  });
  for(const i of ticks)chart.append(svg('text',{x:x(i),y:h-6,'text-anchor':'middle'},series[0][i].date.slice(0,4)));
  chart.append(svg('line',{x1:x(index),x2:x(index),y1:5,y2:y(0),stroke:'#284644','stroke-width':1.5}));
  series.forEach((rows,k)=>{
    let d='',pen=false;
    for(const [j,r] of rows.entries()){
      const n=value(r.rate);
      if(n==null){pen=false;continue}
      d+=(pen?'L':'M')+x(j)+','+y(n);pen=true;
      if(j===index||value(rows[j-1]?.rate)==null&&value(rows[j+1]?.rate)==null)
        chart.append(svg('circle',{cx:x(j),cy:y(n),r:j===index?5:2.5,fill:'white',stroke:hues[k],'stroke-width':3}));
    }
    if(d)chart.append(svg('path',{d,fill:'none',stroke:hues[k],'stroke-width':2.4,'stroke-dasharray':k?'6,3':'none','stroke-linejoin':'round'}));
  });
  target.replaceChildren(chart);
  target.onclick=event=>{
    const pos=event.clientX-target.getBoundingClientRect().left;
    inspect(Math.max(0,Math.min(count-1,Math.round((pos-36)/width*(count-1)))));
  };
}
async function read(path){
  const r=await fetch('../data/'+path);
  if(!r.ok)throw Error(r.status);
  return r.json();
}
function setup(index,edition,data){
  const places=Object.keys(data.records).sort(),keys=[...new Set(data.dates.map(m=>m.slice(5)))];
  const last=data.through.slice(5);
  $('dates').textContent='Through '+months[last]+' '+data.through.slice(0,4)+' · Last checked '+(index.checked||'offline');
  for(const [i,id] of tags.entries()){
    menu(id,(i%2?data.groups:places).map(v=>[v,short(v)]),$(id).value||query.get(id)||index.defaults[i]);
  }
  menu('month',keys.map(m=>[m,months[m]]),$('month').value||query.get('month')||last);
  menu('metric',data.measures.map((m,i)=>[i,m]),$('metric').value||query.get('metric'));
  let dates=[],series=[],groups=[],position=0;
  function inspect(i){
    position=i;
    const date=dates[i], year=date.slice(0,4), month=months[$('month').value];
    $('year').value=year;$('cursor').value=i;
    $('cursor').setAttribute('aria-valuetext',month+' '+year);
    $('prev').disabled=i===0;$('next').disabled=i===dates.length-1;
    $('title').textContent=data.measures[+$('metric').value]+' · '+month+' '+year;
    $('context').textContent='All three rates in '+month+' '+year;
    $('results').replaceChildren();$('cards').replaceChildren();
    for(const [k,rows] of series.entries()){
      const record=rows[i], group=groups[k], name=group[0]+' · '+short(group[1]);
      const stat=node('div'),note=record.diff==null?'No comparable estimate':delta(record.diff)+' pp from '+(+year-1);
      stat.append(node('b',name),node('strong',label(record.rate)),node('span',note));$('results').append(stat);
      const card=node('div');card.append(node('b',name));
      data.measures.forEach((m,j)=>{
        const link=node('button',m);
        link.setAttribute('aria-pressed',+$('metric').value===j);
        link.append(node('strong',label(data.records[group[0]][group[1]][date][3*j])));
        link.onclick=()=>{$('metric').value=j;draw();$('title').scrollIntoView();$('cursor').focus({preventScroll:true})};
        card.append(link);
      });
      $('cards').append(card);
    }
    $('se').textContent='Standard error of each selected rate in percentage points, first group '+label(series[0][i].se,'')+', second group '+label(series[1][i].se,'')+'. See the table for uncertainty in the change.';
    plot(series,i,inspect);
    const parameters=new URLSearchParams([...tags,'month','year','metric','edition'].map(id=>[id,$(id).value]));
    history.replaceState(null,'','#'+parameters);
    $('share').href=location.href;
  }
  function draw(){
    const month=$('month').value;
    dates=data.dates.filter(d=>d.endsWith('-'+month));
    const years=dates.map(d=>d.slice(0,4));
    menu('year',years.map(y=>[y,y]).reverse(),$('year').value||query.get('year'));
    const metric=+$('metric').value;
    groups=[[$('a').value,$('first').value],[$('b').value,$('second').value]];
    series=groups.map(([region,group])=>trend(dates,data.records[region][group],metric));
    $('definition').textContent=definitions[metric]+' Unadjusted, ages 15–24.';
    $('cursor').max=dates.length-1;
    $('history').replaceChildren();
    for(let i=dates.length-1;i>=0;i--){
      series.forEach((rows,k)=>{
        const r=rows[i],line=node('tr');
        line.append(node('th',r.date.slice(0,4)),node('td',groupNames[k]),node('td',label(r.rate)),node('td',label(r.se,'')),node('td',delta(r.diff)),node('td',label(r.error,'')));
        $('history').append(line);
      });
    }
    inspect(years.indexOf($('year').value));
  }
  for(const id of [...tags,'month','metric'])$(id).onchange=draw;
  $('year').onchange=()=>inspect(dates.indexOf($('year').value+'-'+$('month').value));
  $('cursor').oninput=()=>inspect(+$('cursor').value);
  $('prev').onclick=()=>inspect(position-1);
  $('next').onclick=()=>inspect(position+1);
  $('download').onclick=()=>{
    const a=node('a');
    const file=new Blob(['\uFEFF',exportData(dates,groups,data,edition.captured)],{type:'text/csv;charset=utf-8'});
    a.href=URL.createObjectURL(file);a.download='summer-jobs-'+months[$('month').value]+'.csv';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  window.onresize=()=>plot(series,position,inspect);
  $('tool').hidden=false;$('loading').hidden=true;draw();
}
function failed(err){
  $('loading').hidden=false;$('loading').textContent='Unable to load this edition. Retry or open the original Statistics Canada table below.';
  console.error(err);
}
read('summer.json').then(index=>{
  menu('edition',index.editions.map((ed,i)=>[i,ed.captured+' · '+(i+1)]).reverse(),query.get('edition'));
  async function open(){
    $('edition').disabled=true;
    try{
      const ed=index.editions[+$('edition').value];
      setup(index,ed,await read(ed.file));
    }catch(e){$('tool').hidden=true;failed(e)}
    finally{$('edition').disabled=false}
  }
  $('edition').onchange=open;return open();
}).catch(failed);
