import { createClient } from "@/lib/supabase/server";
import { DateFilters } from "./date-filters";
import { Charts } from "./charts";

function date(value: unknown) {
  if (!value) return null;
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d\d-\d\d$/.test(value)) return "";
  const d = new Date(value);
  return Number.isFinite(+d) && d.toISOString().startsWith(value) ? value : "";
}

export default async function Statistics({searchParams}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams;
  const from = date(params.from);
  const to = date(params.to);
  const approved = params.approved === "on";
  const invalid = from === "" || to === "" || (from && to && from > to);
  const client = await createClient();
  const result = invalid ? null : await client.rpc("delivery_statistics", {
    date_from: from, date_to: to, approved_only: approved
  });
  return <div className="space-y-6">
    <h1 className="text-3xl font-semibold">Statistieken</h1>
    <DateFilters key={JSON.stringify(params)} from={from || ""} to={to || ""} approved={approved}/>
    {!result ? <p role="alert">Controleer de datums. De einddatum mag niet vóór de begindatum liggen.</p>
      : result.error || !result.data ? <p role="alert">Statistieken laden is mislukt. Probeer het opnieuw.</p>
      : <Charts rows={result.data}/>}
  </div>;
}
