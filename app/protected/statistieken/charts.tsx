"use client";

import {useState} from "react";
import {Building2, Truck} from "lucide-react";

type Totals = {name:string; notes:number; units:number};
type Row = Totals & {id:string; supplier:string|null};
type Metric = "notes" | "units";
const fmt = new Intl.NumberFormat("nl-NL").format;
const labels = {notes:"Pakbonnen", units:"Artikelen"};

// Match known invoice headings only. Keep the original note unchanged.
function supplierName(raw:string) {
  const name = raw.replace(/, TechniPark Julius-Saxler-Str\. 3, D-54550 Daun\/Eifel$/i,"").replace(/\s*(?:[,·|]\s*|\()(?=[^,·|]*\d[^,·|]*[,·|].*\d{4,5}).*$/u,"").trim();
  if (/^wagelaar( de rijwielgroothandel)?$/i.test(name)) return "Wagelaar";
  if (/^shimano( benelux b\.v\.)?$/i.test(name)) return "Shimano";
  if (/^cortina pendlr( \(powered by kruitbosch\))?$/i.test(name)) return "Cortina PENDLR";
  if (/^abus (?:\||\() *august bremicker söhne kg\)?$/i.test(name)) return "ABUS";
  if (/^gazelle$/i.test(name)) return "Gazelle";
  return name || raw;
}

function add(map:Map<string,Totals>, key:string, name:string, row:Row) {
  const item = map.get(key) ?? {name,notes:0,units:0};
  item.notes += row.notes;
  item.units += row.units;
  map.set(key,item);
}

function Ranking({items,metric,branches=false}: {items:Totals[];metric:Metric;branches?:boolean}) {
  const [ascending,setAscending] = useState(false);
  const sorted = items.slice().sort((a,b)=> (ascending ? 1 : -1)*(a[metric]-b[metric]) || a.name.localeCompare(b.name,"nl"));
  const values = items.map(i=>i[metric]);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const Icon = branches ? Building2 : Truck;
  return <section className="min-w-0 rounded-2xl border border-[#dae5db] bg-white p-4 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Icon size={20}/>{branches?"Filialen":"Leveranciers"}</h2>
      <button className="rounded-lg bg-[#edf4ee] px-3 py-2 text-sm text-green-900" onClick={()=>setAscending(!ascending)}>
        {ascending?"↑ Minste eerst":"↓ Meeste eerst"}
      </button>
    </div>
    {!items.length && <p className="mt-4">Geen gegevens beschikbaar.</p>}
    <ol className="mt-3 divide-y divide-[#ecf1ec]">
      {sorted.map(item=>{
        const v = item[metric];
        return <li key={item.name} className="py-4">
          <div className="flex items-start justify-between gap-3 text-sm">
            <span className="break-words font-medium [overflow-wrap:anywhere]">{item.name}</span>
            <strong className="text-base tabular-nums">{fmt(v)}</strong>
          </div>
          <div aria-hidden className="my-2 h-2.5 overflow-hidden rounded-full bg-[#edf2ee]">
            <div className={branches?"h-full rounded-full bg-[#267752]":"h-full rounded-full bg-[#458786]"}
              style={{width:100*Math.abs(v)/(Math.max(Math.abs(low),Math.abs(high))||1)+"%"}}/>
          </div>
          <div className="flex justify-between text-xs text-[#52655b]">
            <span>{fmt(item.notes)} {item.notes===1?"pakbon":"pakbonnen"} · {fmt(item.units)} {item.units===1?"artikel":"artikelen"}</span>
            {low!==high && (v===high || v===low) && <b>{v===high?"Meeste":"Minste"}</b>}
          </div>
        </li>;
      })}
    </ol>
  </section>;
}

export function Charts({rows}:{rows:Row[]}) {
  const [metric,setMetric]=useState<Metric>("notes");
  const [branch,setBranch]=useState("");
  const branches = new Map<string,Totals>();
  const suppliers = new Map<string,Totals>();
  let notes=0,units=0,unknown=0;
  const current = rows.some(r=>r.id===branch) ? branch : "";
  for(const row of rows){
    add(branches,row.id,row.name,row);
    notes+=row.notes;
    units+=row.units;
    if(current && row.id!==current) continue;
    if(row.supplier) {
      const name = supplierName(row.supplier);
      add(suppliers,name.toLowerCase(),name,row);
    }
    else unknown+=row.notes;
  }
  if(!notes) return <p>Geen pakbonnen gevonden voor deze selectie.</p>;
  return <>
    <div className="grid grid-cols-2 gap-3" role="group" aria-label="Kies wat je wilt vergelijken">
      {(["notes","units"] as const).map(key=>
        <button key={key} aria-pressed={metric===key} onClick={()=>setMetric(key)}
          className={"rounded-2xl border p-4 text-left shadow-sm sm:p-6 "+(metric===key?"border-[#173b2b] bg-[#173b2b] text-white":"border-[#dae5db] bg-white")}>
          <span className="block text-sm">{labels[key]}</span>
          <strong className="text-3xl">{fmt(key==="notes"?notes:units)}</strong>
        </button>)}
    </div>
    <p className="text-sm text-[#52655b]">Kies hierboven wat je wilt vergelijken. Artikelen zijn de opgetelde aantallen op de pakbonnen. Regels zonder aantal tellen niet mee.</p>
    <div className="grid items-start gap-5 md:grid-cols-2">
      <Ranking branches items={[...branches.values()]} metric={metric}/>
      <div className="min-w-0 space-y-3">
        <label className="flex flex-wrap items-center justify-between gap-2 text-sm">Leveranciers per filiaal
          <select className="max-w-full rounded-xl border bg-white p-2 text-base" value={current} onChange={e=>setBranch(e.target.value)}>
            <option value="">Alle filialen</option>
            {[...branches].map(([id,b])=><option key={id} value={id}>{b.name}</option>)}
          </select>
        </label>
        {unknown>0 && <p className="text-sm">Buiten de ranglijst · {fmt(unknown)} zonder leverancier</p>}
        <Ranking items={[...suppliers.values()]} metric={metric}/>
      </div>
    </div>
  </>;
}
