import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

type ItemInput = {
  name: string;
  price: number;
  quantity: number;
  shares: { roommate_id: string; share: number }[];
};

export async function GET() {
  const db = supabaseAdmin();

  const { data: sessions, error } = await db
    .from("sessions")
    .select("*, items(price, quantity)")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const result = sessions.map((s) => {
    const items = (s.items as { price: number; quantity: number }[]) ?? [];
    const itemsTotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const tax = Number(s.tax ?? 0);
    return {
      id: s.id,
      store_name: s.store_name,
      purchase_date: s.purchase_date,
      created_at: s.created_at,
      receipt_url: s.receipt_url,
      tax,
      total: itemsTotal + tax,
    };
  });

  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const {
    store_name,
    purchase_date,
    receipt_url,
    tax,
    roommate_ids,
    items,
  }: {
    store_name: string | null;
    purchase_date: string | null;
    receipt_url: string | null;
    tax: number | null;
    roommate_ids: string[];
    items: ItemInput[];
  } = body;

  if (!Array.isArray(roommate_ids) || roommate_ids.length === 0) {
    return NextResponse.json({ error: "At least one roommate is required" }, { status: 400 });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "At least one item is required" }, { status: 400 });
  }

  const db = supabaseAdmin();

  const { data: session, error: sessionError } = await db
    .from("sessions")
    .insert({ store_name, purchase_date, receipt_url, tax: tax ?? 0 })
    .select()
    .single();

  if (sessionError) return NextResponse.json({ error: sessionError.message }, { status: 500 });

  const { error: linkError } = await db
    .from("session_roommates")
    .insert(roommate_ids.map((roommate_id) => ({ session_id: session.id, roommate_id })));

  if (linkError) return NextResponse.json({ error: linkError.message }, { status: 500 });

  for (const item of items) {
    const { data: insertedItem, error: itemError } = await db
      .from("items")
      .insert({
        session_id: session.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
      })
      .select()
      .single();

    if (itemError) return NextResponse.json({ error: itemError.message }, { status: 500 });

    const { error: shareError } = await db.from("item_shares").insert(
      item.shares.map((s) => ({
        item_id: insertedItem.id,
        roommate_id: s.roommate_id,
        share: s.share,
      }))
    );

    if (shareError) return NextResponse.json({ error: shareError.message }, { status: 500 });
  }

  return NextResponse.json(session);
}
