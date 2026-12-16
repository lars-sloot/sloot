import { processDeliveryNote } from "@/lib/ai/process-delivery-note";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { send } from "@vercel/queue";

export const maxDuration = 180;

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return NextResponse.json({ error: "Niet ingelogd." }, { status: 401 });

  const { delivery_note_id: noteId, split } = await request.json();
  if (split === true) {
    const { data: profile } = await supabase.from("profiles").select("role,active,organization_id").eq("id", userId).single();
    if (!profile?.active || profile.role !== "admin") return NextResponse.json({error:"Geen toegang."},{status:403});
    const {data: original} = await supabase.from("delivery_notes").select("id,delivery_note_pages(id)")
      .eq("id",noteId).eq("organization_id",profile.organization_id).eq("status","pending").is("deleted_at",null).single();
    if (!original || original.delivery_note_pages.length < 2) return NextResponse.json({error:"Geen meerdere pagina’s."},{status:409});
    try {
      const count = await processDeliveryNote(original.id,userId,true);
      return NextResponse.json({message: count ? `Gesplitst in ${count} pakbonnen. Bekijk ze in het overzicht.` : "Geen verschillende nummers herkend. De pakbon is ongewijzigd."});
    } catch {
      return NextResponse.json({error:"Niet veilig te splitsen. Controleer de nummers en eventuele handmatige wijzigingen."},{status:409});
    }
  }
  const { data: note } = await supabase.from("delivery_notes")
    .select("id,organization_id,updated_at,delivery_note_items(id)")
    .eq("id", noteId).eq("status", "error").is("deleted_at", null).maybeSingle();
  if (!note) return NextResponse.json({ error: "Deze pakbon kan niet opnieuw worden verwerkt." }, { status: 409 });
  if (note.delivery_note_items?.length) {
    return NextResponse.json({ error: "Er zijn al artikelregels. Neem contact op met de beheerder om deze te behouden." }, { status: 409 });
  }

  const { data: claimed } = await supabase.from("delivery_notes")
    .update({ status: "processing", updated_at: new Date().toISOString() })
    .eq("id", note.id).eq("status", "error").eq("updated_at", note.updated_at)
    .is("deleted_at", null).is("supplier", null).is("delivery_number", null)
    .is("delivery_date", null).is("article_summary", null).select("id").maybeSingle();
  if (!claimed) return NextResponse.json({ error: "Pakbon gewijzigd of al ingevuld. Vernieuw de pagina." }, { status: 409 });

  try {
    await send("delivery-note-ai", { noteId: note.id, actorId: userId }, {
      region: "fra1", idempotencyKey: `retry-${note.id}-${note.updated_at}`,
    });
  } catch {
    await supabase.from("delivery_notes").update({ status: "error", updated_at: new Date().toISOString() })
      .eq("id", note.id).eq("status", "processing");
    return NextResponse.json({ error: "Wachtrij niet bereikbaar. Probeer het later opnieuw." }, { status: 503 });
  }
  await supabase.from("audit_logs").insert({ organization_id: note.organization_id, actor_id: userId,
    action: "delivery_note.ai_retry", entity_type: "delivery_note", entity_id: note.id });
  return NextResponse.json({ queued: true }, { status: 202 });
}
