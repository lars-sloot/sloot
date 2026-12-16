import type { SupabaseClient } from "@supabase/supabase-js";

type NoteRow = {
  id: string; created_at: string; uploaded_by: string; status: string;
  supplier: string | null; delivery_number: string | null; delivery_date: string | null;
  branch_name: string | null; item_count: number;
};
type Filters = { query: string; selectedBranch: string; selectedStatus: string; dateFrom: string; dateTo: string; requestedPage: number };

export async function getNotesPageData(supabase: SupabaseClient, noteId: string, filters: Filters) {
  const validNoteId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(noteId);
  const [list, detail] = await Promise.all([
    supabase.rpc("delivery_note_list", {
      search_term: filters.query, branch_filter: filters.selectedBranch, status_filter: filters.selectedStatus,
      date_from: filters.dateFrom || null, date_to: filters.dateTo || null, requested_page: filters.requestedPage,
    }),
    validNoteId
      ? supabase.from("delivery_notes")
        .select("id,branch_id,uploaded_by,supplier,delivery_number,delivery_date,status,article_summary,rejection_reason,photo_path,deleted_at,ai_confidence,approved_by,approved_at,created_at,delivery_note_items(id,line_number,article_code,ean,description,quantity,unit),delivery_note_pages(id,page_number,storage_path,mime_type)")
        .eq("id", noteId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (list.error || !list.data) throw new Error("De pakbonnen konden niet worden geladen. Probeer het opnieuw.");
  if (detail.error) throw new Error("Deze pakbon kon niet worden geladen. Probeer het opnieuw.");
  const result = list.data as { notes: NoteRow[]; total: number; page: number };
  return { ...result, selectedNote: detail.data };
}
