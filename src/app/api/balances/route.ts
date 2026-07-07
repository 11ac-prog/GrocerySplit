import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET() {
  const db = supabaseAdmin();

  const { data: roommates, error: roommatesError } = await db
    .from("roommates")
    .select("*")
    .order("name");

  if (roommatesError) return NextResponse.json({ error: roommatesError.message }, { status: 500 });

  const { data: sessions, error: sessionsError } = await db.from("sessions").select("id, tax");

  if (sessionsError) return NextResponse.json({ error: sessionsError.message }, { status: 500 });

  const { data: shares, error: sharesError } = await db
    .from("item_shares")
    .select("roommate_id, share, items(session_id, price, quantity)");

  if (sharesError) return NextResponse.json({ error: sharesError.message }, { status: 500 });

  // Group each roommate's item-share amount by session, so tax (which
  // applies to a whole session) can be split proportionally to how much of
  // that session's pre-tax subtotal each person actually owes.
  const sessionSubtotals = new Map<string, number>();
  const perSessionPersonAmounts = new Map<string, Map<string, number>>();

  for (const s of shares) {
    const item = s.items as unknown as { session_id: string; price: number; quantity: number } | null;
    if (!item) continue;
    const amount = item.price * item.quantity * Number(s.share);

    sessionSubtotals.set(item.session_id, (sessionSubtotals.get(item.session_id) ?? 0) + amount);

    if (!perSessionPersonAmounts.has(item.session_id)) {
      perSessionPersonAmounts.set(item.session_id, new Map());
    }
    const personMap = perSessionPersonAmounts.get(item.session_id)!;
    personMap.set(s.roommate_id, (personMap.get(s.roommate_id) ?? 0) + amount);
  }

  const totals = new Map<string, number>();

  for (const session of sessions) {
    const subtotal = sessionSubtotals.get(session.id) ?? 0;
    const tax = Number(session.tax ?? 0);
    const personMap = perSessionPersonAmounts.get(session.id);
    if (!personMap) continue;

    for (const [roommateId, amount] of personMap) {
      const taxShare = subtotal > 0 ? tax * (amount / subtotal) : 0;
      totals.set(roommateId, (totals.get(roommateId) ?? 0) + amount + taxShare);
    }
  }

  const result = roommates.map((r) => ({
    ...r,
    balance: Math.round((totals.get(r.id) ?? 0) * 100) / 100,
  }));

  return NextResponse.json(result);
}
