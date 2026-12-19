"use client";

import { DuplicateWarning, type Duplicate } from "./duplicates";
import Link from "@/components/navigation-link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { Check, PackageSearch, Save, Trash2, X } from "lucide-react";
import { approveNote, deleteNote, deleteNotePhoto, rejectNote, updateNoteData, type DeleteNoteState, type UpdateNoteState } from "@/app/actions/notes";
import { NotePhoto } from "@/components/sloot/note-photo";
import { NoteItemsEditor } from "@/components/sloot/note-items-editor";

type Branch = { id: string; name: string };
type NoteItem = { id: string; line_number: number; article_code: string | null; ean: string | null; description: string | null; quantity: number | null; unit: string | null };
type NotePage = { id: string; pageNumber: number; storagePath: string; mimeType: string; url: string | null };
type Note = { id: string; branch_id: string; supplier: string | null; delivery_number: string | null; delivery_date: string | null; status: string; article_summary: string | null; rejection_reason: string | null; photo_path: string; deleted_at: string | null; ai_confidence: number | null; approved_by: string | null; approved_at: string | null; created_at: string; delivery_note_items: NoteItem[] };

const initialState: UpdateNoteState = { status: "idle", message: "" };
const initialDeleteState: DeleteNoteState = { status: "idle", message: "" };

function RetryNote({ id, split = false }: { id: string; split?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function retry() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/ai/extract", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delivery_note_id: id, split }),
      });
      const result = await response.json();
      setMessage(result.queued ? "Opnieuw in de wachtrij geplaatst." : result.message || result.error || "Opnieuw starten mislukt.");
      router.refresh();
    } catch {
      setMessage("Controleer je verbinding en vernieuw de pagina.");
    } finally {
      setBusy(false);
    }
  }
  return <div className={split ? "mb-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900" : "mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-900"}>
    <p>{split ? "Verschillende pakbonnummers? Controleer de pagina’s en splits ze per nummer." : "Het automatisch inlezen is mislukt. Je hoeft de pakbon niet opnieuw te uploaden."}</p>
    <button type="button" disabled={busy} onClick={retry} className="mt-3 rounded-xl bg-[#173b2b] px-4 py-3 text-white disabled:opacity-60">
      {busy ? "Bezig…" : split ? "Splitsen op pakbonnummer" : "Opnieuw verwerken"}
    </button>
    <p role="status">{message}</p>
  </div>;
}

