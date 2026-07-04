"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addGuest, loadGuests, removeGuest } from "@/lib/rsvpStore";
import type { Guest, RsvpStatus } from "@/lib/types";

/* ────────────────────────────────────────────────────────────────────────
   Jaiyana'Adore's Royal 4th Birthday — candy-land invitation.
   Recreated pixel-for-pixel from the design handoff (.dc.html), with:
     • the birthday girl's photo baked into the medallion (no upload UI)
     • background music that starts on its own + an icon to stop it
     • RSVPs saved to a shared store (Supabase) with localStorage fallback
   ──────────────────────────────────────────────────────────────────────── */

const S = (o: React.CSSProperties) => o; // tiny helper for readable style blocks

export default function Invitation() {
  // ── RSVP + guest-list state ───────────────────────────────────────────
  const [guests, setGuests] = useState<Guest[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [status, setStatus] = useState<RsvpStatus>("yes");
  const [adults, setAdults] = useState("1");
  const [kids, setKids] = useState("0");
  const [kidNames, setKidNames] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  // ── Photo / music state ───────────────────────────────────────────────
  const [photoOk, setPhotoOk] = useState(true);
  const [musicOn, setMusicOn] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  const refresh = useCallback(async () => {
    const { guests: g } = await loadGuests();
    setGuests(g);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await refresh();
      } catch {
        setError("We couldn't load the guest list just now — please refresh.");
      } finally {
        setLoading(false);
      }
    })();
  }, [refresh]);

  // ── Music: start automatically, resume position, icon toggles pause ────
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;

    try {
      const t = parseFloat(localStorage.getItem("jaiyana:musicTime") || "0");
      if (t) a.currentTime = t;
    } catch {
      /* ignore */
    }

    const onPlay = () => setMusicOn(true);
    const onPause = () => setMusicOn(false);
    const onTime = () => {
      try {
        localStorage.setItem("jaiyana:musicTime", String(a.currentTime));
      } catch {
        /* ignore */
      }
    };
    a.addEventListener("play", onPlay);
    a.addEventListener("pause", onPause);
    a.addEventListener("timeupdate", onTime);

    // Browsers block audio until the guest interacts. Try to start right
    // away; if that's blocked, start on the very first tap/scroll/keypress
    // so the song comes on by itself without a "play" button.
    const gestures = ["pointerdown", "touchstart", "keydown", "scroll"];
    let armed = false;
    const disarm = () => {
      if (!armed) return;
      armed = false;
      gestures.forEach((e) => window.removeEventListener(e, onGesture));
    };
    const onGesture = () => {
      a.play().then(disarm).catch(() => {});
    };
    const arm = () => {
      if (armed) return;
      armed = true;
      gestures.forEach((e) =>
        window.addEventListener(e, onGesture, { passive: true })
      );
    };

    a.play().catch(() => arm());

    return () => {
      a.removeEventListener("play", onPlay);
      a.removeEventListener("pause", onPause);
      a.removeEventListener("timeupdate", onTime);
      disarm();
    };
  }, []);

  const toggleMusic = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  };

  // ── RSVP actions ──────────────────────────────────────────────────────
  const submit = async () => {
    setError("");
    if (!name.trim()) {
      setError("Please add your name so we know who's coming.");
      return;
    }
    setSubmitting(true);
    try {
      await addGuest({
        name: name.trim(),
        status,
        adults: parseInt(adults || "0", 10) || 0,
        kids: parseInt(kids || "0", 10) || 0,
        kidNames: kidNames.trim(),
        note: note.trim(),
      });
      await refresh();
      setDone(true);
    } catch {
      setError("Something went wrong saving your reply — please try once more.");
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (key: string) => {
    if (!window.confirm("Remove this reply from the guest list?")) return;
    try {
      await removeGuest(key);
      await refresh();
    } catch {
      setError("Couldn't remove that entry — please try again.");
    }
  };

  const resetForm = () => {
    setName("");
    setStatus("yes");
    setAdults("1");
    setKids("0");
    setKidNames("");
    setNote("");
    setDone(false);
    setError("");
  };

  // ── Derived values (counts, list rows) ────────────────────────────────
  const { countComing, countYes, countMaybe, rows } = useMemo(() => {
    const yes = guests.filter((g) => g.status === "yes");
    const maybe = guests.filter((g) => g.status === "maybe");
    const headcount = yes.reduce(
      (a, g) => a + (g.adults || 0) + (g.kids || 0),
      0
    );
    const partyText = (g: Guest) => {
      const bits: string[] = [];
      if (g.adults) bits.push(`${g.adults} adult${g.adults > 1 ? "s" : ""}`);
      if (g.kids) bits.push(`${g.kids} little one${g.kids > 1 ? "s" : ""}`);
      return bits.join(" · ") || "—";
    };
    const badgeText = (st: RsvpStatus) =>
      st === "yes" ? "Coming" : st === "maybe" ? "Maybe" : "Can't make it";

    const rows = guests.map((g) => ({
      key: g.key,
      name: g.name,
      badgeText: badgeText(g.status),
      badgeStyle: badgeStyle(g.status),
      showMeta: g.status !== "no",
      metaText: partyText(g) + (g.kidNames ? ` — ${g.kidNames}` : ""),
      showNote: !!g.note,
      noteText: `“${g.note}”`,
    }));

    return {
      countComing: loading ? "—" : String(headcount),
      countYes: loading ? "—" : String(yes.length),
      countMaybe: loading ? "—" : String(maybe.length),
      rows,
    };
  }, [guests, loading]);

  // ──────────────────────────────────────────────────────────────────────
  return (
    <div className="cl-root">
      {/* AMBIENT CANDY-LAND LAYER */}
      <div
        style={S({
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 0,
          overflow: "hidden",
        })}
      >
        <div style={cloud("6%", "56px", 0.85, "46s", "0s")}>☁️</div>
        <div style={cloud("16%", "38px", 0.7, "62s", "-20s")}>☁️</div>
        <div style={cloud("3%", "44px", 0.6, "78s", "-48s")}>☁️</div>

        <div style={twinkle("12%", "12%", "20px", "2.8s", "0s")}>✨</div>
        <div style={twinkle("24%", "82%", "16px", "3.4s", "-1s")}>⭐</div>
        <div style={twinkle("40%", "8%", "14px", "2.4s", "-.6s")}>✨</div>
        <div style={twinkle("56%", "90%", "18px", "3.1s", "-1.8s")}>⭐</div>
        <div style={twinkle("70%", "16%", "15px", "2.9s", "-2.2s")}>✨</div>
        <div style={twinkle("82%", "78%", "17px", "3.6s", "-.9s")}>⭐</div>
        <div style={twinkle("33%", "50%", "13px", "2.6s", "-1.4s")}>✨</div>

        <div style={rise("6%", "34px", "17s", "0s")}>🍭</div>
        <div style={rise("22%", "30px", "21s", "-6s")}>🧁</div>
        <div style={rise("38%", "28px", "19s", "-11s")}>🍬</div>
        <div style={rise("54%", "32px", "24s", "-3s")}>🌈</div>
        <div style={rise("68%", "26px", "20s", "-14s")}>🎀</div>
        <div style={rise("82%", "30px", "23s", "-8s")}>🦄</div>
        <div style={rise("92%", "24px", "18s", "-2s")}>🍥</div>
        <div style={rise("14%", "26px", "26s", "-16s")}>🩰</div>
      </div>

      {/* MUSIC PLAYER — auto-starts; the icon stops/starts it */}
      <audio ref={audioRef} src="/music/party-song.mp3" loop preload="auto" />
      <button
        onClick={toggleMusic}
        title={musicOn ? "Pause music" : "Play music"}
        aria-label={musicOn ? "Pause music" : "Play music"}
        aria-pressed={musicOn}
        style={musicBtnStyle(musicOn)}
      >
        <SpeakerIcon on={musicOn} />
      </button>

      <div
        style={S({
          maxWidth: 680,
          margin: "0 auto",
          padding: "28px 18px 64px",
          position: "relative",
          zIndex: 1,
        })}
      >
        {/* HERO */}
        <header
          style={S({
            textAlign: "center",
            padding: "18px 6px 6px",
            animation: "cl-pop .7s ease both",
          })}
        >
          <div
            style={S({
              width: 104,
              margin: "0 auto 6px",
              animation: "cl-bob 4s ease-in-out infinite",
            })}
          >
            <div style={S({ animation: "cl-glow 3.2s ease-in-out infinite" })}>
              <Crown />
            </div>
          </div>

          {/* PHOTO MEDALLION — baked-in photo of the birthday girl */}
          <div
            style={S({
              width: 140,
              height: 140,
              margin: "14px auto 8px",
              borderRadius: "50%",
              padding: 6,
              background:
                "linear-gradient(135deg,var(--gold),var(--pink),var(--lilac))",
              boxShadow: "0 12px 28px rgba(230,76,154,.32)",
              animation: "cl-bob 4.6s ease-in-out infinite",
            })}
          >
            <div
              style={S({
                width: 128,
                height: 128,
                borderRadius: "50%",
                background: "#fff",
                display: "grid",
                placeItems: "center",
                boxSizing: "border-box",
                overflow: "hidden",
              })}
            >
              {photoOk ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src="/jaiyana.jpg"
                  alt="Jaiyana'Adore, the birthday girl"
                  width={122}
                  height={122}
                  onError={() => setPhotoOk(false)}
                  style={S({
                    width: 122,
                    height: 122,
                    borderRadius: "50%",
                    objectFit: "cover",
                    display: "block",
                  })}
                />
              ) : (
                <div
                  style={S({
                    width: 122,
                    height: 122,
                    borderRadius: "50%",
                    display: "grid",
                    placeItems: "center",
                    background:
                      "linear-gradient(135deg,var(--blush),#FFEAF4)",
                    color: "var(--pink-deep)",
                    fontFamily: "'Cinzel',serif",
                    fontSize: 12,
                    letterSpacing: ".12em",
                    textTransform: "uppercase",
                  })}
                >
                  👑
                </div>
              )}
            </div>
          </div>

          <div
            style={S({
              fontFamily: "'Cinzel',serif",
              letterSpacing: ".42em",
              textTransform: "uppercase",
              fontSize: 12,
              color: "var(--lilac-deep)",
              margin: "10px 0 2px",
              paddingLeft: ".42em",
              animation: "cl-twinkle 2.8s ease-in-out infinite",
            })}
          >
            By Royal Decree
          </div>
          <div
            style={S({
              fontFamily: "'Cinzel',serif",
              fontWeight: 600,
              letterSpacing: ".16em",
              fontSize: 15,
              color: "var(--pink-deep)",
              textTransform: "uppercase",
              margin: "0 0 2px",
            })}
          >
            Her Royal Highness
          </div>
          <div
            style={S({
              fontFamily: "'Parisienne',cursive",
              fontSize: "clamp(46px,12vw,78px)",
              lineHeight: 1.22,
              padding: "0.08em 0.18em 0.2em",
              margin: "4px 0",
              background:
                "linear-gradient(90deg,var(--pink),var(--gold-deep),var(--lilac-deep),var(--pink))",
              backgroundSize: "200% auto",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              WebkitTextFillColor: "transparent",
              color: "transparent",
              animation: "cl-shimmer 6s linear infinite",
              filter: "drop-shadow(0 4px 10px rgba(230,76,154,.28))",
            })}
          >
            Jaiyana&apos;Adore
          </div>
          <div
            style={S({
              fontFamily: "'Cinzel',serif",
              fontWeight: 600,
              letterSpacing: ".22em",
              textTransform: "uppercase",
              fontSize: 16,
              margin: "2px 0 0",
              color: "var(--berry)",
            })}
          >
            Is Turning <b style={{ color: "var(--pink-deep)" }}>Four</b>
          </div>
          <div
            style={S({
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
              margin: "18px auto 6px",
              maxWidth: 300,
            })}
          >
            <span
              style={S({
                height: 2,
                flex: 1,
                background:
                  "linear-gradient(90deg,transparent,var(--pink),transparent)",
              })}
            />
            <span
              style={S({
                color: "var(--gold-deep)",
                fontSize: 15,
                animation: "cl-sway 3.5s ease-in-out infinite",
                display: "inline-block",
              })}
            >
              ♛
            </span>
            <span
              style={S({
                height: 2,
                flex: 1,
                background:
                  "linear-gradient(90deg,transparent,var(--pink),transparent)",
              })}
            />
          </div>
          <p
            style={S({
              color: "var(--berry2)",
              fontSize: 15.5,
              lineHeight: 1.65,
              maxWidth: 440,
              margin: "10px auto 0",
            })}
          >
            The little queen requests the honor of her family&apos;s company for
            an afternoon of royal play, cake, and crowns. Long may she reign!
          </p>
        </header>

        {/* DETAILS */}
        <section
          style={S({
            marginTop: 30,
            background: "linear-gradient(180deg,#ffffff,#FFF1F8)",
            border: "1.5px solid var(--pink-line)",
            borderRadius: 24,
            boxShadow:
              "0 24px 60px rgba(230,76,154,.18), inset 0 0 0 1px rgba(255,255,255,.6)",
            padding: "26px 22px",
            animation: "cl-pop .7s ease both",
            animationDelay: ".08s",
          })}
        >
          <div
            style={S({
              fontFamily: "'Cinzel',serif",
              textAlign: "center",
              color: "var(--pink-deep)",
              letterSpacing: ".18em",
              textTransform: "uppercase",
              fontSize: 14,
              margin: "0 0 18px",
            })}
          >
            The Royal Details
          </div>

          <DetailRow icon="♛" label="The Celebration">
            Jaiyana&apos;Adore&apos;s Queen-Themed 4th Birthday
          </DetailRow>
          <DetailRow
            icon="📅"
            label="When"
            sub="Her birthday is July 30 — we're celebrating on the weekend!"
          >
            Saturday, August 1, 2026
          </DetailRow>
          <DetailRow
            icon="⏰"
            label="Time"
            sub="Come ready to slide, play & celebrate our little queen!"
          >
            3:00 PM – 7:00 PM
          </DetailRow>
          <DetailRow
            icon="📍"
            label="Where"
            sub="4655 Mills Cir, Ontario, CA 91764 (at Ontario Mills) · (909) 707-5549"
          >
            Slick City Action Park — Ontario
          </DetailRow>
          <DetailRow
            icon="👑"
            label="Royal Dress Code"
            sub="Purple, gold & sparkle encouraged — little kings & queens welcome"
          >
            Wear your crowns &amp; royal best
          </DetailRow>
          <DetailRow
            icon="🧦"
            label="Good to Know"
            sub="Grip socks from other parks aren't allowed — grab CitySocks at the park (~$4/pair, yours to keep). Heads up: no outside food or drink either."
          >
            Slick City &quot;CitySocks&quot; required for everyone
          </DetailRow>
          <DetailRow
            icon="📝"
            label="Required Waiver"
            sub={
              <>
                Please fill it out ahead of time so you can walk right in:{" "}
                <a
                  href="https://slickcity.com/ca-ontario/waiver/"
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: "var(--lilac-deep)", fontWeight: 800 }}
                >
                  slickcity.com waiver →
                </a>
              </>
            }
          >
            Everyone who plays must sign one
          </DetailRow>
          <DetailRow
            icon="✉️"
            label="Kindly Reply By"
            sub="So we can book the right size space for our court"
            last
          >
            Saturday, July 25, 2026
          </DetailRow>
        </section>

        {/* RSVP FORM */}
        <section
          style={S({
            marginTop: 26,
            background: "linear-gradient(180deg,#ffffff,#F7F0FF)",
            border: "1.5px solid var(--pink-line)",
            borderRadius: 24,
            boxShadow: "0 20px 50px rgba(155,107,240,.16)",
            padding: "24px 20px",
            animation: "cl-pop .7s ease both",
            animationDelay: ".16s",
          })}
        >
          {!done ? (
            <>
              <h3
                style={S({
                  fontFamily: "'Cinzel',serif",
                  color: "var(--pink-deep)",
                  textAlign: "center",
                  letterSpacing: ".16em",
                  textTransform: "uppercase",
                  fontSize: 14,
                  margin: "0 0 4px",
                })}
              >
                Reply to the Royal Court
              </h3>
              <p
                style={S({
                  textAlign: "center",
                  color: "var(--berry2)",
                  fontSize: 13.5,
                  margin: "0 0 18px",
                })}
              >
                Let us know if you&apos;ll join the celebration 💛
              </p>

              <FieldLabel>Your name</FieldLabel>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Auntie Renee"
                style={inputStyle}
              />

              <FieldLabel>Will you be there?</FieldLabel>
              <div
                style={S({
                  display: "grid",
                  gridTemplateColumns: "repeat(3,1fr)",
                  gap: 8,
                })}
              >
                <div onClick={() => setStatus("yes")} style={chipStyle("yes", status === "yes")}>
                  Yes! 🎉
                </div>
                <div onClick={() => setStatus("maybe")} style={chipStyle("maybe", status === "maybe")}>
                  Maybe
                </div>
                <div onClick={() => setStatus("no")} style={chipStyle("no", status === "no")}>
                  Can&apos;t make it
                </div>
              </div>

              <div
                style={S({
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 12,
                })}
              >
                <div>
                  <FieldLabel># of adults</FieldLabel>
                  <input
                    type="number"
                    min={0}
                    value={adults}
                    onChange={(e) => setAdults(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <FieldLabel># of kids</FieldLabel>
                  <input
                    type="number"
                    min={0}
                    value={kids}
                    onChange={(e) => setKids(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              <FieldLabel>Names of the little ones (optional)</FieldLabel>
              <input
                value={kidNames}
                onChange={(e) => setKidNames(e.target.value)}
                placeholder="e.g. Amara (8), Mario (5)"
                style={inputStyle}
              />

              <FieldLabel>A note for the birthday queen (optional)</FieldLabel>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Can't wait to celebrate her!"
                style={{ ...inputStyle, resize: "vertical", minHeight: 64 }}
              />

              <button
                onClick={submit}
                disabled={submitting}
                style={S({
                  width: "100%",
                  marginTop: 20,
                  cursor: submitting ? "default" : "pointer",
                  border: "none",
                  borderRadius: 16,
                  padding: 15,
                  fontFamily: "'Cinzel',serif",
                  fontWeight: 700,
                  letterSpacing: ".12em",
                  textTransform: "uppercase",
                  fontSize: 14,
                  color: "#FFF",
                  background:
                    "linear-gradient(180deg,var(--pink),var(--pink-deep))",
                  boxShadow: "0 12px 26px rgba(230,76,154,.35)",
                  opacity: submitting ? 0.75 : 1,
                })}
              >
                {submitting ? "Sending…" : "Send My RSVP"}
              </button>
              {error && (
                <div
                  style={S({
                    color: "#C6285A",
                    fontSize: 13,
                    textAlign: "center",
                    marginTop: 12,
                  })}
                >
                  {error}
                </div>
              )}
            </>
          ) : (
            <div style={S({ textAlign: "center", padding: "22px 10px" })}>
              <div
                style={S({
                  fontFamily: "'Parisienne',cursive",
                  color: "var(--pink-deep)",
                  fontSize: 44,
                  lineHeight: 1,
                })}
              >
                You&apos;re on the list!
              </div>
              <p style={S({ color: "var(--berry2)", margin: "8px 0 0" })}>
                Thank you — your reply has been added to the royal guest list. 👑
              </p>
              <p style={S({ color: "var(--berry2)", marginTop: 10 })}>
                One more royal to-do: everyone who plays must sign the{" "}
                <a
                  href="https://slickcity.com/ca-ontario/waiver/"
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: "var(--lilac-deep)", fontWeight: 800 }}
                >
                  Slick City waiver →
                </a>{" "}
                before Aug 1.
              </p>
              <button
                onClick={resetForm}
                style={S({
                  background: "none",
                  border: "none",
                  color: "var(--lilac-deep)",
                  textDecoration: "underline",
                  cursor: "pointer",
                  fontSize: 13,
                  marginTop: 10,
                  fontFamily: "'Mulish',sans-serif",
                })}
              >
                Add another reply
              </button>
            </div>
          )}
        </section>

        {/* GUEST LIST */}
        <section style={S({ marginTop: 30 })}>
          <h3
            style={S({
              fontFamily: "'Cinzel',serif",
              color: "var(--pink-deep)",
              textAlign: "center",
              letterSpacing: ".16em",
              textTransform: "uppercase",
              fontSize: 14,
              margin: "0 0 6px",
            })}
          >
            The Royal Guest List
          </h3>
          <div
            style={S({
              display: "flex",
              gap: 10,
              justifyContent: "center",
              margin: "14px 0 20px",
              flexWrap: "wrap",
            })}
          >
            <StatCard value={countComing} label="Guests coming" />
            <StatCard value={countYes} label="Replied yes" />
            <StatCard value={countMaybe} label="Maybe" />
          </div>

          {loading ? (
            <div
              style={S({
                textAlign: "center",
                color: "var(--berry2)",
                fontSize: 14,
                padding: 18,
              })}
            >
              Loading the guest list…
            </div>
          ) : guests.length === 0 ? (
            <div
              style={S({
                textAlign: "center",
                color: "var(--berry2)",
                fontSize: 14,
                padding: 18,
              })}
            >
              No replies yet — be the first to RSVP! ✨
            </div>
          ) : (
            rows.map((g) => (
              <div
                key={g.key}
                style={S({
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                  background: "#FFF",
                  border: "1.5px solid var(--pink-line)",
                  borderRadius: 16,
                  padding: "13px 14px",
                  marginBottom: 10,
                  boxShadow: "0 8px 20px rgba(230,76,154,.08)",
                })}
              >
                <span style={g.badgeStyle}>{g.badgeText}</span>
                <div style={S({ flex: 1 })}>
                  <div
                    style={S({
                      fontWeight: 800,
                      color: "var(--berry)",
                      fontSize: 15,
                    })}
                  >
                    {g.name}
                  </div>
                  {g.showMeta && (
                    <div
                      style={S({
                        color: "var(--berry2)",
                        fontSize: 13,
                        marginTop: 2,
                      })}
                    >
                      {g.metaText}
                    </div>
                  )}
                  {g.showNote && (
                    <div
                      style={S({
                        color: "var(--berry)",
                        fontSize: 13,
                        marginTop: 6,
                        fontStyle: "italic",
                      })}
                    >
                      {g.noteText}
                    </div>
                  )}
                </div>
                <button
                  title="Remove"
                  aria-label={`Remove ${g.name}`}
                  onClick={() => remove(g.key)}
                  style={S({
                    marginLeft: "auto",
                    background: "none",
                    border: "none",
                    color: "var(--rose)",
                    cursor: "pointer",
                    fontSize: 18,
                    lineHeight: 1,
                    padding: "2px 6px",
                  })}
                >
                  ×
                </button>
              </div>
            ))
          )}
        </section>

        <div
          style={S({
            textAlign: "center",
            color: "var(--berry2)",
            fontSize: 12,
            marginTop: 34,
            lineHeight: 1.6,
          })}
        >
          Everyone who opens this invitation sees the{" "}
          <b style={{ color: "var(--pink-deep)" }}>same live guest list</b>, so
          your headcount stays in one place. 💛
          <br />
          Made with love for Jaiyana&apos;Adore&apos;s big day.
        </div>
      </div>
    </div>
  );
}

