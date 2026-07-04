"use client";

import type { Guest, NewRsvp } from "./types";

/**
 * Client-side RSVP store.
 *
 * Prefers the shared server store (Supabase via /api/rsvps) so every guest
 * sees ONE live list. If Supabase isn't configured yet, it transparently
 * falls back to this browser's localStorage so the invitation still works —
 * exactly the behavior described in the developer handoff (§6).
 */

const LS_PREFIX = "rsvp:";

// ── localStorage fallback ───────────────────────────────────────────────
function lsList(): Guest[] {
  const out: Guest[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || k.indexOf(LS_PREFIX) !== 0) continue;
    try {
      const v = localStorage.getItem(k);
      if (v) out.push({ key: k, ...JSON.parse(v) });
    } catch {
      /* ignore malformed entries */
    }
  }
  out.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  return out;
}

function lsAdd(entry: NewRsvp): Guest {
  const key = `${LS_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const guest: Guest = { key, ...entry, createdAt: Date.now() };
  const { key: _k, ...rest } = guest;
  localStorage.setItem(key, JSON.stringify(rest));
  return guest;
}

function lsRemove(key: string) {
  localStorage.removeItem(key);
}

// ── Public API (server-first, localStorage fallback) ────────────────────

/** True once we've learned whether the shared store is configured. */
let sharedConfigured: boolean | null = null;

export async function loadGuests(): Promise<{ guests: Guest[]; shared: boolean }> {
  try {
    const res = await fetch("/api/rsvps", { cache: "no-store" });
    const data = await res.json();
    if (data.configured) {
      sharedConfigured = true;
      return { guests: data.guests as Guest[], shared: true };
    }
    sharedConfigured = false;
  } catch {
    sharedConfigured = false;
  }
  return { guests: lsList(), shared: false };
}

export async function addGuest(entry: NewRsvp): Promise<Guest> {
  if (sharedConfigured) {
    const res = await fetch("/api/rsvps", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Save failed");
    if (data.configured) return data.guest as Guest;
    // Store just went unconfigured — fall through to localStorage.
    sharedConfigured = false;
  }
  return lsAdd(entry);
}

export async function removeGuest(key: string): Promise<void> {
  if (sharedConfigured) {
    const res = await fetch(`/api/rsvps?key=${encodeURIComponent(key)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Remove failed");
    if (data.configured) return;
    sharedConfigured = false;
  }
  lsRemove(key);
}
