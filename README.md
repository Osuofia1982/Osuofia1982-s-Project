"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Unlock, Plus, Trash2, Search, Download, Loader2, AlertCircle,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { createClient } from "@/lib/supabase/client";
import type { Campaign, Slot, Booking } from "@/lib/types";

function fmtDate(d: string) {
  const dt = new Date(d + "T00:00:00");
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}
function fmtTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  const dt = new Date();
  dt.setHours(h, m, 0, 0);
  return dt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

type SlotWithBookings = Slot & { bookings: Booking[] };

function Stamp({ children, tone = "ink" }: { children: React.ReactNode; tone?: "ink" | "gold" | "muted" | "green" }) {
  const cls =
    tone === "ink"
      ? "border-ink text-ink"
      : tone === "gold"
      ? "border-gold text-goldtext bg-gold/10"
      : tone === "green"
      ? "border-green text-greentext bg-green/10"
      : "border-border2 text-muted";
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] tracking-[0.12em] uppercase font-medium rounded-sm border ${cls}`}>
      {children}
    </span>
  );
}

export default function Dashboard() {
  const supabase = createClient();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [slots, setSlots] = useState<SlotWithBookings[]>([]);
  const [tab, setTab] = useState<"slots" | "bookings" | "analytics" | "settings">("slots");

  const load = useCallback(async () => {
    const { data: c } = await supabase
      .from("campaigns")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!c) {
      setCampaign(null);
      setSlots([]);
      setLoading(false);
      return;
    }
    setCampaign(c);

    const { data: s } = await supabase
      .from("slots")
      .select("*, bookings(*)")
      .eq("campaign_id", c.id)
      .order("date", { ascending: true })
      .order("time", { ascending: true });

    setSlots((s as SlotWithBookings[]) ?? []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const signOut = async () => {
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  const createCampaign = async () => {
    const { data } = await supabase
      .from("campaigns")
      .insert({ title: "", description: "", open: false })
      .select()
      .single();
    if (data) setCampaign(data);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-muted">
        <Loader2 className="animate-spin mr-2" size={18} /> Loading…
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="text-center py-24">
        <p className="text-muted mb-4">No campaign yet.</p>
        <button onClick={createCampaign} className="bg-ink text-paper rounded-md px-4 py-2 text-sm">
          Create a campaign
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <a href="/" className="flex items-center gap-1 text-sm text-muted hover:text-ink">
          <ArrowLeft size={14} /> Back
        </a>
        <button onClick={signOut} className="flex items-center gap-1 text-sm text-muted hover:text-ink">
          <Unlock size={14} /> Sign out
        </button>
      </div>

      <div className="flex items-baseline justify-between mb-6 flex-wrap gap-3">
        <h1 className="display-font text-2xl">Administrator</h1>
        <Stamp tone={campaign.open ? "green" : "muted"}>{campaign.open ? "Bookings open" : "Bookings closed"}</Stamp>
      </div>

      <div className="flex gap-1 border-b border-line mb-8 overflow-x-auto">
        {[
          ["slots", "Slots & campaign"],
          ["bookings", "Bookings"],
          ["analytics", "Analytics"],
          ["settings", "Settings"],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key as any)}
            className={`px-3 py-2.5 text-sm whitespace-nowrap border-b-2 -mb-px transition-colors ${
              tab === key ? "border-ink font-medium" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "slots" && <SlotsTab campaign={campaign} slots={slots} reload={load} supabase={supabase} />}
      {tab === "bookings" && <BookingsTab slots={slots} reload={load} supabase={supabase} />}
      {tab === "analytics" && <AnalyticsTab slots={slots} />}
      {tab === "settings" && <SettingsTab campaign={campaign} slots={slots} reload={load} supabase={supabase} onSignOut={signOut} />}
    </div>
  );
}

// ---------------- Slots & campaign ----------------