export function NoteDetailPanel({ duplicate, checkFailed, note, uploaderName, decisionActorName, branches, photoPages, closeHref, isAdmin }: { duplicate?: Duplicate; checkFailed: boolean; note: Note; uploaderName: string; decisionActorName: string | null; branches: Branch[]; photoPages: NotePage[]; closeHref: string; isAdmin: boolean }) {
  const [state, formAction, pending] = useActionState(updateNoteData, initialState);
  const [deleteState, deleteAction, deleting] = useActionState(deleteNote, initialDeleteState);
  const items = [...(note.delivery_note_items || [])].sort((a, b) => a.line_number - b.line_number);

  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflowX = document.documentElement.style.overflowX;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflowX = "hidden";
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflowX = previousHtmlOverflowX;
      window.scrollTo({ left: 0 });
    };
  }, []);

  return <>
    <Link href={closeHref} aria-label="Detail sluiten" className="fixed inset-0 z-40 bg-[#102a20]/25" />
    <aside className="sloot-detail fixed inset-y-0 left-0 right-0 z-50 flex min-w-0 max-w-full flex-col overflow-hidden bg-[#f8faf8] shadow-2xl sm:left-auto sm:w-full sm:max-w-[620px] sm:border-l sm:border-[#dce4dd]">
      <header className="flex items-start justify-between gap-4 border-b border-[#dce4dd] bg-white px-5 py-5 sm:px-7">
        <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#819087]">Pakbon bekijken</p><h2 className="mt-1 truncate text-2xl font-semibold text-[#17231d]">{note.delivery_number || "Nieuwe pakbon"}</h2><p className="mt-1 text-sm text-[#718078]">{note.status === "error" ? "Inlezen mislukt" : note.supplier || "Leverancier wordt herkend"}</p><p className="mt-2 text-xs text-[#819087]">Geüpload door <span className="font-medium text-[#526057]">{uploaderName}</span> op {new Intl.DateTimeFormat("nl-NL", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Amsterdam" }).format(new Date(note.created_at))}</p></div>
        <Link href={closeHref} aria-label="Detail sluiten" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#dce4dd] bg-white text-[#526057] hover:bg-[#f2f5f2]"><X size={19}/></Link>
      </header>

      <div className="min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 sm:px-7 sm:py-6">
        {duplicate && <DuplicateWarning match={duplicate}/>}
        {checkFailed && <p role="alert">Controle op dubbele pakbonnen mislukt. Vernieuw de pagina.</p>}
        {note.ai_confidence !== null && <div className="mb-5 flex items-center justify-between rounded-xl bg-[#edf5ef] px-4 py-3 text-sm text-[#285b43]"><span className="flex items-center gap-2 font-medium"><Check size={17}/>AI-herkenning voltooid</span><span>{Math.round(Number(note.ai_confidence) * 100)}%</span></div>}
        {isAdmin && note.status === "pending" && !note.deleted_at && photoPages.length > 1 && <RetryNote key={note.id} id={note.id} split/>}
        {note.status === "error" && !note.deleted_at && <RetryNote key={note.id} id={note.id}/>}
        {(note.status === "approved" || note.status === "rejected") && note.approved_at && <div className={`mb-5 rounded-xl px-4 py-3 text-sm ${note.status === "approved" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}><p className="font-semibold">{note.status === "approved" ? "Geaccordeerd" : "Afgewezen"}</p><p className="mt-1">Door {decisionActorName || "Onbekende gebruiker"} op {new Intl.DateTimeFormat("nl-NL", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Amsterdam" }).format(new Date(note.approved_at))}</p></div>}
        <div className="mb-6"><p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#718078]">Originele {photoPages.length === 1 ? "pagina" : `${photoPages.length} pagina's`}</p><NotePhoto pages={photoPages} alt={`Pakbon ${note.delivery_number || note.id} van ${note.supplier || "onbekende leverancier"}`} deleted={Boolean(note.deleted_at)}/></div>

        <form action={formAction} className="grid gap-4 rounded-2xl border border-[#dce4dd] bg-white p-5 sm:grid-cols-2">
          <input type="hidden" name="id" value={note.id}/>
          <label className="grid min-w-0 gap-1.5 text-sm text-[#526057]"><span>Leverancier</span><input name="supplier" defaultValue={note.supplier || ""} placeholder="Leverancier" className="min-w-0 w-full rounded-xl border border-[#d6ddd7] px-3.5 py-2.5 text-[#17231d] outline-none focus:border-[#173b2b]"/></label>
          <label className="grid min-w-0 gap-1.5 text-sm text-[#526057]"><span>Pakbonnummer</span><input name="delivery_number" defaultValue={note.delivery_number || ""} placeholder="Pakbonnummer" className="min-w-0 w-full rounded-xl border border-[#d6ddd7] px-3.5 py-2.5 text-[#17231d] outline-none focus:border-[#173b2b]"/></label>
          <label className="grid min-w-0 gap-1.5 text-sm text-[#526057]"><span>Datum pakbon</span><input name="delivery_date" type="date" defaultValue={note.delivery_date || ""} className="min-w-0 w-full rounded-xl border border-[#d6ddd7] px-3.5 py-2.5 text-[#17231d] outline-none focus:border-[#173b2b]"/></label>
          <label className="grid min-w-0 gap-1.5 text-sm text-[#526057]"><span>Filiaal</span><select name="branch_id" defaultValue={note.branch_id} className="min-w-0 w-full rounded-xl border border-[#d6ddd7] bg-white px-3.5 py-2.5 text-[#17231d] outline-none focus:border-[#173b2b]">{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
          <label className="grid min-w-0 gap-1.5 text-sm text-[#526057] sm:col-span-2"><span>Omschrijving</span><textarea name="article_summary" defaultValue={note.article_summary || ""} rows={3} placeholder="Samenvatting artikelen" className="min-w-0 w-full resize-y rounded-xl border border-[#d6ddd7] px-3.5 py-2.5 text-[#17231d] outline-none focus:border-[#173b2b]"/></label>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><button disabled={pending} className="inline-flex items-center gap-2 rounded-xl bg-[#173b2b] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"><Save size={16}/>{pending ? "Opslaan…" : "Wijzigingen opslaan"}</button>{state.message && <p role="status" className={`text-sm ${state.status === "error" ? "text-red-700" : "text-[#28704c]"}`}>{state.message}</p>}</div>
        </form>

        <section className="mt-6 overflow-hidden rounded-2xl border border-[#dce4dd] bg-white">
          <div className="flex items-center justify-between gap-3 border-b bg-[#f7f8f6] px-5 py-4"><h3 className="flex items-center gap-2 font-semibold"><PackageSearch size={18}/>Artikelen</h3><span className="text-xs text-[#718078]">{items.length} {items.length === 1 ? "regel" : "regels"}</span></div>
          <NoteItemsEditor noteId={note.id} items={items}/>
        </section>

        {note.rejection_reason && <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800"><strong>Reden afwijzing:</strong> {note.rejection_reason}</p>}
        {note.status === "pending" && <div className="mt-6 grid gap-3 border-t border-[#dce4dd] pt-6 sm:grid-cols-[auto_1fr]">{!duplicate && !checkFailed && <form action={approveNote}><input type="hidden" name="id" value={note.id}/><button className="w-full rounded-xl bg-[#173b2b] px-5 py-3 text-sm font-medium text-white">Pakbon accorderen</button></form>}<form action={rejectNote} className="flex min-w-0 gap-2"><input type="hidden" name="id" value={note.id}/><input name="reason" required placeholder="Reden van afwijzing" className="min-w-0 flex-1 rounded-xl border border-[#e8caca] px-3 py-2.5 text-sm"/><button className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700">Afwijzen</button></form></div>}
        {isAdmin && <div className="mt-6 rounded-2xl border border-red-100 bg-red-50/60 p-4">
          <p className="text-sm font-semibold text-red-900">Beheerderacties</p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <form action={deleteNotePhoto}><input type="hidden" name="id" value={note.id}/><button className="text-sm text-red-700 underline underline-offset-4">Alleen foto verwijderen</button></form>
            <form action={deleteAction} onSubmit={(event) => { if (!window.confirm("Weet je zeker dat je deze pakbon inclusief foto en artikelregels permanent wilt verwijderen?")) event.preventDefault(); }}>
              <input type="hidden" name="id" value={note.id}/>
              <button disabled={deleting} className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"><Trash2 size={15}/>{deleting ? "Verwijderen…" : "Pakbon verwijderen"}</button>
            </form>
          </div>
          {deleteState.message && <p role="status" className="mt-3 text-sm text-red-700">{deleteState.message}</p>}
        </div>}
      </div>
    </aside>
  </>;
}
