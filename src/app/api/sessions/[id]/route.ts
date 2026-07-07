import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = supabaseAdmin();

  const { data: session, error: sessionError } = await db
    .from("sessions")
    .select("*")
    .eq("id", id)
    .single();

  if (sessionError) return NextResponse.json({ error: sessionError.message }, { status: 404 });

  const { data: sessionRoommates, error: roommatesError } = await db
    .from("session_roommates")
    .select("roommates(*)")
    .eq("session_id", id);

  if (roommatesError) return NextResponse.json({ error: roommatesError.message }, { status: 500 });

  const { data: items, error: itemsError } = await db
    .from("items")
    .select("*, item_shares(*)")
    .eq("session_id", id)
    .order("created_at");

  if (itemsError) return NextResponse.json({ error: itemsError.message }, { status: 500 });

  return NextResponse.json({
    ...session,
    roommates: sessionRoommates.map((r) => r.roommates),
    items,
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = supabaseAdmin();

  // Look up the receipt file (if any) so we can clean it up from storage too.
  // Deleting the session row cascades to session_roommates, items, and
  // item_shares via the FKs in schema.sql.
  const { data: session, error: fetchError } = await db
    .from("sessions")
    .select("receipt_url")
    .eq("id", id)
    .single();

  if (fetchError) return NextResponse.json({ error: fetchError.message }, { status: 404 });

  const { error: deleteError } = await db.from("sessions").delete().eq("id", id);

  if (deleteError) return NextResponse.json({ error: deleteError.message }, { status: 500 });

  if (session.receipt_url) {
    const marker = "/receipts/";
    const idx = session.receipt_url.indexOf(marker);
    if (idx !== -1) {
      const path = session.receipt_url.slice(idx + marker.length);
      await db.storage.from("receipts").remove([path]);
    }
  }

  return NextResponse.json({ ok: true });
}
