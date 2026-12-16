import sharp from "sharp";
import { createAdminClient } from "@/lib/supabase/admin";

export async function makePreview(input: ArrayBuffer) {
  return sharp(Buffer.from(input), { limitInputPixels: 50000000 })
    .rotate().resize({ width: 960, height: 1440, fit: "inside", withoutEnlargement: true, fastShrinkOnLoad: true })
    .webp({ quality: 76, effort: 2 }).toBuffer();
}

export async function storePreview(pageId: string, preview: Buffer) {
  const admin = createAdminClient();
  if (preview.length > 1125000) return;
  const { error } = await admin.from("note_previews").upsert({
    page_id: pageId, webp_base64: preview.toString("base64"),
  });
  if (error) console.warn("Voorvertoning niet opgeslagen", error.code);
  // A deletion can race thumbnail generation.
  const { data: page } = await admin.from("delivery_note_pages")
    .select("id,delivery_notes!inner(deleted_at)").eq("id",pageId).is("delivery_notes.deleted_at",null).maybeSingle();
  if (!page) await admin.from("note_previews").delete().eq("page_id",pageId);
}

export async function preparePreview(page: {id:string; storage_path:string; mime_type:string}) {
  if (!["image/jpeg","image/png","image/webp"].includes(page.mime_type)) return;
  const admin = createAdminClient();
  const { data } = await admin.storage.from("delivery-notes").download(page.storage_path);
  if (data) await storePreview(page.id, await makePreview(await data.arrayBuffer()));
}
