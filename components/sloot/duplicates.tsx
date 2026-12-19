import Link from "@/components/navigation-link";
import { AlertTriangle } from "lucide-react";
import { keepDuplicate } from "@/app/actions/notes";

export type Duplicate = {id:string; original:string; supplier:string; number:string; branch:string; existingBranch:string; created:string; key:string};

export function DuplicateList({rows}:{rows:Duplicate[] | null}) {
  if (!rows) return <p role="alert">De controle op dubbele pakbonnen is niet beschikbaar. Vernieuw de pagina.</p>;
  if (!rows.length) return null;
  return <details className="my-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" aria-live="polite">
    <summary className="flex cursor-pointer flex-wrap items-center gap-2 font-semibold"><AlertTriangle size={18}/>{rows.length===1?"Mogelijk dubbele pakbon":rows.length+" mogelijk dubbele pakbonnen"}<span className="ml-auto underline">Bekijk meldingen</span></summary>
    <p className="mt-1">Deze leverancier en dit pakbonnummer komen al voor. Controleer of het om dezelfde levering gaat.</p>
    <div className="mt-2 max-h-48 divide-y divide-amber-200 overflow-auto">
      {rows.map(d=><div key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
        <span className="break-all font-medium">{d.supplier} · {d.number} · {d.branch}</span>
        <div className="flex flex-wrap items-center gap-4">
          <Link prefetch={false} href={"/protected/pakbonnen?note="+d.original} className="underline">Bestaande bekijken</Link>
          <Link prefetch={false} href={"/protected/pakbonnen?note="+d.id} className="rounded-lg bg-amber-900 px-3 py-2 text-white">Nieuwe beoordelen</Link>
        </div>
      </div>)}
    </div>
  </details>;
}

export function DuplicateWarning({match}:{match:Duplicate}) {
  return <section role="alert" className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
    <strong>Mogelijk dubbele pakbon</strong>
    <p className="my-2">Nummer {match.number} van {match.supplier} is al geüpload voor {match.existingBranch} op {new Date(match.created).toLocaleString("nl-NL",{timeZone:"Europe/Amsterdam",dateStyle:"short",timeStyle:"short"})}.</p>
    <p>Is dit een andere levering? Voeg deze dan alsnog toe en controleer de gegevens. Anders kun je de nieuwe pakbon onderaan afwijzen.</p>
    <form action={keepDuplicate} className="mt-3 flex flex-wrap items-center gap-3">
      <input type="hidden" name="id" value={match.id}/>
      <input type="hidden" name="original" value={match.original}/>
      <input type="hidden" name="key" value={match.key}/>
      <a href={"/protected/pakbonnen?note="+match.original} target="_blank" rel="noopener" className="underline">Bestaande bekijken ↗</a>
      <button className="rounded-xl bg-[#173b2b] px-4 py-3 text-white">Alsnog toevoegen</button>
    </form>
  </section>;
}
