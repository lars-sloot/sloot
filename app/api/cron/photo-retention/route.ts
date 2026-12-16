import { preparePreview } from "@/lib/notes/preview";
export const maxDuration = 240;
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const admin = createAdminClient();
  const { data: expired, error } = await admin.from("delivery_notes").select("id,organization_id,photo_path,delivery_note_pages(storage_path)").lt("photo_delete_after", new Date().toISOString()).is("deleted_at", null).limit(100);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  let removed = 0;
  for (const note of expired || []) {
    const photoPaths = note.delivery_note_pages?.length ? note.delivery_note_pages.map((page) => page.storage_path) : [note.photo_path];
    const { error: storageError } = await admin.storage.from("delivery-notes").remove(photoPaths);
    if (storageError) continue;
    const now = new Date().toISOString();
    await admin.from("delivery_notes").update({ deleted_at: now, updated_at: now }).eq("id", note.id);
    await admin.from("audit_logs").insert({ organization_id: note.organization_id, actor_id: null, action: "delivery_note.photo_retention_deleted", entity_type: "delivery_note", entity_id: note.id, before_data: { photo_paths: photoPaths }, after_data: { deleted_at: now } });
    removed += 1;
  }
  // Backfill older photos in small batches after retention cleanup.
  const {data: missing} = await admin.from("delivery_note_pages")
    .select("id,storage_path,mime_type,note_previews(),delivery_notes!inner(status)")
    .is("note_previews",null).is("delivery_notes.deleted_at",null)
    .neq("delivery_notes.status","processing")
    .in("mime_type",["image/jpeg","image/webp","image/png"])
    .order("created_at",{ascending:false}).limit(180);
  const deadline = Date.now() + 150000;
  for (let i=0; missing && i<missing.length && Date.now()<deadline; i+=3) {
    await Promise.allSettled(missing.slice(i,i+3).map(preparePreview));
  }
  return Response.json({ ok: true, checked: expired?.length || 0, removed });
}
