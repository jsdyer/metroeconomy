export const value=raw=>Array.isArray(raw)?raw[0]:Number.isFinite(raw)?raw:null;
export const flag=raw=>Array.isArray(raw)?raw[1]:typeof raw==='string'?raw:'';
export function label(raw,unit='%'){
  const n=value(raw),code=flag(raw);
  if(n===null)return code==='x'?'Suppressed':code==='F'?'Unreliable':'—';
  return n.toFixed(1)+unit+(code?' '+code:'');
}
export function change(a,b){
  return value(a)==null||value(b)==null?null:Math.round(10*(value(a)-value(b)))/10;
}
export const delta=n=>n===null?'—':(n>0?'+':'')+n.toFixed(1);
export function trend(dates,series,index){
  return dates.map(date=>{
    const row=series[date];
    const last=series[(Number(date.slice(0,4))-1)+date.slice(4)];
    const offset=index*3;
    return {date,rate:row[offset],se:row[offset+1],diff:change(row[offset],last?.[offset]),error:row[offset+2]};
  });
}
export function exportData(dates,groups,data,saveDate){
  const rows=[['edition','date','geography','student_status','age','indicator','rate_percent','status','se_pp','se_flag','annual_change_pp','se_annual_change_pp','change_se_flag']];
  for(const [place,group] of groups){
    data.measures.forEach((name,i)=>{
      for(const r of trend(dates,data.records[place][group],i)){
        rows.push([saveDate,r.date,place,group,'15–24',name,value(r.rate),flag(r.rate),value(r.se),flag(r.se),r.diff,value(r.error),flag(r.error)]);
      }
    });
  }
  return rows.map(row=>row.map(x=>{
    let text=String(x??'');
    if(typeof x==='string'&&/^\s*[=+@-]/.test(text))text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  }).join(',')).join('\r\n');
}
