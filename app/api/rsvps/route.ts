import { NextResponse } from "next/server";
import { getSupabase, RSVP_TABLE } from "@/lib/supabaseServer";
import type { Guest, RsvpStatus } from "@/lib/types";

// This route touches a database — never cache it.
export const dynamic = "force-dynamic";

const STATUSES: RsvpStatus[] = ["yes", "maybe", "no"];

/** Map a Supabase row (snake_case) to the UI Guest shape (camelCase). */
type Row = {
  id: string;
  name: string;
  status: RsvpStatus;
  adults: number | null;
  kids: number | null;
  kid_names: string | null;
  note: string | null;
  created_at: string;
};

function rowToGuest(r: Row): Guest {
  return {
    key: r.id,
    name: r.name,
    status: r.status,
    adults: r.adults ?? 0,
    kids: r.kids ?? 0,
    kidNames: r.kid_names ?? "",
    note: r.note ?? "",
    createdAt: new Date(r.created_at).getTime(),
  };
}

function clampInt(v: unknown, max = 99): number {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, max);
}

function clampStr(v: unknown, max: number): string {
  return String(v ?? "").trim().slice(0, max);
}

/** GET /api/rsvps — list all replies. Reports whether a shared store is active. */
export async function GET() {
  const supabase = getSupabase();
  if (!supabase) {
    // Not configured — client falls back to localStorage.
    return NextResponse.json({ configured: false, guests: [] });
  }

  const { data, error } = await supabase
    .from(RSVP_TABLE)
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json(
      { configured: true, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    configured: true,
    guests: (data as Row[]).map(rowToGuest),
  });
}

/** POST /api/rsvps — add a reply. */
export async function POST(req: Request) {
  const supabase = getSupabase();
  if (!supabase) {
    return NextResponse.json({ configured: false }, { status: 200 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const name = clampStr(body.name, 120);
  if (!name) {
    return NextResponse.json(
      { error: "Please add your name so we know who's coming." },
      { status: 400 }
    );
  }

  const status: RsvpStatus = STATUSES.includes(body.status as RsvpStatus)
    ? (body.status as RsvpStatus)
    : "yes";

  const insert = {
    name,
    status,
    adults: clampInt(body.adults),
    kids: clampInt(body.kids),
    kid_names: clampStr(body.kidNames, 300),
    note: clampStr(body.note, 1000),
  };

  const { data, error } = await supabase
    .from(RSVP_TABLE)
    .insert(insert)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ configured: true, guest: rowToGuest(data as Row) });
}

/** DELETE /api/rsvps?key=<id> — remove a reply. */
export async function DELETE(req: Request) {
  const supabase = getSupabase();
  if (!supabase) {
    return NextResponse.json({ configured: false }, { status: 200 });
  }

  const key = new URL(req.url).searchParams.get("key");
  if (!key) {
    return NextResponse.json({ error: "Missing key." }, { status: 400 });
  }

  const { error } = await supabase.from(RSVP_TABLE).delete().eq("id", key);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ configured: true, ok: true });
}
