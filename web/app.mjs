import {derived, enrich, percent, rateUnit, definitions, monthName, shift, display, change, monthRange, points, csvCell, rateReading, periodIndex, nearestIndex} from "./model.mjs";
const byId = id => document.getElementById(id);
const controlIds = ["left","right","month","lag","metric","span"];
const params = new URLSearchParams(location.search);
const cache = new Map();
let inspected = params.get("at");
let redraw;
const observer = new ResizeObserver(([entry]) => redraw?.(entry.contentRect.width));
observer.observe(byId("chart"));
let edition, revision = 0, downloadRows = [];
function element(tag, value, cls) {
  const item = document.createElement(tag);
  if (value !== undefined) item.textContent = value;
  if (cls) item.className = cls;
  return item;
}
function choose(id, list, value) {
  const select = byId(id);
  if (list) select.replaceChildren(...list.map(([label,v]) => new Option(label,v)));
  const requested = params.get(id);
  select.value = Array.from(select.options).some(o=>o.value===requested) ? requested : value;
}
async function fetchData(path) {
  const response = await fetch("./data/"+path+".json");
  if (!response.ok) throw Error("The saved data could not be read.");
  return response.json();
}
async function records(code) {
  if (!cache.has(code)) cache.set(code, fetchData(code).then(enrich).catch(error=>{cache.delete(code); throw error;}));
  return cache.get(code);
}
function tableHead(labels) {
  const row = element("tr");
  labels.forEach(label=>{const cell=element("th",label); cell.scope="col"; row.append(cell);});
  return row;
}
function metroCard(city, records, month, before) {
  const card = element("article",undefined,"card");
  card.append(element("h3",city.name),element("p",city.province,"sub"));
  const table = element("table");
  table.createTHead().append(tableHead(["Indicator",monthName(month),"Change"]));
  const body=table.createTBody();
  for (const [metric,title] of edition.measures.entries()) {
    if(metric===7) {
      const group=element("th","Calculated from survey estimates");
      group.colSpan=3; group.className="calculated"; body.insertRow().append(group);
    }
    const row=body.insertRow(), label=element("th",title);
    const button=element("button",title,"measure");
    button.type="button"; button.title="Chart "+title;
    button.setAttribute("aria-pressed",String(metric===Number(byId("metric").value)));
    button.onclick=async()=>{
      byId("metric").value=String(metric);
      await render();
      byId("trend-title").focus();
    };
    label.replaceChildren(button);
    label.scope="row"; row.append(label);
    const value=records[month]?.[metric];
    row.insertCell().textContent=display(value,metric);
    row.insertCell().textContent=change(value,records[before]?.[metric],metric);
  }
  const reading=rateReading(records[month]?.[0],records[before]?.[0]);
  if(reading) card.append(element("p",reading,"reading"));
  card.append(table);
  if(city.smallSample && before < "2025-09") card.append(element("p","Statistics Canada flags greater sampling variability here before September 2025.","note"));
  return card;
}
function plot(months, series, metric, width, select) {
  const ns="http://www.w3.org/2000/svg";
  const svg=(tag,attrs,text)=>{
    const n=document.createElementNS(ns,tag);
    for(const [k,v] of Object.entries(attrs)) n.setAttribute(k,v);
    if(text !== undefined) n.textContent=text;
    return n;
  };
  const height=width<520 ? 218 : 270, left=78,right=width-14,top=18,bottom=height-32;
  const chart=svg("svg",{viewBox:`0 0 ${width} ${height}`,role:"img","aria-label":edition.measures[metric]+" from "+monthName(months[0])+" through "+monthName(months.at(-1))+". Monthly values follow in the table."});
  const all=series.flat().filter(Number.isFinite);
  if(!all.length) {
    byId("chart").replaceChildren(element("p","No published values for this selection."));
    return;
  }
  const low=Math.min(...all), high=Math.max(...all);
  const pad=Math.max((high-low)*.12,rateUnit(metric)?.3:100);
  const min=metric>=8 ? Math.min(0,low-pad) : Math.max(0,low-pad), max=metric>=8 ? Math.max(0,high+pad) : high+pad;
  const y=v=>bottom-(v-min)/(max-min)*(bottom-top);
  const x=i=>months.length === 1 ? (left+right)/2 : left+i/(months.length-1)*(right-left);
  const compact=new Intl.NumberFormat("en-CA",{notation:"compact",maximumFractionDigits:2});
  for(let i=0;i<=4;i++) {
    const v=min+(max-min)*i/4;
    chart.append(svg("line",{x1:left,x2:right,y1:y(v),y2:y(v),stroke:"#d6dfd9"}));
    chart.append(svg("text",{x:left-9,y:y(v)+4,"text-anchor":"end",fill:"#435f64","font-size":15},rateUnit(metric)?display(v,metric):compact.format(v)));
  }
  chart.append(svg("text",{x:left,y:height-7,fill:"#435f64","font-size":15},monthName(months[0])));
  if(months.length>1) chart.append(svg("text",{x:right,y:height-7,fill:"#435f64","text-anchor":"end","font-size":15},monthName(months.at(-1))));
  if(min<0 && max>=0) chart.append(svg("line",{x1:left,x2:right,y1:y(0),y2:y(0),stroke:"#53666a","stroke-width":1.6}));
  series.forEach((row,i)=>{
    const colour=i===0?"#116c68":"#a64826";
    chart.append(svg("path",{d:points(row,x,y),fill:"none",stroke:colour,"stroke-width":3,"stroke-dasharray":i?"7 4":"none"}));
    row.forEach((v,t)=>{if(Number.isFinite(v) && !Number.isFinite(row[t-1]) && !Number.isFinite(row[t+1])) chart.append(svg("circle",{cx:x(t),cy:y(v),r:3.5,fill:colour}));});
  });
  const marker=svg("line",{y1:top,y2:bottom,stroke:"#304959","stroke-width":1.5,"stroke-dasharray":"3 3"});
  chart.append(marker);
  const dots=["#116c68","#a64826"].map((fill,i)=>{
    const dot=svg("circle",{r:i?5:7,fill,stroke:"#fff","stroke-width":2});
    chart.append(dot);
    return dot;
  });
  chart.addEventListener("click",event=>{
    const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(chart.getScreenCTM().inverse());
    select(nearestIndex((point.x-left)/(right-left),months.length));
  });
  byId("chart").replaceChildren(chart);
  return index=>{
    marker.setAttribute("x1",x(index));
    marker.setAttribute("x2",x(index));
    dots.forEach((dot,i)=>{
      const value=series[i][index];
      dot.setAttribute("visibility",Number.isFinite(value)?"visible":"hidden");
      dot.setAttribute("cx",x(index));
      if(Number.isFinite(value)) dot.setAttribute("cy",y(value));
    });
  };
}
function share(values, commit=true) {
  const link=new URL(location.href);
  link.search=new URLSearchParams(inspected ? {...values,at:inspected} : values).toString();
  if(commit && link.href!==location.href) history.replaceState(null,"",link);
  byId("share").href=link.href;
}
function inspector(values, months, series, pair, rows) {
  const metric=Number(values.metric), cursor=byId("cursor"), last=months.length-1;
  cursor.max=String(last);
  cursor.disabled=last===0;
  const figures=pair.map((city,i)=>{
    const block=element("div");
    const number=element("strong");
    block.append(element("i",undefined,i?"key second":"key"),city.name,number);
    byId("legend").append(block);
    return number;
  });
  let position, mark, plotWidth;
  function select(index,commit=true) {
    if(position!==undefined) rows[position].removeAttribute("aria-current");
    position=index;
    rows[index].setAttribute("aria-current","true");
    cursor.value=String(index);
    const month=monthName(months[index]);
    cursor.setAttribute("aria-valuetext",month);
    byId("prev").disabled=index===0;
    byId("next").disabled=index===last;
    byId("period").textContent=month;
    figures.forEach((figure,i)=>figure.textContent=display(series[i][index],metric));
    byId("gap").textContent=change(series[0][index],series[1][index],metric);
    mark?.(index);
    inspected=index===last ? null : months[index];
    share(values,commit);
  }
  cursor.oninput=()=>select(cursor.valueAsNumber,false);
  cursor.onchange=()=>share(values);
  byId("prev").onclick=()=>select(position-1);
  byId("next").onclick=()=>select(position+1);
  byId("view-row").onclick=()=>{
    byId("values").open=true;
    const row=rows[position];
    row.tabIndex=-1;
    row.focus({preventScroll:true});
    row.scrollIntoView({block:"center"});
  };
  byId("inspect").hidden=false;
  redraw=size=>{
    const width=Math.max(320,Math.round(size));
    if(width===plotWidth) return;
    plotWidth=width;
    mark=plot(months,series,metric,width,select);
    mark?.(position);
  };
  select(periodIndex(months,inspected));
  redraw(byId("chart").clientWidth);
}
async function render() {
  const version=++revision;
  const values=Object.fromEntries(controlIds.map(id=>[id,byId(id).value]));
  const {left,right,month}=values;
  const metric=Number(values.metric), before=shift(month,-Number(values.lag));
  const months=monthRange(edition.months,month,Number(values.span));
  const pair=[left,right].map(id=>edition.metros.find(m=>m.id===id));
  if(inspected && !months.includes(inspected)) inspected=null;
  share(values);
  redraw=null;
  byId("inspect").hidden=true;
  byId("baseline").textContent="";
  byId("definition").textContent="";
  byId("labels").replaceChildren();
  byId("source-keys").textContent="";
  byId("status").textContent="Loading the comparison…";
  byId("download").disabled=true;
  byId("cards").replaceChildren(); byId("chart").replaceChildren(); byId("legend").replaceChildren(); byId("history").replaceChildren();
  const data=await Promise.all([records(left),records(right)]).catch(()=>null);
  if(version!==revision) return;
  if(!data){ byId("status").textContent="These metro files could not be loaded. Reload the page to try again."; return; }
  byId("cards").replaceChildren(...pair.map((city,i)=>metroCard(city,data[i],month,before)));
  const comparison=`Period ending ${monthName(month)} · change since ${monthName(before)} · pp = percentage points.`;
  byId("status").textContent=comparison;
  byId("baseline").textContent=comparison;
  byId("definition").replaceChildren(element("strong",edition.measures[metric]+". "),definitions[metric]);
  const series=data.map(rows=>months.map(m=>rows[m]?.[metric]));
  byId("source-keys").textContent=`Look up ${pair.map(c=>c.name+" (CMA "+c.id+")").join(" and ")} in the Labour Force Survey. The source reports counts in thousands. See the calculations below for derived indicators.`;
  byId("labels").replaceChildren(tableHead(["Period ending",...pair.map(c=>c.name)]));
  const rows=months.map((m,i)=>{
    const row=element("tr"), label=element("th",monthName(m)); label.scope="row"; row.append(label);
    series.forEach(s=>row.append(element("td",display(s[i],metric))));
    return row;
  });
  byId("history").replaceChildren(...rows.slice().reverse());
  inspector(values,months,series,pair,rows);
  downloadRows=[["end_month","cma","geography","indicator","unit","value","source_status"]];
  months.forEach((m,i)=>pair.forEach((city,c)=>{
    const v=series[c][i];
    downloadRows.push([m,city.id,city.name,edition.measures[metric],percent(metric)?"percent":metric===11?"percentage points":"persons",Number.isFinite(v)?v:"",Number.isFinite(v)?(metric>=7?"calculated":""):v||"unavailable"]);
  }));
  byId("download").disabled=false;
}
byId("download").addEventListener("click",()=>{
  const blob=new Blob([downloadRows.map(r=>r.map(csvCell).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob), link=element("a");
  link.href=url;link.download=`metro-economy-${byId("left").value}-${byId("right").value}-${byId("month").value}.csv`;
  link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
});
async function start() {
  edition=await fetchData("summary");
  edition.measures.push(...derived);
  const provinces={"Nova Scotia":"NS","British Columbia":"BC","Alberta":"AB","Ontario":"ON",
    "Quebec":"QC","Québec":"QC","Ontario/Quebec":"ON/QC","Manitoba":"MB","New Brunswick":"NB",
    "Saskatchewan":"SK","Newfoundland and Labrador":"NL","Prince Edward Island":"PE"};
  const cities=edition.metros.map(c=>[c.name+" · "+(provinces[c.province]||c.province),c.id]);
  choose("left",cities,"205");choose("right",cities,"933");
  choose("month",edition.months.slice().reverse().map(v=>[monthName(v),v]),edition.through);
  choose("metric",edition.measures.map((m,i)=>[m,String(i)]),"0");
  choose("lag",null,"12"); choose("span",null,"60");
  controlIds.forEach(id=>byId(id).addEventListener("change",()=>{
    if(id==="month") inspected=null;
    render();
  }));
  await render();
}
start().catch(()=>{byId("status").textContent="The snapshot index could not be loaded. Reload the page or download the complete CSV.";});
