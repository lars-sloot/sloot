import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { makePreview, storePreview } from "@/lib/notes/preview";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const missing = () => new Response(null, {status:404,headers});

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const note = params.get("note");
  const number = Number(params.get("page") || "1");
  if (!note || !/^[a-f0-9-]{36}$/i.test(note) || !Number.isInteger(number) || number < 1 || number > 10) return missing();
  const original = params.has("original");
  const client = await createClient();
  // Both the page and its preview are selected with the viewer's RLS permissions.
  const {data: page, error} = await client.from("delivery_note_pages")
    .select("id,mime_type,storage_path,note_previews(webp_base64)")
    .eq("delivery_note_id",note).eq("page_number",number).maybeSingle();
  if (error || !page) return missing();
  const storage = client.storage.from("delivery-notes");
  const redirect = async () => {
    const { data } = await storage.createSignedUrl(page.storage_path, 600);
    return data ? new Response(null,{status:302, headers:{...headers, Location:data.signedUrl}}) : missing();
  };
  if (!original && page.mime_type === "application/pdf" && request.headers.get("sec-fetch-dest") === "image") return missing();
  if (original || !["image/jpeg","image/png","image/webp"].includes(page.mime_type)) return redirect();
  const cached = Array.isArray(page.note_previews) ? page.note_previews[0] : page.note_previews;
  const image = (bytes: Buffer) => new Response(new Uint8Array(bytes), {
    headers: {...headers,"Content-Type":"image/webp","Cache-Control":"private, no-cache","ETag":'"'+page.id+'-v1"'},
  });
  if (cached?.webp_base64) {
    if (request.headers.get("if-none-match") === '"'+page.id+'-v1"') return new Response(null,{status:304,headers:{...headers,"Cache-Control":"private, no-cache","ETag":'"'+page.id+'-v1"'}});
    return image(Buffer.from(cached.webp_base64,"base64"));
  }
  try {
    const {data} = await storage.download(page.storage_path);
    if (!data) return redirect();
    const bytes = await makePreview(await data.arrayBuffer());
    after(() => storePreview(page.id,bytes));
    return image(bytes);
  } catch {
    return redirect();
  }
}
