import { createClient } from "@/lib/supabase/server";
import Form from "next/form";
import Link from "@/components/navigation-link";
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
  const field = "mt-1 block w-full min-w-0 rounded-xl border border-[#cedbd2] bg-white px-3 py-2 text-base";
  return <div className="space-y-6">
    <h1 className="text-3xl font-semibold">Statistieken</h1>
    <Form action="/protected/statistieken" key={JSON.stringify(params)} className="flex flex-wrap items-end gap-3 text-sm">
      <label className="min-w-0">Pakbondatum vanaf<input className={field} type="date" name="from" defaultValue={from || ""}/></label>
      <label className="min-w-0">Tot en met<input className={field} type="date" name="to" defaultValue={to || ""}/></label>
      <label className="flex items-center gap-2 py-3"><input type="checkbox" className="size-4 accent-green-800" name="approved" defaultChecked={approved}/>Alleen geaccordeerd</label>
      <button className="rounded-xl bg-[#173b2b] px-5 py-3 font-medium text-white">Toepassen</button>
      <Link href="/protected/statistieken" className="p-3 underline">Wissen</Link>
    </Form>
    {!result ? <p role="alert">Controleer de datums. De einddatum mag niet vóór de begindatum liggen.</p>
      : result.error || !result.data ? <p role="alert">Statistieken laden is mislukt. Probeer het opnieuw.</p>
      : <Charts rows={result.data}/>}
  </div>;
}
