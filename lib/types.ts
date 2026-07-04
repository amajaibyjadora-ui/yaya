export type RsvpStatus = "yes" | "maybe" | "no";

/** A single RSVP reply as used throughout the UI. */
export interface Guest {
  /** Stable key used for removal (DB uuid, or a generated id in localStorage mode). */
  key: string;
  name: string;
  status: RsvpStatus;
  adults: number;
  kids: number;
  kidNames: string;
  note: string;
  /** Epoch millis. */
  createdAt: number;
}

/** Shape accepted by the create endpoint (no key/createdAt yet). */
export interface NewRsvp {
  name: string;
  status: RsvpStatus;
  adults: number;
  kids: number;
  kidNames: string;
  note: string;
}