/* ── Small presentational helpers ───────────────────────────────────────── */

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label
      style={{
        display: "block",
        fontSize: 12,
        letterSpacing: ".08em",
        textTransform: "uppercase",
        color: "var(--pink-deep)",
        margin: "14px 0 6px",
        fontWeight: 800,
      }}
    >
      {children}
    </label>
  );
}

function DetailRow({
  icon,
  label,
  sub,
  children,
  last,
}: {
  icon: string;
  label: string;
  sub?: React.ReactNode;
  children: React.ReactNode;
  last?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        gap: 14,
        padding: "13px 2px",
        borderBottom: last ? "none" : "1px dashed var(--pink-line)",
      }}
    >
      <div
        style={{
          flex: "0 0 34px",
          height: 34,
          borderRadius: 11,
          display: "grid",
          placeItems: "center",
          background: "linear-gradient(180deg,var(--blush),#FFEAF4)",
          fontSize: 17,
        }}
      >
        {icon}
      </div>
      <div>
        <div
          style={{
            fontFamily: "'Cinzel',serif",
            fontSize: 11,
            letterSpacing: ".18em",
            textTransform: "uppercase",
            color: "var(--lilac-deep)",
          }}
        >
          {label}
        </div>
        <div
          style={{
            fontSize: 16,
            fontWeight: 700,
            color: "var(--berry)",
            marginTop: 2,
          }}
        >
          {children}
          {sub && (
            <small
              style={{
                display: "block",
                fontWeight: 500,
                color: "var(--berry2)",
                fontSize: 13,
                marginTop: 3,
              }}
            >
              {sub}
            </small>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ value, label }: { value: string; label: string }) {
  return (
    <div
      style={{
        background: "linear-gradient(180deg,#FFF,#FFF1F8)",
        border: "1.5px solid var(--pink-line)",
        borderRadius: 16,
        padding: "12px 18px",
        textAlign: "center",
        minWidth: 96,
        boxShadow: "0 10px 24px rgba(230,76,154,.12)",
      }}
    >
      <b
        style={{
          display: "block",
          fontFamily: "'Cinzel',serif",
          color: "var(--pink-deep)",
          fontSize: 26,
        }}
      >
        {value}
      </b>
      <span
        style={{
          fontSize: 11,
          letterSpacing: ".1em",
          textTransform: "uppercase",
          color: "var(--berry2)",
        }}
      >
        {label}
      </span>
    </div>
  );
}

