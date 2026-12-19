import { Period } from "../artikelen/period";
import { FilterSelect } from "../artikelen/filter-select";
import { DuplicateList, type Duplicate } from "@/components/sloot/duplicates";
import { getNotesPageData } from "@/lib/notes/page-data";
import { getViewerClaims, getViewerProfile } from "@/lib/supabase/viewer";
import Form from "next/form";
import Link from "@/components/navigation-link";
import { Camera, FileText, MoreHorizontal, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { NoteDetailPanel } from "@/components/sloot/note-detail-panel";
import { ProcessingRefresh } from "@/components/sloot/processing-refresh";

const labels: Record<string, string> = {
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

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] || "" : value || "";
}

function dateParam(value: string | string[] | undefined) {
  const date = firstParam(value);
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)) return "";
  const d = new Date(date);
  return Number.isFinite(+d) && d.toISOString().startsWith(date) ? date : "";
}

const dayFormat = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const uploadFormat = new Intl.DateTimeFormat("nl-NL", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Amsterdam" });

function formatDate(date: string | null) {
  return date ? dayFormat.format(new Date(date + "T00:00:00Z")) : "Datum onbekend";
}

function formatUploadedAt(date: string) {
  return uploadFormat.format(new Date(date));
}

type NotesPageProps = {
  searchParams: Promise<{ period?:string; year?:string; from?:string; to?:string; q?: string | string[]; branch?: string | string[]; status?: string | string[]; date_from?: string | string[]; date_to?: string | string[]; page?: string | string[]; note?: string | string[] }>;
};

export default async function NotesPage({ searchParams }: NotesPageProps) {
  const params = await searchParams;
  const query = firstParam(params.q).trim();
  const selectedBranch = firstParam(params.branch);
  const selectedStatus = firstParam(params.status);
  const mode = firstParam(params.period) || (params.date_from || params.date_to ? "range" : "all");
  const year = firstParam(params.year);
  const start = dateParam(params.from ?? params.date_from);
  const end = dateParam(params.to ?? params.date_to);
  const dateFrom = mode==="year" ? dateParam(year+"-01-01") : mode==="all" ? "" : start;
  const dateTo = mode==="year" ? dateParam(year+"-12-31") : mode==="day" ? start : mode==="range" ? end : "";
  const invalid = (mode==="range" && dateFrom && dateTo && dateFrom>dateTo) ||
    ((mode==="year" || mode==="day") && !dateFrom);
  const currentYear = new Intl.DateTimeFormat("nl-NL",{year:"numeric",timeZone:"Europe/Amsterdam"}).format(new Date());
  const requestedPage = Math.min(1000000, Math.max(1, parseInt(firstParam(params.page), 10) || 1));
  const selectedNoteId = firstParam(params.note);
  const supabase = await createClient();
  const claims = await getViewerClaims();
  const userId = claims?.sub || "";

  const [{ notes: filteredNotes, selectedNote, total, page }, { data: profile }, { data: allBranches = [] }, { data: assignments = [] }, duplicateResult] = await Promise.all([
    getNotesPageData(supabase, selectedNoteId, { query, selectedBranch, selectedStatus, dateFrom, dateTo, requestedPage }),
    getViewerProfile().then((data) => ({ data })),
    supabase.from("branches").select("id,name").eq("active", true).order("name"),
    supabase.from("user_branches").select("branch_id").eq("user_id", userId),
    supabase.rpc("note_duplicates"),
  ]);

  const pageCount = Math.ceil(total / 25);
  const profileIds = [...new Set([...filteredNotes.map((note) => note.uploaded_by), selectedNote?.uploaded_by, selectedNote?.approved_by].filter((id): id is string => Boolean(id)))];
  const profileNames = new Map<string, string>();
  const namesReady = (async () => {
    if (!profileIds.length) return;
    const admin = createAdminClient();
    const { data: profiles = [] } = await admin.from("profiles").select("id,full_name").in("id", profileIds);
    for (const person of profiles ?? []) profileNames.set(person.id, person.full_name || "Onbekende gebruiker");
  })();
  const assignmentIds = new Set((assignments ?? []).map((assignment) => assignment.branch_id));
  const editableBranches = profile?.role === "admin" ? (allBranches ?? []) : (allBranches ?? []).filter((branch) => assignmentIds.has(branch.id));
  const filterParams = new URLSearchParams();
  if (query) filterParams.set("q", query);
  if (selectedBranch) filterParams.set("branch", selectedBranch);
  if (selectedStatus) filterParams.set("status", selectedStatus);
  if (mode!=="all") filterParams.set("period", mode);
  if (mode==="year") filterParams.set("year", year);
  else {
    if (dateFrom) filterParams.set("from", dateFrom);
    if (mode==="range" && dateTo) filterParams.set("to", dateTo);
  }
  if (page > 1) filterParams.set("page", String(page));
  const closeHref = `/protected/pakbonnen${filterParams.size ? `?${filterParams}` : ""}`;
  let photoPages: Array<{ id: string; pageNumber: number; storagePath: string; mimeType: string; url: string | null }> = [];
  if (selectedNote && !selectedNote.deleted_at) {
    const pages = selectedNote.delivery_note_pages?.length
      ? [...selectedNote.delivery_note_pages].sort((a, b) => a.page_number - b.page_number)
      : [{ id: selectedNote.id, page_number: 1, storage_path: selectedNote.photo_path, mime_type: selectedNote.photo_path.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg" }];
    photoPages = pages.map(page => ({
      id: page.id, pageNumber: page.page_number, storagePath: page.storage_path, mimeType: page.mime_type,
      url: `/api/delivery-notes/photo?note=${selectedNote.id}&page=${page.page_number}`,
    }));
  }

  await namesReady;
  function hrefWith(changes: Record<string, string | null>) {
    const next = new URLSearchParams(filterParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    return `/protected/pakbonnen${next.size ? `?${next}` : ""}`;
  }

  const statusFilters = [["", "Alle"], ["pending", "Te controleren"], ["approved", "Geaccordeerd"], ["rejected", "Afgewezen"], ["error", "Fout"]];

  const duplicates = duplicateResult.data as Duplicate[] | null;
  const flagged = new Set(duplicates?.map(d=>d.id));
  return <div>
    <ProcessingRefresh ids={[...new Set(filteredNotes.filter(n => n.status === "processing").map(n => n.id).concat(selectedNote?.status === "processing" ? [selectedNote.id] : []))].join(",")}/>
    <DuplicateList rows={duplicates}/>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#819087]">Pakbonnen</p><h1 className="mt-1 text-3xl font-semibold text-[#17231d]">Alle pakbonnen</h1></div>
      <Link href="/protected#nieuwe-pakbon" className="sloot-primary inline-flex items-center gap-2 rounded-xl bg-[#173b2b] px-5 py-3 text-sm font-semibold text-white shadow-sm"><Camera size={17}/>Nieuwe pakbon</Link>
    </div>

    <div className="mt-7 flex flex-col gap-4">
      <Form key={`${mode}:${query}:${selectedBranch}:${selectedStatus}:${dateFrom}:${dateTo}`} action="/protected/pakbonnen" className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <label className="relative min-w-0 flex-1 sm:basis-full xl:basis-72"><span className="sr-only">Zoeken</span><Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#718078]" size={18}/><input name="q" defaultValue={query} placeholder="Zoek leverancier, nummer, filiaal of artikel" className="h-[50px] w-full rounded-xl border border-[#d6ddd7] bg-white py-3 pl-10 pr-4 text-base outline-none focus:border-[#173b2b] md:text-sm"/></label>
        <div className="min-w-0 text-sm font-semibold sm:w-56">Filiaal
          <FilterSelect name="branch" initial={selectedBranch} options={[
            {value:"",label:"Alle filialen"},
            ...editableBranches.map(b=>({value:b.id,label:b.name}))
          ]}/>
        </div>
        <Period initial={mode} year={year||currentYear} from={dateFrom} to={dateTo} openEnded/>
        {selectedStatus && <input type="hidden" name="status" value={selectedStatus}/>}<button className="rounded-xl border border-[#d6ddd7] bg-white px-5 py-3 text-sm font-medium text-[#33443a] hover:bg-[#f4f6f4]">Zoeken</button>
        {(query || selectedBranch || dateFrom || dateTo) && <Link href={hrefWith({ page: null, q: null, branch: null, period: null, year: null, from: null, to: null, note: null })} className="px-2 py-3 text-sm font-medium text-[#526057] underline underline-offset-4">Filters wissen</Link>}
      </Form>
      <nav aria-label="Filter op status" className="flex flex-wrap gap-2">{statusFilters.map(([value, text]) => <Link aria-current={selectedStatus === value ? "true" : undefined} key={value || "all"} href={hrefWith({ page: null, status: value || null, note: null })} className={`rounded-full border px-4 py-2 text-sm font-medium ${selectedStatus === value ? "border-[#173b2b] bg-[#173b2b] text-white" : "border-[#d6ddd7] bg-white text-[#667168] hover:bg-[#f4f6f4]"}`}>{text}</Link>)}</nav>
    </div>

    {invalid && <p role="alert" className="mt-4 text-red-800">Controleer de datums. De einddatum mag niet vóór de begindatum liggen.</p>}
    <p className="mt-4 text-sm text-[#718078]">{total} {total === 1 ? "pakbon" : "pakbonnen"} gevonden</p>
    <div className="sloot-list mt-4 min-w-0 overflow-hidden rounded-2xl border border-[#dce4dd] bg-white shadow-[0_1px_2px_rgba(16,42,32,0.03)]">
      {filteredNotes.length ? <>
        <div className="divide-y divide-[#e8ece8] md:hidden">{filteredNotes.map((note) => {
          const rowHref = hrefWith({ note: note.id });
          return <Link key={note.id} noteId={note.id} noteTitle={note.delivery_number || note.supplier || "Pakbon"} prefetch={false} scroll={false} href={rowHref} className="block min-w-0 p-4 transition-colors hover:bg-[#fafcfa] active:bg-[#f2f5f2]">
            <div className="flex min-w-0 items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-[#17231d]">{note.delivery_number || "Nog geen nummer"}</p>
                <p className="mt-1 break-words text-sm text-[#33443a]">{note.status === "error" ? "Inlezen mislukt" : note.supplier || "Wordt herkend"}</p>
              </div>
              <span className={`sloot-status shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${statusStyles[note.status] || "bg-slate-100 text-slate-700"}`}>{flagged.has(note.id) ? "Mogelijk dubbel" : labels[note.status] || note.status}</span>
            </div>
            <div className="mt-3 grid min-w-0 grid-cols-2 gap-x-3 gap-y-1 text-xs text-[#667168]">
              <span className="truncate">{note.branch_name || "Onbekend"}</span>
              <span className="text-right">{formatDate(note.delivery_date)}</span>
              <span>{note.item_count} artikelen</span>
              <span className="inline-flex items-center justify-end gap-1 font-medium text-[#173b2b]">Bekijken <MoreHorizontal size={16}/></span>
            </div>
            <p className="mt-2 truncate text-xs text-[#819087]">Geüpload door {profileNames.get(note.uploaded_by) || "Onbekende gebruiker"} · {formatUploadedAt(note.created_at)}</p>
          </Link>;
        })}</div>
        <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-[#dce4dd] bg-[#f7f8f7] text-[11px] uppercase tracking-[0.08em] text-[#718078]"><tr><th className="px-5 py-4 font-semibold">Pakbon</th><th className="px-5 py-4 font-semibold">Leverancier</th><th className="px-5 py-4 font-semibold">Filiaal</th><th className="px-5 py-4 font-semibold">Datum</th><th className="px-5 py-4 font-semibold">Geüpload</th><th className="px-5 py-4 font-semibold">Artikelen</th><th className="px-5 py-4 font-semibold">Status</th><th className="w-16 px-5 py-4"><span className="sr-only">Openen</span></th></tr></thead>
        <tbody className="divide-y divide-[#e8ece8]">{filteredNotes.map((note) => {
          const rowHref = hrefWith({ note: note.id });
          return <tr key={note.id} className="group relative hover:bg-[#fafcfa]">
            <td className="px-5 py-4"><span className="block font-semibold text-[#17231d]">{note.delivery_number || "Nog geen nummer"}</span></td>
            <td className="px-5 py-4 text-[#33443a]"><span className="block">{note.status === "error" ? "Inlezen mislukt" : note.supplier || "Wordt herkend"}</span></td>
            <td className="px-5 py-4 text-[#526057]"><span className="block">{note.branch_name || "Onbekend"}</span></td>
            <td className="whitespace-nowrap px-5 py-4 text-[#526057]"><span className="block">{formatDate(note.delivery_date)}</span></td>
            <td className="whitespace-nowrap px-5 py-4 text-[#526057]"><span className="block"><span className="font-medium text-[#33443a]">{profileNames.get(note.uploaded_by) || "Onbekende gebruiker"}</span><span className="mt-0.5 block text-xs text-[#819087]">{formatUploadedAt(note.created_at)}</span></span></td>
            <td className="px-5 py-4 text-[#526057]"><span className="block">{note.item_count}</span></td>
            <td className="px-5 py-4"><span className={`sloot-status inline-flex rounded-full px-3 py-1.5 text-xs font-medium ${statusStyles[note.status] || "bg-slate-100 text-slate-700"}`}>{flagged.has(note.id) ? "Mogelijk dubbel" : labels[note.status] || note.status}</span></td>
            <td className="px-5 py-4 text-right"><Link noteId={note.id} noteTitle={note.delivery_number || note.supplier || "Pakbon"} prefetch={false} scroll={false} href={rowHref} aria-label={`Pakbon ${note.delivery_number || note.id} openen`} className="after:absolute after:inset-0 inline-grid h-9 w-9 place-items-center rounded-full text-[#718078] hover:bg-[#edf1ed] hover:text-[#173b2b]"><MoreHorizontal size={20}/></Link></td>
          </tr>;
        })}</tbody>
      </table></div></> : <div className="grid place-items-center p-14 text-center text-[#718078]"><FileText/><p className="mt-3">Geen pakbonnen gevonden met deze filters.</p><Link href="/protected/pakbonnen" className="mt-3 text-sm font-medium text-[#173b2b] underline underline-offset-4">Filters wissen</Link></div>}
    </div>
    {pageCount > 1 && <nav aria-label="Pagina’s" className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
      <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
        <Link prefetch={false} aria-disabled={page===1} tabIndex={page===1?-1:0} className="rounded-xl border bg-white px-4 py-3 aria-disabled:pointer-events-none aria-disabled:opacity-50" href={hrefWith({page: String(Math.max(1,page-1))})}>Vorige</Link>
        <span className="tabular-nums">Pagina {page} van {pageCount}</span>
        <Link prefetch={false} aria-disabled={page===pageCount} tabIndex={page===pageCount?-1:0} className="rounded-xl border bg-white px-4 py-3 aria-disabled:pointer-events-none aria-disabled:opacity-50" href={hrefWith({page: String(Math.min(pageCount,page+1))})}>Volgende</Link>
      </div>
      <Form key={filterParams.toString()} action="/protected/pakbonnen" className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
        {Array.from(filterParams).map(([name,value])=>name!=="page" && <input key={name} type="hidden" name={name} value={value}/>)}
        <label htmlFor="jump-page" className="font-medium">Ga naar pagina</label>
        <input id="jump-page" name="page" type="number" inputMode="numeric" min={1} max={pageCount} step={1} required placeholder={String(page)}
          className="h-11 w-24 rounded-xl border border-[#afc6ba] bg-white px-3 text-base"/>
        <button className="h-11 rounded-xl bg-[#173b2b] px-5 font-medium text-white">Ga</button>
      </Form>
    </nav>}
    {selectedNote && <NoteDetailPanel duplicate={duplicates?.find(d=>d.id===selectedNote.id)} checkFailed={!duplicates} key={selectedNote.id} note={selectedNote} uploaderName={profileNames.get(selectedNote.uploaded_by) || "Onbekende gebruiker"} decisionActorName={selectedNote.approved_by ? profileNames.get(selectedNote.approved_by) || "Onbekende gebruiker" : null} branches={editableBranches} photoPages={photoPages} closeHref={closeHref} isAdmin={profile?.role === "admin"}/>}
  </div>;
}
