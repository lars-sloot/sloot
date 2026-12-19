"use client";

import { FilterSelect } from "./filter-select";
import { useState } from "react";
import { DateField } from "../statistieken/date-filters";

export function Period({initial,year,from,to,openEnded=false}:{openEnded?:boolean;initial:string;year:string;from:string;to:string}) {
  const [mode,setMode] = useState(initial);
  const control = "mt-1.5 block h-12 w-full min-w-0 rounded-xl border border-[#afc6ba] bg-white px-3 text-base";
  return <>
    <div className="min-w-0 flex-[1_1_100%] text-sm font-semibold sm:flex-[1_1_13rem] xl:flex-[0_0_14rem]">Pakbondatum
      <FilterSelect name="period" initial={mode} onChange={setMode} options={[
        {value:"all",label:"Alle datums"},
        {value:"year",label:"Jaar"},
        {value:"day",label:"Eén dag"},
        {value:"range",label:"Van tot en met"}
      ]}/>
    </div>
    {mode==="year" && <label className="basis-full text-sm font-medium sm:[&>input]:w-56">Jaar
      <input className={control} name="year" type="number" min="1000" max="9999" step="1" inputMode="numeric" defaultValue={year} required/>
    </label>}
    {(mode==="range" || mode==="day") &&
      <div className="grid min-w-0 basis-full gap-3 text-sm min-[400px]:grid-cols-2 md:max-w-xl">
        <DateField name="from" label={mode==="day"?"Datum":"Vanaf"} initial={from} required={!openEnded || mode==='day'}/>
        {mode==="range" && <DateField name="to" label="Tot en met" initial={to} required={!openEnded}/>}
      </div>}
  </>;
}