function SlotsTab({ campaign, slots, reload, supabase }: any) {
  const [newSlot, setNewSlot] = useState({ date: "", time: "", duration_minutes: 30, capacity: 1 });
  const [title, setTitle] = useState(campaign.title);
  const [description, setDescription] = useState(campaign.description);

  const saveCampaign = async (patch: Partial<Campaign>) => {
    await supabase.from("campaigns").update(patch).eq("id", campaign.id);
    reload();
  };

  const addSlot = async () => {
    if (!newSlot.date || !newSlot.time) return;
    await supabase.from("slots").insert({ campaign_id: campaign.id, ...newSlot });
    setNewSlot({ date: "", time: "", duration_minutes: 30, capacity: 1 });
    reload();
  };

  const removeSlot = async (id: string) => {
    await supabase.from("slots").delete().eq("id", id);
    reload();
  };

  const addBulk = async (count: number) => {
    const base = new Date();
    base.setDate(base.getDate() + 1);
    const rows = [];
    let hour = 9,
      min = 0;
    for (let i = 0; i < count; i++) {
      const dateStr = base.toISOString().slice(0, 10);
      const timeStr = `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
      rows.push({ campaign_id: campaign.id, date: dateStr, time: timeStr, duration_minutes: 30, capacity: 1 });
      min += 30;
      if (min >= 60) {
        min = 0;
        hour += 1;
      }
      if (hour >= 17) {
        hour = 9;
        min = 0;
        base.setDate(base.getDate() + 1);
      }
    }
    await supabase.from("slots").insert(rows);
    reload();
  };

  return (
    <div className="space-y-10">
      <div>
        <div className="text-[11px] tracking-[0.2em] uppercase text-muted mb-3">Campaign</div>
        <div className="space-y-3 max-w-lg">
          <div>
            <label className="text-xs text-muted block mb-1">Meeting title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => saveCampaign({ title })}
              className="w-full border border-border2 rounded-md px-3 py-2 text-sm outline-none focus:border-ink"
            />
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => saveCampaign({ description })}
              rows={2}
              className="w-full border border-border2 rounded-md px-3 py-2 text-sm outline-none focus:border-ink resize-none"
            />
          </div>
          <button
            onClick={() => saveCampaign({ open: !campaign.open })}
            className={`text-sm px-4 py-2 rounded-md border transition-colors ${
              campaign.open ? "border-ink bg-ink text-paper" : "border-border2 text-muted hover:border-ink hover:text-ink"
            }`}
          >
            {campaign.open ? "Bookings are open — close them" : "Bookings are closed — open them"}
          </button>
        </div>
      </div>

      <div>
        <div className="text-[11px] tracking-[0.2em] uppercase text-muted mb-3">Add a slot</div>
        <div className="flex flex-wrap gap-2 items-end max-w-xl">
          <div>
            <label className="text-xs text-muted block mb-1">Date</label>
            <input
              type="date"
              value={newSlot.date}
              onChange={(e) => setNewSlot({ ...newSlot, date: e.target.value })}
              className="border border-border2 rounded-md px-2.5 py-2 text-sm outline-none focus:border-ink"
            />
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Time</label>
            <input
              type="time"
              value={newSlot.time}
              onChange={(e) => setNewSlot({ ...newSlot, time: e.target.value })}
              className="border border-border2 rounded-md px-2.5 py-2 text-sm outline-none focus:border-ink"
            />
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Duration (min)</label>
            <input
              type="number"
              min={5}
              value={newSlot.duration_minutes}
              onChange={(e) => setNewSlot({ ...newSlot, duration_minutes: +e.target.value })}
              className="w-24 border border-border2 rounded-md px-2.5 py-2 text-sm outline-none focus:border-ink"
            />
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Capacity</label>
            <input
              type="number"
              min={1}
              value={newSlot.capacity}
              onChange={(e) => setNewSlot({ ...newSlot, capacity: +e.target.value })}
              className="w-20 border border-border2 rounded-md px-2.5 py-2 text-sm outline-none focus:border-ink"
            />
          </div>
          <button
            onClick={addSlot}
            className="flex items-center gap-1.5 bg-ink text-paper rounded-md px-4 py-2 text-sm font-medium hover:bg-ink/85"
          >
            <Plus size={14} /> Add slot
          </button>
        </div>
        <button onClick={() => addBulk(12)} className="text-xs text-muted underline underline-offset-4 mt-3 hover:text-ink">
          Quick-fill 12 half-hour slots starting tomorrow, 9am–5pm
        </button>
      </div>

      <div>
        <div className="text-[11px] tracking-[0.2em] uppercase text-muted mb-3">Slots ({slots.length})</div>
        {slots.length === 0 ? (
          <p className="text-sm text-muted">No slots yet — add one above.</p>
        ) : (
          <div className="border border-line rounded-md overflow-hidden">
            {slots.map((s: SlotWithBookings, i: number) => (
              <div key={s.id} className={`flex items-center justify-between px-4 py-3 ${i !== slots.length - 1 ? "ledger-row" : ""}`}>
                <div className="flex items-center gap-3 text-sm">
                  <span className="text-xs text-gold font-medium w-6">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-medium">{fmtDate(s.date)}</span>
                  <span className="text-muted">
                    {fmtTime(s.time)} · {s.duration_minutes}min
                  </span>
                  <Stamp tone={s.bookings.length >= s.capacity ? "gold" : "muted"}>
                    {s.bookings.length}/{s.capacity} booked
                  </Stamp>
                </div>
                <button onClick={() => removeSlot(s.id)} className="text-muted hover:text-red">
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------- Bookings ----------------

function BookingsTab({ slots, reload, supabase }: any) {
  const [query, setQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const rows = useMemo(() => {
    const all: { slot: SlotWithBookings; booking: Booking }[] = [];
    slots.forEach((s: SlotWithBookings) => s.bookings.forEach((b) => all.push({ slot: s, booking: b })));
    return all
      .filter(({ slot }) => !dateFilter || slot.date === dateFilter)
      .filter(({ booking }) => {
        if (!query) return true;
        const q = query.toLowerCase();
        return (
          booking.name.toLowerCase().includes(q) ||
          booking.email.toLowerCase().includes(q) ||
          (booking.company || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.slot.date + a.slot.time).localeCompare(b.slot.date + b.slot.time));
  }, [slots, query, dateFilter]);

  const toggleAttended = async (booking: Booking) => {
    await supabase.from("bookings").update({ attended: !booking.attended }).eq("id", booking.id);
    reload();
  };
  const deleteBooking = async (id: string) => {
    await supabase.from("bookings").delete().eq("id", id);
    reload();
  };

  const exportCSV = () => {
    const header = ["Date", "Time", "Name", "Email", "Phone", "Company", "Reason", "Booked At", "Attended"];
    const lines = rows.map(({ slot, booking }) =>
      [
        slot.date, slot.time, booking.name, booking.email, booking.phone || "",
        booking.company || "", (booking.reason || "").replace(/,/g, ";"),
        booking.booked_at, booking.attended ? "Yes" : "No",
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")
    );
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bookings.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-5 items-center justify-between">
        <div className="flex gap-2 items-center flex-wrap">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, company"
              className="border border-border2 rounded-md pl-8 pr-3 py-2 text-sm outline-none focus:border-ink w-56"
            />
          </div>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="border border-border2 rounded-md px-2.5 py-2 text-sm outline-none focus:border-ink"
          />
          {(query || dateFilter) && (
            <button onClick={() => { setQuery(""); setDateFilter(""); }} className="text-xs text-muted underline underline-offset-4">
              Clear
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <button onClick={exportCSV} className="flex items-center gap-1.5 text-sm border border-border2 rounded-md px-3 py-2 hover:border-ink">
            <Download size={14} /> Export CSV
          </button>
          <button onClick={() => window.print()} className="flex items-center gap-1.5 text-sm border border-border2 rounded-md px-3 py-2 hover:border-ink">
            Print
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-muted py-8 text-center">No bookings match.</p>
      ) : (
        <div className="border border-line rounded-md overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr className="ledger-row text-left text-muted text-xs uppercase tracking-wide">
                <th className="px-3 py-2.5 font-medium">Slot</th>
                <th className="px-3 py-2.5 font-medium">Name</th>
                <th className="px-3 py-2.5 font-medium">Email</th>
                <th className="px-3 py-2.5 font-medium">Company</th>
                <th className="px-3 py-2.5 font-medium">Attended</th>
                <th className="px-3 py-2.5 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ slot, booking }) => (
                <tr key={booking.id} className="ledger-row">
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {fmtDate(slot.date)} {fmtTime(slot.time)}
                  </td>
                  <td className="px-3 py-2.5">{booking.name}</td>
                  <td className="px-3 py-2.5 text-muted">{booking.email}</td>
                  <td className="px-3 py-2.5 text-muted">{booking.company || "—"}</td>
                  <td className="px-3 py-2.5">
                    <button onClick={() => toggleAttended(booking)}>
                      <Stamp tone={booking.attended ? "green" : "muted"}>{booking.attended ? "Attended" : "Mark"}</Stamp>
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button onClick={() => deleteBooking(booking.id)} className="text-muted hover:text-red">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------- Analytics ----------------

function AnalyticsTab({ slots }: { slots: SlotWithBookings[] }) {
  const total = slots.reduce((n, s) => n + s.capacity, 0);
  const booked = slots.reduce((n, s) => n + s.bookings.length, 0);
  const remaining = total - booked;
  const pct = total ? Math.round((booked / total) * 100) : 0;

  const timeCounts: Record<string, number> = {};
  slots.forEach((s) => s.bookings.forEach(() => { timeCounts[s.time] = (timeCounts[s.time] || 0) + 1; }));
  const chartData = Object.entries(timeCounts)
    .map(([time, count]) => ({ time: fmtTime(time), count }))
    .sort((a, b) => a.count - b.count)
    .slice(-8);

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[["Total capacity", total], ["Booked", booked], ["Remaining", remaining], ["Fill rate", `${pct}%`]].map(
          ([label, val]) => (
            <div key={label as string} className="border border-line rounded-md p-4">
              <div className="display-font text-2xl">{val}</div>
              <div className="text-xs text-muted mt-1">{label}</div>
            </div>
          )
        )}
      </div>

      <div>
        <div className="text-[11px] tracking-[0.2em] uppercase text-muted mb-3">Most popular times</div>
        {chartData.length === 0 ? (
          <p className="text-sm text-muted">No bookings yet.</p>
        ) : (
          <div style={{ width: "100%", height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={chartData} margin={{ left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DD" vertical={false} />
                <XAxis dataKey="time" tick={{ fontSize: 12, fill: "#8a8778" }} axisLine={{ stroke: "#E5E3DD" }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#8a8778" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 6, border: "1px solid #E5E3DD", fontSize: 12 }} />
                <Bar dataKey="count" fill="#B8905A" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------- Settings ----------------

function SettingsTab({ campaign, slots, reload, supabase, onSignOut }: any) {
  const [newPassword, setNewPassword] = useState("");
  const [msg, setMsg] = useState("");

  const changePassword = async () => {
    if (newPassword.length < 6) {
      setMsg("New password should be at least 6 characters.");
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setMsg(error ? error.message : "Password updated.");
    setNewPassword("");
  };

  const resetAll = async () => {
    if (!confirm("This deletes every slot and booking for this campaign. This cannot be undone. Continue?")) return;
    const ids = slots.map((s: SlotWithBookings) => s.id);
    if (ids.length) await supabase.from("slots").delete().in("id", ids);
    reload();
  };

  return (
    <div className="space-y-10 max-w-sm">
      <div>
        <div className="text-[11px] tracking-[0.2em] uppercase text-muted mb-3">Change admin password</div>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-muted block mb-1">New password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full border border-border2 rounded-md px-3 py-2 text-sm outline-none focus:border-ink"
            />
          </div>
          {msg && <div className="text-sm text-muted flex items-center gap-1.5"><AlertCircle size={14} />{msg}</div>}
          <button onClick={changePassword} className="text-sm bg-ink text-paper rounded-md px-4 py-2 hover:bg-ink/85">
            Update password
          </button>
        </div>
      </div>

      <div>
        <div className="text-[11px] tracking-[0.2em] uppercase text-muted mb-3">Reset</div>
        <button onClick={resetAll} className="text-sm border border-red text-red rounded-md px-4 py-2 hover:bg-red/5">
          Clear all slots and bookings
        </button>
      </div>

      <div className="text-xs text-muted leading-relaxed border-t border-line pt-5">
        <p>
          Admin identity is handled by Supabase Auth, capacity is enforced atomically by a database trigger (see{" "}
          <code className="bg-[#EFEDE6] px-1 py-0.5 rounded">supabase/schema.sql</code>), and the public booking page
          updates live via Supabase Realtime. See the README for how to add more admin users or email notifications.
        </p>
      </div>
    </div>
  );
}
