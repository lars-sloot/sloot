import { DuplicateList, type Duplicate } from "@/components/sloot/duplicates";
import { getViewerClaims, getViewerProfile } from "@/lib/supabase/viewer";
import { redirect } from "next/navigation";
import Link from "@/components/navigation-link";
import { createClient } from "@/lib/supabase/server";
import { AlertCircle, CheckCircle2, ChevronRight, Clock3, FileText } from "lucide-react";
import { UploadNote } from "@/components/sloot/upload-note";
import { ProcessingRefresh } from "@/components/sloot/processing-refresh";

const statusLabels: Record<string, string> = {
  processing: "Wordt verwerkt",
  pending: "Te controleren",
  approved: "Geaccordeerd",
  rejected: "Afgewezen",
  error: "Fout",
};

const statusStyles: Record<string, string> = {
  processing: "bg-blue-50 text-blue-700",
  pending: "bg-amber-50 text-amber-800",
  approved: "bg-emerald-50 text-emerald-700",
  rejected: "bg-red-50 text-red-700",
  error: "bg-red-50 text-red-700",
};

function currentGreeting(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Amsterdam",
    hour: "2-digit",
    hourCycle: "h23",
  }).format(now));
  if (hour < 6) return "Goedenacht";
  if (hour < 12) return "Goedemorgen";
  if (hour < 18) return "Goedemiddag";
  return "Goedenavond";
}

export default async function Dashboard() {
  const supabase = await createClient();
  const claims = await getViewerClaims();
  if (!claims) redirect("/auth/login");
  const userId = claims.sub;
  const [{ data: notes = [] }, { data: profile }, { data: allBranches = [] }, { data: assignments = [] }, duplicateResult] = await Promise.all([
    supabase.from("delivery_notes").select("id,status,supplier,delivery_number,delivery_date").order("created_at", { ascending: false }).limit(6),
    getViewerProfile().then((data) => ({ data })),
    supabase.from("branches").select("id,name").eq("active", true).order("name"),
    supabase.from("user_branches").select("branch_id").eq("user_id", userId),
    supabase.rpc("note_duplicates"),
  ]);
  let branches = allBranches || [];
  if (profile?.role !== "admin") {
    const allowed = new Set(assignments?.map((row) => row.branch_id));
    branches = branches.filter((branch) => allowed.has(branch.id));
  }
  const safeNotes = notes ?? [];
  const total = safeNotes.length;
  const pending = safeNotes.filter((n) => n.status === "pending").length;
  const approved = safeNotes.filter((n) => n.status === "approved").length;
  const duplicates = duplicateResult.data as Duplicate[] | null;
  const flagged = new Set(duplicates?.map(d=>d.id));
  const stats = [
    { label: "Totaal zichtbaar", value: total, icon: FileText },
    { label: "Te accorderen", value: pending, icon: Clock3 },
    { label: "Geaccordeerd", value: approved, icon: CheckCircle2 },
    { label: "Aandacht nodig", value: flagged.size, icon: AlertCircle },
  ];
  return <div>
    <ProcessingRefresh ids={[...new Set(safeNotes.filter(n => n.status === "processing").map(n => n.id))].join(",")}/>
    <DuplicateList rows={duplicates}/>
    <div><p className="sloot-kicker">Dashboard</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">{currentGreeting()}</h1><p className="mt-2 text-[#667168]">Dit is de actuele stand van de binnengekomen pakbonnen.</p></div>
    <Link href="/protected/artikelen" className="mt-4 inline-flex items-center gap-2 font-medium text-[#21694e]">Artikelhistorie doorzoeken <ChevronRight size={17}/></Link>
    <div className="sloot-stats mt-8 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{stats.map(({ label, value, icon: Icon }) => <div key={label} className="min-w-0 rounded-2xl border border-[#dde4de] bg-white p-4 sm:p-5"><Icon size={22} className="text-[#2f7655] sm:size-6"/><p className="mt-4 text-2xl font-semibold sm:mt-5 sm:text-3xl">{value}</p><p className="mt-1 text-xs leading-5 text-[#718078] sm:text-sm">{label}</p></div>)}</div>
    <div className="mt-8 grid gap-6 xl:grid-cols-[340px_1fr]"><UploadNote branches={branches}/>
    <div className="sloot-recent min-w-0 rounded-2xl border border-[#dde4de] bg-white"><div className="flex items-center justify-between border-b border-[#e6ebe7] p-5"><div><h2 className="text-lg font-semibold">Laatste pakbonnen</h2><p className="mt-1 text-xs text-[#718078]">De status wordt tijdens verwerking automatisch bijgewerkt.</p></div><Link href="/protected/pakbonnen" className="text-sm font-medium text-[#286044]">Alles bekijken</Link></div>{safeNotes.length ? <div className="divide-y divide-[#edf0ed]">{safeNotes.map((note) => <Link noteId={note.id} noteTitle={note.delivery_number || note.supplier || "Pakbon"} prefetch={false} href={`/protected/pakbonnen?note=${note.id}`} key={note.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 p-4 sm:gap-4 sm:p-5 transition-colors hover:bg-[#f8faf8]"><div className="min-w-0"><p className="truncate font-medium">{note.status === "error" ? "Inlezen mislukt" : note.supplier || "Leverancier wordt herkend"}</p><p className="mt-1 truncate text-sm text-[#718078]">{note.status === "error" ? "Open de pakbon om opnieuw te verwerken" : <>{note.delivery_number || "Nog geen nummer"} · {note.delivery_date || "Datum onbekend"}</>}</p></div><span className={`sloot-status rounded-full px-3 py-1 text-xs font-medium ${statusStyles[note.status] || "bg-slate-100 text-slate-700"}`}>{flagged.has(note.id) ? "Mogelijk dubbel" : statusLabels[note.status] || note.status}</span><ChevronRight size={18} className="text-[#8a948d]"/></Link>)}</div> : <div className="p-10 text-center text-[#718078]">Nog geen pakbonnen. Upload straks de eerste foto via de mobiele weergave.</div>}</div>
    </div>
  </div>;
}
