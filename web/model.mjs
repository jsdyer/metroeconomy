export const definitions = [
  "Unemployed people as a percentage of the labour force (people who are employed or unemployed).",
  "Employed people as a percentage of the survey population aged 15 and older.",
  "People in the labour force as a percentage of the survey population aged 15 and older.",
  "Estimated number of employed people in the metropolitan area.",
  "Estimated number of people classified as unemployed under the Labour Force Survey definition.",
  "Estimated number of employed and unemployed people combined.",
  "Estimated survey population aged 15 and older."
];
export const number = new Intl.NumberFormat("en-CA");
export function monthName(key) {
  return new Intl.DateTimeFormat("en-CA", {month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(key+"-15T00:00:00Z"));
}
export function shift(month, offset) {
  const [year, part] = month.split("-").map(Number);
  return new Date(Date.UTC(year, part-1+offset, 1)).toISOString().slice(0,7);
}
export function display(value, metric) {
  if (!Number.isFinite(value)) return value === "x" ? "Suppressed" : "Unavailable";
  return rateUnit(metric) ? value.toFixed(1)+(metric===11?" pp":"%") : number.format(value);
}
export function change(current, base, metric) {
  if (![current,base].every(Number.isFinite)) return "Unavailable";
  const delta = Math.round((current-base)*10)/10;
  return (delta>0 ? "+" : "")+(rateUnit(metric) ? delta.toFixed(1)+" pp" : number.format(delta));
}
export function monthRange(months, end, span) {
  const valid = months.filter(m => m <= end);
  return span > 0 ? valid.slice(-span) : valid;
}
export function points(points, x, y) {
  let next = "M";
  return points.map((p,i) => {
    if (!Number.isFinite(p)) { next = "M"; return ""; }
    const entry = next+x(i).toFixed(2)+" "+y(p).toFixed(2);
    next = "L";
    return entry;
  }).join(" ");
}
export function csvCell(v) { return '"'+String(v??"").replaceAll('"','""')+'"'; }
export function rateReading(current, previous) {
  if (![current,previous].every(Number.isFinite)) return "";
  const delta=Math.round((current-previous)*10)/10;
  if(delta===0) return `The unemployment rate held at ${display(current,0)}.`;
  const size=Math.abs(delta);
  return `The unemployment rate ${delta>0?"rose":"fell"} by ${size.toFixed(1)} percentage ${size===1?"point":"points"}, from ${display(previous,0)} to ${display(current,0)}.`;
}

export const derived = [
  "Outside the labour force", "Employment growth (annual)", "Labour force growth (annual)",
  "Population growth, ages 15+ (annual)", "Employment minus population growth"
];
definitions.push(
  "Survey population aged 15+ minus the labour force. People outside the labour force include retirees, students and others who are neither employed nor classified as unemployed.",
  ...["employed people","people in the labour force","people aged 15+ in the survey population"].map(group =>
    "Percentage change in "+group+" since the same period a year earlier. A negative value means the count fell."),
  "Annual employment growth minus annual growth in the survey population aged 15+, in percentage points. Above zero means employment grew faster or fell more slowly. Both counts can fall."
);
export const percent = i => i < 3 || (i >= 8 && i <= 10);
export const rateUnit = i => percent(i) || i === 11;
const round = n => Math.round(n*10)/10;
function growth(a,b) {
  if (a==="x" || b==="x") return "x";
  return Number.isFinite(a) && Number.isFinite(b) && b>0 ? (a/b-1)*100 : null;
}
export function enrich(rows) {
  return Object.fromEntries(Object.entries(rows).map(([m,row])=>{
    const prior = rows[shift(m,-12)] || [];
    const rates = [3,5,6].map(i=>growth(row[i],prior[i]));
    const outside = row[5]==="x" || row[6]==="x" ? "x" :
      [row[5],row[6]].every(Number.isFinite) ? row[6]-row[5] : null;
    const [jobs,,population] = rates;
    const gap = [jobs,population].includes("x") ? "x" :
      [jobs,population].every(Number.isFinite) ? round(jobs-population) : null;
    return [m,[...row,outside,...rates.map(n=>Number.isFinite(n)?round(n):n),gap]];
  }));
}

// Inspect an exact saved period only while it is inside the visible window.
export function periodIndex(months, requested) {
  const index = months.indexOf(requested);
  return index < 0 ? months.length - 1 : index;
}

export function nearestIndex(fraction, count) {
  return Math.round(Math.min(1, Math.max(0, fraction)) * (count - 1));
}
