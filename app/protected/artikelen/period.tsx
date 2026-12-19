"use client";

import { useState } from "react";
import { DateField } from "../statistieken/date-filters";

export function Period({initial,year,from,to}:{initial:string;year:string;from:string;to:string}) {
  const [mode,setMode] = useState(initial);
  const control = "mt-1.5 block h-12 w-full min-w-0 rounded-xl border border-[#afc6ba] bg-white px-3 text-base";
  return <div className="mt-4 flex min-w-0 flex-col gap-3 text-sm sm:flex-row">
    <label className="min-w-0 font-medium sm:w-48">Pakbondatum
      <select name="period" value={mode} onChange={e=>setMode(e.target.value)} className={control}>
        <option value="all">Alle datums</option>
        <option value="year">Jaar</option>
        <option value="day">Eén dag</option>
        <option value="range">Van tot en met</option>
      </select>
    </label>
    {mode==="year" && <label className="font-medium">Jaar
      <input className={control} name="year" type="number" min="1000" max="9999" step="1" inputMode="numeric" defaultValue={year} required/>
    </label>}
    {(mode==="range" || mode==="day") &&
      <div className="grid min-w-0 flex-1 gap-3 min-[400px]:grid-cols-2">
        <DateField name="from" label={mode==="day"?"Datum":"Vanaf"} initial={from} required/>
        {mode==="range" && <DateField name="to" label="Tot en met" initial={to} required/>}
      </div>}
  </div>;
}
