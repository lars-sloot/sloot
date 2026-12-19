"use client";

import { useState } from "react";
import Form from "next/form";
import { CalendarDays } from "lucide-react";

export function DateField({ name, initial, label, required = false }: {
  name: "from" | "to"; initial: string; label: string; required?: boolean;
}) {
  const [value, setValue] = useState(initial);
  return (
    <label className="block min-w-0 flex-1 font-medium">
      {label}
      <span className="relative mt-1.5 block rounded-xl border border-[#afc6ba] bg-white focus-within:border-[#21704e] focus-within:ring-2 focus-within:ring-[#21704e]/20">
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-between gap-2 px-3 text-base md:hidden">
          {value ? value.split("-").reverse().join("-") : <span className="font-normal text-[#536b60]">Kies datum</span>}
          <CalendarDays size={20} className="shrink-0 text-[#21694e]"/>
        </span>
        <input required={required} type="date" name={name} defaultValue={initial}
          onChange={event => setValue(event.currentTarget.value)}
          className="relative block h-12 w-full min-w-0 cursor-pointer appearance-none rounded-xl bg-transparent px-3 text-base opacity-0 md:appearance-auto md:opacity-100 max-md:[&::-webkit-calendar-picker-indicator]:absolute max-md:[&::-webkit-calendar-picker-indicator]:inset-0 max-md:[&::-webkit-calendar-picker-indicator]:h-full max-md:[&::-webkit-calendar-picker-indicator]:w-full"/>
      </span>
    </label>
  );
}

export function DateFilters({ from, to, approved }: {
  from: string; to: string; approved: boolean;
}) {
  return (
    <Form action="/protected/statistieken" className="flex flex-col gap-3 rounded-2xl border border-[#dae5db] bg-white p-4 text-sm shadow-sm xl:flex-row xl:items-end">
      <fieldset className="min-w-0 flex-1">
        <legend className="mb-3 text-base font-semibold xl:sr-only">Pakbondatum</legend>
        <div className="grid gap-3 min-[380px]:grid-cols-2">
          <DateField name="from" label="Vanaf" initial={from}/>
          <DateField name="to" label="Tot en met" initial={to}/>
        </div>
      </fieldset>
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" className="size-5 accent-green-800" name="approved" defaultChecked={approved}/>
        Alleen geaccordeerd
      </label>
      <div className="flex items-center gap-2">
        <button className="h-12 flex-1 rounded-xl bg-[#173b2b] px-5 font-medium text-white">Toepassen</button>
        <a href="/protected/statistieken" className="p-3 underline">Wissen</a>
      </div>
    </Form>
  );
}

