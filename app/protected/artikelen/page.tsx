import { FilterSelect } from "./filter-select";
import { getViewerProfile } from "@/lib/supabase/viewer";
import { Period } from "./period";
import Form from "next/form";
import Link from "@/components/navigation-link";
import { createClient } from "@/lib/supabase/server";
import { ArrowUpRight, Search } from "lucide-react";

type Item = {id:string; delivery_number:string|null; delivery_date:string|null; status:string;
  supplier:string|null; branch:string; description:string|null; article_code:string|null; ean:string|null;
  line_number:number; quantity:number|null; unit:string};
type History = {deliveries:number; lines:number; missing:number; amounts:{unit:string;amount:number}[]; items:Item[]};
const fmt = new Intl.NumberFormat("nl-NL").format;

function validDate(value: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(+date) && date.toISOString().startsWith(value);
}

export default async function Articles({searchParams}:{searchParams:Promise<{branch?:string;q?:string;pending?:string;page?:string;period?:string;year?:string;from?:string;to?:string}>}) {
  const params = await searchParams;
  const term = typeof params.q==="string" ? params.q.trim().slice(0,150) : "";
  const pending = params.pending==="on";
  const page = Math.max(1,Math.min(1000000,parseInt(params.page || "1",10)||1));
  const mode = params.period || "all";
  const currentYear = new Intl.DateTimeFormat("nl-NL",{year:"numeric",timeZone:"Europe/Amsterdam"}).format(new Date());
  const year = typeof params.year==="string" ? params.year : "";
  const from = typeof params.from==="string" ? params.from : "";
  const to = typeof params.to==="string" ? params.to : "";
  const start = mode==="year" ? year+"-01-01" : from;
  const end = mode==="year" ? year+"-12-31" : mode==="day" ? start : to;
  const filtered = mode!=="all";
  const invalid = filtered && (!["day","range","year"].includes(mode) || !validDate(start) || !validDate(end) || start>end);
  const display = (d:string)=>d.split("-").reverse().join("-");
  const label = mode==="year" ? year : mode==="day" ? display(start) : display(start)+" t/m "+display(end);
  const client = await createClient();
  const profile = await getViewerProfile();
  const isAdmin = profile?.role === "admin";
  const branch = isAdmin && typeof params.branch==="string" ? params.branch : "";
  const validBranch = !branch || /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(branch);
  const [branchList,result] = await Promise.all([
    isAdmin ? client.from("branches").select("id,name").eq("organization_id",profile.organization_id).order("name") : null,
    !invalid && validBranch ? client.rpc("article_history_branch",{
    branch_filter:branch || null,
    term,requested_page:page,include_pending:pending,date_from:filtered?start:null,date_to:filtered?end:null
  }) : null]);
  const branches = branchList?.data ?? [];
  const selected = branches.find(b=>b.id===branch);
  const unknownBranch = Boolean(branch && !selected);
  const history = unknownBranch ? null : result?.data as History|null;
  const filters = new URLSearchParams({q:term,...(pending?{pending:"on"}:{})});
  if(branch) filters.set("branch",branch);
  const clearDates = "/protected/artikelen?"+filters;
  filters.set("period",mode);
  if(mode==="year") filters.set("year",year);
  if(mode==="day" || mode==="range") filters.set("from",from);
  if(mode==="range") filters.set("to",to);
  const href = (n:number)=>"/protected/artikelen?"+filters+"&page="+n;
  return <div className="space-y-6">
    <div><p className="sloot-kicker">Leveringen</p>
      <h1 className="mt-1 text-3xl font-semibold">Artikelhistorie</h1>
      <p className="mt-2 text-[#52685e]">Zoek in geaccordeerde pakbonnen van je filialen. De aantallen tonen leveringen, geen actuele voorraad.</p>
    </div>
    <Form key={JSON.stringify(params)} action="/protected/artikelen" className="rounded-2xl border bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-end gap-4">
      <div className="min-w-0 flex-[1_1_100%] xl:flex-[1_1_18rem]">
      <label htmlFor="article" className="text-sm font-semibold">Artikelnummer, EAN-code of beschrijving</label>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <input id="article" name="q" type="search" maxLength={150} defaultValue={term}
          className="min-w-0 flex-1 rounded-xl border border-[#bfd1c5] p-3" placeholder="Zoek een artikel of kies een datum"/>
      </div>
      </div>
      {isAdmin && <label className="min-w-0 flex-[1_1_100%] text-sm font-semibold sm:flex-[1_1_13rem] xl:flex-[0_0_14rem]">Filiaal
        <FilterSelect name="branch" defaultValue={branch}>
          <option value="">Alle filialen</option>
          {unknownBranch && <option value={branch} disabled>Onbekend filiaal</option>}
          {branches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
        </FilterSelect>
      </label>}
      <Period initial={mode} year={year||currentYear} from={from} to={to}/>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <label className="flex items-center gap-2 text-sm"><input name="pending" type="checkbox" className="size-5 accent-green-800" defaultChecked={pending}/>Ook nog te controleren pakbonnen meetellen</label>
      <div className="flex flex-wrap items-center gap-4">
        {filtered && <Link href={clearDates} className="text-sm underline">Datumfilter wissen</Link>}
        <button className="flex items-center justify-center gap-2 rounded-xl bg-[#173b2b] px-5 py-3 text-white"><Search size={18}/>Zoeken</button>
      </div></div>
    </Form>
    {invalid && <p role="alert">Kies een geldige pakbondatum. De einddatum mag niet vóór de begindatum liggen.</p>}
    {branchList?.error ? <p role="alert">Filialen laden is mislukt. Vernieuw de pagina.</p> : unknownBranch && <p role="alert">Kies een geldig filiaal.</p>}
    {result?.error && <p role="alert">Zoeken mislukt. Probeer het opnieuw.</p>}
    {history && (history.lines===0 ? <p>Geen artikelregels gevonden voor deze selectie.</p> : <>
      <div className="rounded-2xl bg-[#103f33] p-5 text-white">
        <p className="break-words text-sm">{term ? "Resultaten voor ‘"+term+"’" : "Alle artikelen"}{selected && " · "+selected.name}{filtered && " · "+label+" ·"} {pending ? "inclusief openstaande pakbonnen" : "op geaccordeerde pakbonnen"}</p>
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
