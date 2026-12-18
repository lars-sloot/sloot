"use client";

import { useMemo, useRef, useState } from "react";
import { Camera, FileText, LoaderCircle, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { optimizeUploadImage } from "@/lib/notes/optimize-upload-image";

type Branch = { id: string; name: string };

const maxPages = 10;
const maxFileBytes = 15 * 1024 * 1024;
const maxTotalBytes = 50 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

type UploadResponse = {
  id?: string;
  token?: string;
  storage_path?: string;
  mime_type?: string;
  already_uploaded?: boolean;
  queued?: boolean;
  error?: string;
};

function fileType(file: File) {
  const normalized = file.type.toLowerCase() === "image/jpg" ? "image/jpeg" : file.type.toLowerCase();
  if (allowedTypes.has(normalized)) return normalized;
  const extension = file.name.split(".").pop()?.toLowerCase();
  return ({ jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" } as Record<string, string>)[extension || ""] || "";
}

function canPrepareFile(file: File) {
  return Boolean(fileType(file)) || /^image\/(heic|heif)$/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

async function readUploadResponse(response: Response) {
  try {
    return await response.json() as UploadResponse;
  } catch {
    return { error: `De server gaf een onverwacht antwoord (${response.status}).` };
  }
}

function formatSize(bytes: number) {
  return new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 1 }).format(bytes / 1024 / 1024) + " MB";
}

export function UploadNote({ branches }: { branches: Branch[] }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const preparedImages = useRef(new WeakSet<File>());
  const [files, setFiles] = useState<File[]>([]);
  const [branchId, setBranchId] = useState(branches[0]?.id || "");
  const [state, setState] = useState<"idle" | "preparing" | "uploading" | "queued">("idle");
  const [preparationMessage, setPreparationMessage] = useState("");
  const [error, setError] = useState("");
  const [uploadingPage, setUploadingPage] = useState(0);
  const [uploadedPages, setUploadedPages] = useState(0);
  const [draftNoteId, setDraftNoteId] = useState("");
  const selectionLocked = state !== "idle" || uploadedPages > 0;

  function addFiles(selected: File[]) {
    setError("");
    setPreparationMessage("");
    const next = [...files, ...selected];
    if (next.length > maxPages) {
      setError(`Selecteer maximaal ${maxPages} pagina's per upload.`);
      return;
    }
    if (selected.some((file) => file.size < 1 || file.size > maxFileBytes)) {
      setError("Iedere pagina mag maximaal 15 MB zijn.");
      return;
    }
    if (selected.some((file) => !canPrepareFile(file))) {
      setError("Gebruik JPG, PNG, WEBP, HEIC of PDF.");
      return;
    }
    if (next.reduce((total, file) => total + file.size, 0) > maxTotalBytes) {
      setError("Alle pagina's samen mogen maximaal 50 MB zijn.");
      return;
    }
    setFiles(next);
  }

  function removeFile(index: number) {
    if (selectionLocked) return;
    setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!files.length || !branchId || state !== "idle") return;
    setError("");
    setPreparationMessage("");
    setState("preparing");
    const preparedFiles: File[] = [];
    try {
      for (const file of files) {
        if (uploadedPages || fileType(file) !== "application/pdf") {
          preparedFiles.push(file);
          continue;
        }
        const { PDFDocument } = await import("pdf-lib");
        const pdf = await PDFDocument.load(await file.arrayBuffer());
        if (!pdf.getPageCount()) throw new Error();
        if (pdf.getPageCount() + preparedFiles.length > maxPages) throw new RangeError();
        if (pdf.getPageCount() === 1) preparedFiles.push(file);
        else for (const index of pdf.getPageIndices()) {
          const single = await PDFDocument.create();
          const [page] = await single.copyPages(pdf, [index]);
          single.addPage(page);
          preparedFiles.push(new File([new Uint8Array(await single.save())], file.name + "-" + (index + 1) + ".pdf", { type: "application/pdf" }));
        }
      }
      if (preparedFiles.length > maxPages) throw new RangeError();
    } catch (error) {
      setState("idle");
      setError(error instanceof RangeError ? "Upload maximaal 10 pagina’s tegelijk." : "Kies een leesbare pdf zonder wachtwoord.");
      return;
    }
    let keptOriginal = false;
    for (let index = uploadedPages; index < preparedFiles.length; index += 1) {
      setUploadingPage(index + 1);
      if (preparedImages.current.has(preparedFiles[index])) continue;
      const prepared = await optimizeUploadImage(preparedFiles[index]);
      preparedFiles[index] = prepared.file;
      preparedImages.current.add(prepared.file);
      keptOriginal ||= Boolean(prepared.warning);
    }
    const unsupportedIndex = preparedFiles.findIndex((file) => !fileType(file));
    if (unsupportedIndex >= 0) {
      setFiles(preparedFiles);
      setState("idle");
      setError(`Pagina ${unsupportedIndex + 1} is een HEIC-bestand dat deze browser niet naar JPG of WEBP kon omzetten. Kies deze foto als JPG of maak hem opnieuw via de cameraknop.`);
      return;
    }
    const originalBytes = files.reduce((total, file) => total + file.size, 0);
    const preparedBytes = preparedFiles.reduce((total, file) => total + file.size, 0);
    if (preparedBytes > maxTotalBytes || preparedFiles.some(f => f.size > maxFileBytes)) {
      setState("idle"); setError("Na splitsen is de upload te groot (15 MB per pagina, 50 MB totaal)."); return;
    }
    const savings = originalBytes > preparedBytes
      ? `Upload verkleind van ${formatSize(originalBytes)} naar ${formatSize(preparedBytes)}.` : "";
    setPreparationMessage([savings, keptOriginal ? "Een foto kon niet worden verkleind en wordt in oorspronkelijke kwaliteit opgeslagen." : ""].filter(Boolean).join(" "));
    setFiles(preparedFiles);
    setState("uploading");
    let noteId = draftNoteId;

    for (let index = uploadedPages; index < preparedFiles.length; index += 1) {
      setUploadingPage(index + 1);
      const file = preparedFiles[index];
      const mimeType = fileType(file);
      const requestData = {
        branch_id: branchId,
        note_id: noteId || undefined,
        page_number: index + 1,
        page_count: preparedFiles.length,
        file_name: file.name,
        mime_type: mimeType,
        size_bytes: file.size,
      };

      let preparedResponse: Response;
      let prepared: UploadResponse;
      try {
        preparedResponse = await fetch("/api/delivery-notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "prepare", ...requestData }),
        });
        prepared = await readUploadResponse(preparedResponse);
      } catch {
        setState("idle");
        setError(`Pagina ${index + 1} kon niet worden voorbereid. Controleer de internetverbinding en hervat de upload.`);
        return;
      }
      if (prepared.id) {
        noteId = prepared.id;
        setDraftNoteId(prepared.id);
      }
      if (!preparedResponse.ok || !prepared.id || !prepared.storage_path) {
        setState("idle");
        setError(`Pagina ${index + 1} kon niet worden voorbereid. ${prepared.error || "Probeer het opnieuw."}`.trim());
        return;
      }

      if (!prepared.already_uploaded) {
        if (!prepared.token) {
          setState("idle");
          setError(`Pagina ${index + 1} kon niet worden geüpload: de beveiligde uploadsleutel ontbreekt.`);
          return;
        }
        const { error: storageError } = await supabase.storage.from("delivery-notes").uploadToSignedUrl(
          prepared.storage_path,
          prepared.token,
          file,
          { contentType: prepared.mime_type || mimeType, upsert: true },
        );
        if (storageError) {
          setState("idle");
          setError(`Pagina ${index + 1} kon niet naar de opslag worden geüpload. Probeer de upload opnieuw. ${storageError.message}`);
          return;
        }
      }

      let completedResponse: Response;
      let completed: UploadResponse;
      try {
        completedResponse = await fetch("/api/delivery-notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "complete", ...requestData, note_id: noteId, storage_path: prepared.storage_path }),
        });
        completed = await readUploadResponse(completedResponse);
      } catch {
        setState("idle");
        setError(`Pagina ${index + 1} is verstuurd, maar kon niet worden bevestigd. Kies 'Upload hervatten' om verder te gaan.`);
        return;
      }
      if (!completedResponse.ok) {
        if (completed.id && index === preparedFiles.length - 1) {
          setFiles([]);
          setDraftNoteId("");
          setUploadedPages(0);
          setUploadingPage(0);
          setState("idle");
          setError(completed.error || "De pakbon is opgeslagen, maar de AI-verwerking kon niet worden gestart.");
          router.refresh();
          return;
        }
        setState("idle");
        setError(`Pagina ${index + 1} kon niet worden bevestigd. Probeer de upload opnieuw. ${completed.error || ""}`.trim());
        return;
      }
      setUploadedPages(index + 1);
    }

    setState("queued");
    setFiles([]);
    setDraftNoteId("");
    setUploadedPages(0);
    setUploadingPage(0);
    if (cameraInputRef.current) cameraInputRef.current.value = "";
    if (fileInputRef.current) fileInputRef.current.value = "";
    router.refresh();
    window.setTimeout(() => setState("idle"), 3500);
  }

  return <form onSubmit={submit} className="sloot-upload rounded-2xl bg-[#173b2b] p-5 text-white">
    <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-white/10"><Camera size={20}/></span><div><h2 className="font-semibold">Nieuwe pakbon</h2><p className="text-sm text-white/65">Maximaal 10 pagina’s. Elk herkend pakbonnummer krijgt een eigen pakbon.</p></div></div>
    <label className="mt-5 grid gap-2 text-sm">Filiaal<select value={branchId} disabled={selectionLocked} onChange={(event) => setBranchId(event.target.value)} className="rounded-xl border border-white/20 bg-white/10 p-3 text-white disabled:opacity-60">{branches.map((branch) => <option key={branch.id} value={branch.id} className="text-black">{branch.name}</option>)}</select></label>
    <div className="mt-4 grid grid-cols-2 gap-3">
      <label className={`grid min-h-24 place-items-center rounded-xl border border-white/25 bg-white/5 p-4 text-center hover:bg-white/10 ${selectionLocked ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}><span><Camera className="mx-auto" size={22}/><span className="mt-2 block text-sm font-medium">Pagina fotograferen</span><span className="mt-1 block text-xs text-white/55">Herhaal voor iedere pagina</span></span><input ref={cameraInputRef} disabled={selectionLocked} className="sr-only" type="file" accept="image/*" capture="environment" onChange={(event) => { addFiles(Array.from(event.target.files || [])); event.target.value = ""; }}/></label>
      <label className={`grid min-h-24 place-items-center rounded-xl border border-white/25 bg-white/5 p-4 text-center hover:bg-white/10 ${selectionLocked ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}><span><Upload className="mx-auto" size={22}/><span className="mt-2 block text-sm font-medium">Bestanden kiezen</span><span className="mt-1 block text-xs text-white/55">Meerdere tegelijk mogelijk</span></span><input ref={fileInputRef} disabled={selectionLocked} className="sr-only" type="file" accept="image/*,application/pdf" multiple onChange={(event) => { addFiles(Array.from(event.target.files || [])); event.target.value = ""; }}/></label>
    </div>

    {files.length ? <div className="mt-4 overflow-hidden rounded-xl bg-white/10">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2 text-xs text-white/70"><span>{files.length} {files.length === 1 ? "pagina" : "pagina's"} geselecteerd</span><span>{formatSize(files.reduce((total, file) => total + file.size, 0))}</span></div>
      <ol className="max-h-48 divide-y divide-white/10 overflow-y-auto">{files.map((file, index) => <li key={`${file.name}-${file.size}-${file.lastModified}-${index}`} className="flex items-center gap-3 px-3 py-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/10 text-xs font-semibold">{index + 1}</span>
        <FileText size={16} className="shrink-0 text-white/70"/>
        <span className="min-w-0 flex-1"><span className="block truncate text-sm">{file.name}</span><span className="block text-xs text-white/55">{formatSize(file.size)}</span></span>
        <button type="button" disabled={selectionLocked} onClick={() => removeFile(index)} aria-label={`Pagina ${index + 1} verwijderen`} className="grid size-8 shrink-0 place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-40"><Trash2 size={15}/></button>
      </li>)}</ol>
    </div> : null}

    {preparationMessage && <p role="status" className="mt-3 text-sm text-white/80">{preparationMessage}</p>}
    {error && <p role="alert" className="mt-3 rounded-lg bg-red-500/20 p-3 text-sm">{error}</p>}
    {state === "queued" && <p className="mt-3 rounded-lg bg-white/10 p-3 text-sm">Alle pagina&apos;s zijn opgeslagen. De AI sorteert de pagina’s op pakbonnummer.</p>}
    <button disabled={!files.length || !branchId || state !== "idle"} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 font-medium text-[#173b2b] disabled:opacity-50">{state === "idle" ? (uploadedPages ? "Upload hervatten" : `${files.length > 1 ? "Pagina's" : "Pakbon"} uploaden`) : state === "queued" ? "In wachtrij geplaatst" : <><LoaderCircle className="animate-spin" size={18}/>Pagina {uploadingPage} van {files.length} {state === "preparing" ? "voorbereiden" : "uploaden"}…</>}</button>
  </form>;
}
