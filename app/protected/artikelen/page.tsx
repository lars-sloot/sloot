import Form from "next/form";
import Link from "@/components/navigation-link";
import { createClient } from "@/lib/supabase/server";
import { ArrowUpRight, Search } from "lucide-react";

type Item = {id:string; delivery_number:string|null; delivery_date:string|null; status:string;
  supplier:string|null; branch:string; description:string|null; article_code:string|null; ean:string|null;
  line_number:number; quantity:number|null; unit:string};
type History = {deliveries:number; lines:number; missing:number; amounts:{unit:string;amount:number}[]; items:Item[]};
const fmt = new Intl.NumberFormat("nl-NL").format;

export default async function Articles({searchParams}:{searchParams:Promise<{q?:string;pending?:string;page?:string}>}) {
  const params = await searchParams;
  const term = typeof params.q==="string" ? params.q.trim().slice(0,150) : "";
  const pending = params.pending==="on";
  const page = Math.max(1,Math.min(1000000,parseInt(params.page || "1",10)||1));
  const client = await createClient();
  const result = term ? await client.rpc("article_history",{term,requested_page:page,include_pending:pending}) : null;
  const history = result?.data as History|null;
  const href = (n:number)=>"/protected/artikelen?"+new URLSearchParams({q:term,page:String(n),...(pending?{pending:"on"}:{})});
  return <div className="space-y-6">
    <div><p className="sloot-kicker">Leveringen</p>
      <h1 className="mt-1 text-3xl font-semibold">Artikelhistorie</h1>
      <p className="mt-2 text-[#52685e]">Zoek in geaccordeerde pakbonnen van je filialen. De aantallen tonen leveringen, geen actuele voorraad.</p>
    </div>
    <Form key={JSON.stringify(params)} action="/protected/artikelen" className="rounded-2xl border bg-white p-4 shadow-sm">
      <label htmlFor="article" className="text-sm font-semibold">Artikelnummer, EAN-code of beschrijving</label>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <input id="article" name="q" type="search" maxLength={150} required defaultValue={term}
          className="min-w-0 flex-1 rounded-xl border border-[#bfd1c5] p-3" placeholder="Bijvoorbeeld remblokje"/>
        <button className="flex items-center justify-center gap-2 rounded-xl bg-[#173b2b] px-5 py-3 text-white"><Search size={18}/>Zoeken</button>
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm"><input name="pending" type="checkbox" className="size-5 accent-green-800" defaultChecked={pending}/>Ook nog te controleren pakbonnen meetellen</label>
    </Form>
    {result?.error && <p role="alert">Zoeken mislukt. Probeer het opnieuw.</p>}
    {history && (history.lines===0 ? <p>Geen artikelregels gevonden voor ‘{term}’.</p> : <>
      <div className="rounded-2xl bg-[#103f33] p-5 text-white">
        <p className="break-words text-sm">Alle resultaten voor ‘{term}’ {pending ? "inclusief openstaande pakbonnen" : "op geaccordeerde pakbonnen"}</p>
        <p className="mt-2 text-2xl font-bold text-[#cef193]">{fmt(history.deliveries)} {history.deliveries===1?"pakbon":"pakbonnen"} · {fmt(history.lines)} {history.lines===1?"regel":"regels"}</p>
        <p className="mt-2">{history.amounts.map(a=>fmt(a.amount)+" "+a.unit).join(" · ")}</p>
        {!!history.missing && <p className="mt-1 text-sm">Regels zonder aantal · {history.missing}</p>}
      </div>
      <ul className="divide-y overflow-hidden rounded-2xl border bg-white shadow-sm">
        {history.items.map(item=><li key={item.id+"-"+item.line_number}>
          <Link prefetch={false} href={"/protected/pakbonnen?note="+item.id} className="block p-5 hover:bg-green-50">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <strong>{item.delivery_date?.split("-").reverse().join("-") || "Datum onbekend"} · {item.branch}</strong>
              {item.status==="pending" && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs">Te controleren</span>}
            </div>
            <div className="mt-2 flex flex-wrap justify-between gap-2 font-semibold">
              <span className="break-words [overflow-wrap:anywhere]">{item.description || "Omschrijving ontbreekt"}</span>
              <span className="text-green-800">{item.quantity==null?"Aantal onbekend":fmt(item.quantity)+" "+item.unit}</span>
            </div>
            <p className="mt-1 break-all text-sm text-[#52685e]">{[item.article_code,item.ean && "EAN "+item.ean].filter(Boolean).join(" · ")}</p>
            <p className="mt-3 break-words text-sm text-[#21694e]">{item.supplier || "Onbekende leverancier"} · Pakbon {item.delivery_number || "bekijken"} <ArrowUpRight className="inline" size={16}/></p>
          </Link>
        </li>)}
      </ul>
      {history.lines>25 && <nav className="flex justify-between gap-3 text-sm">
        {page>1 && <Link href={href(page-1)}>← Vorige</Link>}
        <span>Pagina {page} van {Math.ceil(history.lines/25)}</span>
        {history.lines>page*25 && <Link href={href(page+1)}>Volgende →</Link>}
      </nav>}
    </>)}
  </div>;
}