function Crown() {
  return (
    <svg viewBox="0 0 120 86" fill="none" style={{ width: 104, height: "auto", display: "block" }}>
      <path
        d="M12 70 L18 28 L40 52 L60 16 L80 52 L102 28 L108 70 Z"
        fill="url(#cg1)"
        stroke="#F0A93E"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <rect x={12} y={70} width={96} height={11} rx={3} fill="url(#cg2)" stroke="#F0A93E" strokeWidth={2} />
      <circle cx={18} cy={28} r={6} fill="#FF9ECE" stroke="#E64C9A" strokeWidth={1.5} />
      <circle cx={60} cy={16} r={7} fill="#FF6FB6" stroke="#E64C9A" strokeWidth={1.5} />
      <circle cx={102} cy={28} r={6} fill="#FF9ECE" stroke="#E64C9A" strokeWidth={1.5} />
      <circle cx={40} cy={74} r={3} fill="#E64C9A" />
      <circle cx={60} cy={74} r={3} fill="#E64C9A" />
      <circle cx={80} cy={74} r={3} fill="#E64C9A" />
      <defs>
        <linearGradient id="cg1" x1={0} y1={0} x2={0} y2={86} gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFE6AE" />
          <stop offset={1} stopColor="#FFD277" />
        </linearGradient>
        <linearGradient id="cg2" x1={0} y1={70} x2={0} y2={81} gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFD277" />
          <stop offset={1} stopColor="#F0A93E" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 9.5v5a1 1 0 0 0 1 1h3l4 3.5a.75.75 0 0 0 1.25-.57V5.57A.75.75 0 0 0 13 5l-4 3.5H5a1 1 0 0 0-1 1Z"
        fill="#fff"
      />
      {on ? (
        <>
          <path
            d="M16.5 8.8a4.2 4.2 0 0 1 0 6.4"
            stroke="#fff"
            strokeWidth={1.8}
            strokeLinecap="round"
          />
          <path
            d="M18.8 6.6a7.3 7.3 0 0 1 0 10.8"
            stroke="#fff"
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        </>
      ) : (
        <path
          d="m16.5 9.5 5 5m0-5-5 5"
          stroke="#fff"
          strokeWidth={1.8}
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

/* ── Style factories (ported from the design) ───────────────────────────── */

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  background: "#FFF",
  color: "var(--berry)",
  border: "1.5px solid var(--pink-line)",
  borderRadius: 14,
  padding: "12px 14px",
  fontFamily: "'Mulish',sans-serif",
  fontSize: 15,
  outline: "none",
};

function cloud(
  top: string,
  size: string,
  opacity: number,
  dur: string,
  delay: string
): React.CSSProperties {
  return {
    position: "absolute",
    top,
    left: "-10%",
    fontSize: size,
    opacity,
    animation: `cl-drift ${dur} linear infinite`,
    animationDelay: delay,
  };
}

function twinkle(
  top: string,
  left: string,
  size: string,
  dur: string,
  delay: string
): React.CSSProperties {
  return {
    position: "absolute",
    top,
    left,
    fontSize: size,
    animation: `cl-twinkle ${dur} ease-in-out infinite`,
    animationDelay: delay,
  };
}

function rise(
  left: string,
  size: string,
  dur: string,
  delay: string
): React.CSSProperties {
  return {
    position: "absolute",
    bottom: "-6%",
    left,
    fontSize: size,
    animation: `cl-rise ${dur} linear infinite`,
    animationDelay: delay,
  };
}

function chipStyle(kind: RsvpStatus, active: boolean): React.CSSProperties {
  const base: React.CSSProperties = {
    cursor: "pointer",
    textAlign: "center",
    padding: "12px 6px",
    borderRadius: 14,
    border: "1.5px solid var(--pink-line)",
    background: "#FFF",
    color: "var(--berry2)",
    fontWeight: 800,
    fontSize: 13.5,
    transition: ".15s",
    fontFamily: "'Mulish',sans-serif",
    userSelect: "none",
  };
  if (!active) return base;
  if (kind === "yes")
    return {
      ...base,
      background: "linear-gradient(180deg,var(--gold),var(--gold-deep))",
      color: "#6E2149",
      border: "1.5px solid var(--gold-deep)",
    };
  if (kind === "maybe")
    return {
      ...base,
      background: "var(--lilac)",
      color: "#fff",
      border: "1.5px solid var(--lilac-deep)",
    };
  return {
    ...base,
    background: "var(--rose)",
    color: "#fff",
    border: "1.5px solid var(--pink-deep)",
  };
}

function badgeStyle(status: RsvpStatus): React.CSSProperties {
  const base: React.CSSProperties = {
    flex: "0 0 auto",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: ".06em",
    textTransform: "uppercase",
    padding: "5px 10px",
    borderRadius: 20,
    marginTop: 2,
  };
  if (status === "yes")
    return {
      ...base,
      background: "linear-gradient(180deg,var(--gold),var(--gold-deep))",
      color: "#6E2149",
    };
  if (status === "maybe")
    return { ...base, background: "var(--lilac)", color: "#fff" };
  return {
    ...base,
    background: "#FFE3EF",
    color: "var(--pink-deep)",
    border: "1px solid var(--rose)",
  };
}

function musicBtnStyle(on: boolean): React.CSSProperties {
  return {
    position: "fixed",
    right: 18,
    bottom: 18,
    zIndex: 5,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 52,
    height: 52,
    cursor: "pointer",
    border: "1.5px solid #fff",
    borderRadius: "50%",
    padding: 0,
    color: "#fff",
    background: on
      ? "linear-gradient(180deg,#9B6BF0,#7A45D6)"
      : "linear-gradient(180deg,#FF6FB6,#E64C9A)",
    boxShadow: "0 10px 24px rgba(230,76,154,.4)",
  };
}
