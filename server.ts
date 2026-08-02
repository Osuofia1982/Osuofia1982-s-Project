import Link from "next/link";
import { Calendar, Lock, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Home() {
  const supabase = createClient();

  const { data: campaign } = await supabase
    .from("campaigns")
    .select("*")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  let slotCount = 0;
  let bookedCount = 0;

  if (campaign) {
    const { data: slots } = await supabase
      .from("public_slots")
      .select("capacity, booked_count")
      .eq("campaign_id", campaign.id);
    slotCount = slots?.length ?? 0;
    bookedCount = slots?.reduce((n, s) => n + s.booked_count, 0) ?? 0;
  }

  return (
    <div>
      <div className="mb-14">
        <div className="text-[11px] tracking-[0.2em] uppercase text-muted mb-2">Meeting Ledger</div>
        <h1 className="display-font text-3xl sm:text-4xl font-medium leading-tight">
          Book your own slot.
          <br />
          No back-and-forth.
        </h1>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <Link
          href="/book"
          className="text-left border border-ink rounded-md p-6 hover:bg-ink hover:text-paper transition-colors group block"
        >
          <Calendar size={20} className="mb-6" />
          <div className="display-font text-xl mb-1">Find a time</div>
          <div className="text-sm text-muted group-hover:text-paper/70">
            {campaign?.title || "View open slots and reserve one"}
          </div>
          <div className="flex items-center gap-1 mt-6 text-xs uppercase tracking-[0.1em]">
            Open booking page <ChevronRight size={14} />
          </div>
        </Link>

        <Link
          href="/admin/dashboard"
          className="text-left border border-border2 rounded-md p-6 hover:border-ink transition-colors block"
        >
          <Lock size={20} className="mb-6 text-muted" />
          <div className="display-font text-xl mb-1">Administrator</div>
          <div className="text-sm text-muted">Create slots, manage bookings, view analytics</div>
          <div className="flex items-center gap-1 mt-6 text-xs uppercase tracking-[0.1em] text-muted">
            Sign in <ChevronRight size={14} />
          </div>
        </Link>
      </div>

      {slotCount > 0 && (
        <div className="mt-10 flex gap-8 text-sm text-muted">
          <div>
            <span className="text-ink font-medium">{slotCount}</span> slots created
          </div>
          <div>
            <span className="text-ink font-medium">{bookedCount}</span> booked
          </div>
        </div>
      )}
    </div>
  );
}
