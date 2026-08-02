import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

// POST /api/bookings
// body: { slot_id, name, email, phone?, company?, reason? }
export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { slot_id, name, email, phone, company, reason } = body ?? {};

  if (!slot_id || typeof slot_id !== "string") {
    return NextResponse.json({ error: "slot_id is required" }, { status: 400 });
  }
  if (!name || typeof name !== "string" || !name.trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }
  if (!email || typeof email !== "string" || !EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "a valid email is required" }, { status: 400 });
  }

  const supabase = createClient();

  // Confirm the campaign this slot belongs to is still open for bookings.
  const { data: slot, error: slotErr } = await supabase
    .from("slots")
    .select("id, campaign_id, campaigns(open)")
    .eq("id", slot_id)
    .maybeSingle<any>();

  if (slotErr || !slot) {
    return NextResponse.json({ error: "Slot not found" }, { status: 404 });
  }
  if (!slot.campaigns?.open) {
    return NextResponse.json({ error: "Bookings are closed for this meeting" }, { status: 403 });
  }

  const { data, error } = await supabase
    .from("bookings")
    .insert({
      slot_id,
      name: name.trim(),
      email: email.trim(),
      phone: phone?.trim() || null,
      company: company?.trim() || null,
      reason: reason?.trim() || null,
    })
    .select()
    .single();

  if (error) {
    // The capacity trigger raises a Postgres exception once a slot is full.
    const full = /fully booked/i.test(error.message);
    return NextResponse.json(
      { error: full ? "Sorry — that slot was just taken. Please choose another." : error.message },
      { status: full ? 409 : 500 }
    );
  }

  return NextResponse.json({ booking: data }, { status: 201 });
}
