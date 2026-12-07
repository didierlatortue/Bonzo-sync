// =========================
// LO PORTAL — operations (built 2026-12-05)
// Commission (0.75% base + quarterly volume bonus per Exhibit A), payouts on the 15th and 30th,
// clawback adjustments, handbook + acknowledgement, additional states (Exhibit D addendum:
// request -> THLB offer -> LO signs -> LO pays state setup fee + first state monthly fee ->
// state monthly fee added to the subscription), LO document uploads, home announcement.
// Loans are entered by THLB in the admin page (or POSTed by a Zap to the admin loans route).
// =========================
import crypto from "crypto";
import fs from "fs";
import { fileURLToPath } from "url";
import { buildSignedPdf } from "./lo-sign.js";

const HANDBOOK = JSON.parse(fs.readFileSync(fileURLToPath(new URL("./docs/handbook.json", import.meta.url)), "utf8"));
const BASE_BP = 75; // 0.75%
const TIER1_CENTS = 100000000; // $1,000,000
const TIER2_CENTS = 300000000; // $3,000,000
const ADDENDUM_VERSION = "2026-12-05";
const US_STATES = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", PR: "Puerto Rico", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming" };

// ---------- dates (calendar dates as YYYY-MM-DD strings, US Eastern) ----------
const pad2 = (n) => String(n).padStart(2, "0");
const ymd = (y, m, d) => y + "-" + pad2(m) + "-" + pad2(d);
const parts = (s) => s.split("-").map(Number);
const toUTC = (s) => { const [y, m, d] = parts(s); return new Date(Date.UTC(y, m - 1, d)); };
const fromUTC = (dt) => ymd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
const addDays = (s, n) => { const d = toUTC(s); d.setUTCDate(d.getUTCDate() + n); return fromUTC(d); };
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export function todayET() {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const g = (t) => p.find((x) => x.type === t).value;
  return g("year") + "-" + g("month") + "-" + g("day");
}
function nthWeekday(y, m, wd, n) { // n>=1, or -1 for last
  if (n > 0) { const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); return ymd(y, m, 1 + ((wd - first + 7) % 7) + 7 * (n - 1)); }
  const L = lastDay(y, m); const lw = new Date(Date.UTC(y, m - 1, L)).getUTCDay(); return ymd(y, m, L - ((lw - wd + 7) % 7));
}
function observed(s) { const wd = toUTC(s).getUTCDay(); return wd === 6 ? addDays(s, -1) : wd === 0 ? addDays(s, 1) : s; }
const _hol = new Map();
function holidays(y) { // US federal (bank) holidays, observed dates
  if (_hol.has(y)) return _hol.get(y);
  const h = new Set([
    observed(ymd(y, 1, 1)), nthWeekday(y, 1, 1, 3), nthWeekday(y, 2, 1, 3), nthWeekday(y, 5, 1, -1), observed(ymd(y, 6, 19)),
    observed(ymd(y, 7, 4)), nthWeekday(y, 9, 1, 1), nthWeekday(y, 10, 1, 2), observed(ymd(y, 11, 11)), nthWeekday(y, 11, 4, 4), observed(ymd(y, 12, 25)),
  ]);
  _hol.set(y, h);
  return h;
}
export function isBusinessDay(s) { const wd = toUTC(s).getUTCDay(); return wd !== 0 && wd !== 6 && !holidays(parts(s)[0]).has(s); }
function minusBusinessDays(s, n) { let d = s, c = 0; while (c < n) { d = addDays(d, -1); if (isBusinessDay(d)) c++; } return d; }
function paydaysOfMonth(y, m) { return [ymd(y, m, 15), ymd(y, m, Math.min(30, lastDay(y, m)))]; }
// First payday (15th, or 30th / last day of a shorter month) that is at least 7 business days after funding.
export function payDateFor(funded) {
  let [y, m] = parts(funded);
  for (let i = 0; i < 4; i++) {
    for (const p of paydaysOfMonth(y, m)) if (p >= funded && funded <= minusBusinessDays(p, 7)) return p;
    m++; if (m > 12) { m = 1; y++; }
  }
  throw new Error("no payday found");
}
export function nextPaydayAfter(s) { // first payday strictly after date s
  let [y, m] = parts(s);
  for (let i = 0; i < 3; i++) { for (const p of paydaysOfMonth(y, m)) if (p > s) return p; m++; if (m > 12) { m = 1; y++; } }
}
export function quarterOf(s) { const [y, m] = parts(s); return y + "-Q" + (Math.floor((m - 1) / 3) + 1); }
export function quarterRange(q) { const [y, qq] = [Number(q.slice(0, 4)), Number(q.slice(6))]; const m1 = (qq - 1) * 3 + 1; return { start: ymd(y, m1, 1), end: ymd(y, m1 + 2, lastDay(y, m1 + 2)) }; }
export function bonusBp(volumeCents) { return volumeCents >= TIER2_CENTS ? 50 : volumeCents >= TIER1_CENTS ? 25 : 0; }
const pct = (cents, bp) => Math.round((cents * bp) / 10000);
const usd = (c) => "$" + (Number(c || 0) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const longDate = (s) => (s ? toUTC(s).toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" }) : "");
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) && !isNaN(toUTC(s).getTime()) && fromUTC(toUTC(s)) === s;

// ---------- Exhibit D addendum text ----------
export function addendumDoc(a, u) {
  const name = (u.first_name + " " + u.last_name).trim();
  const st = US_STATES[a.state] || a.state;
  return {
    key: "D-" + a.id,
    title: "Exhibit D — Additional State Addendum (" + st + ")",
    blocks: [
      { t: "p", text: "Attached to the Independent Contractor Loan Originator Agreement" + (u.agreement_accepted_at ? " dated " + new Date(u.agreement_accepted_at).toLocaleDateString("en-US", { timeZone: "America/New_York", year: "numeric", month: "long", day: "numeric" }) : "") },
      { t: "p", text: "1. State added", b: true },
      { t: "p", text: "Turtur Home Loans LLC (THLB) approves " + name + " (LO), NMLS #" + (u.nmls_id || "") + ", to originate residential mortgage loans in " + st + " under THLB's sponsorship. The start date is " + longDate(a.start_date) + ", set by THLB based on when LO needs the state." },
      { t: "p", text: "2. Licensing", b: true },
      { t: "p", text: "Before originating in " + st + ", LO must hold an active mortgage loan originator license in that state, sponsored by THLB in NMLS. LO may not take applications on properties in " + st + " before both the start date and THLB's sponsorship are in place." },
      { t: "p", text: "3. Fees", b: true },
      { t: "p", text: "State setup fee (one time): " + usd(a.setup_fee_cents) },
      { t: "p", text: "Additional monthly fee for " + st + ": " + usd(a.monthly_fee_cents) },
      { t: "p", text: "LO pays the state setup fee and the first additional monthly fee before the start date. After that, the additional monthly fee is due in full with LO's monthly platform fee on the 1st of each month, with no proration." },
      { t: "p", text: "4. Other terms", b: true },
      { t: "p", text: "All other terms of the Agreement and its exhibits remain unchanged. Where this addendum and the Agreement differ on " + st + ", this addendum controls." },
      { t: "p", text: "TURTUR HOME LOANS LLC — By: Didier Latortue", b: true },
      { t: "p", text: "Printed name: Didier Latortue    NMLS #: 1649918" },
      { t: "p", text: "LOAN ORIGINATOR", b: true },
      { t: "p", text: "Signature: " + (a._sigText || "______________________") + "    Date: " + (a._sigDate || "____________") },
      { t: "p", text: "Printed name: " + name + "    NMLS #: " + (u.nmls_id || "") },
    ],
  };
}

export function mountLoOps(ctx) {
  const { app, db, requireUser, adminWrap, bigJson, notifyOwner, log, stripeMode, stripe } = ctx;
  const json = ctx.json;
  const bad = (msg) => Object.assign(new Error(msg), { status: 400 });
  const ipOf = (req) => String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  let ready = null;
  async function tables() {
    const pool = await db();
    if (!ready) {
      ready = (async () => {
        await pool.query(`CREATE TABLE IF NOT EXISTS lo_loans (
          id BIGSERIAL PRIMARY KEY, mode TEXT NOT NULL, lo_user_id BIGINT NOT NULL, loan_ref TEXT NOT NULL, borrower TEXT,
          loan_amount_cents BIGINT NOT NULL, funded_date DATE NOT NULL, rate_bp INT NOT NULL, commission_cents BIGINT NOT NULL,
          pay_date DATE NOT NULL, status TEXT NOT NULL DEFAULT 'scheduled', paid_at TIMESTAMPTZ, clawback_at TIMESTAMPTZ, clawback_note TEXT,
          note TEXT, source TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (mode, lo_user_id, loan_ref))`);
        await pool.query(`CREATE TABLE IF NOT EXISTS lo_bonuses (
          id BIGSERIAL PRIMARY KEY, mode TEXT NOT NULL, lo_user_id BIGINT NOT NULL, quarter TEXT NOT NULL, volume_cents BIGINT NOT NULL,
          rate_bp INT NOT NULL, bonus_cents BIGINT NOT NULL, pay_date DATE NOT NULL, status TEXT NOT NULL DEFAULT 'scheduled', paid_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (mode, lo_user_id, quarter))`);
        await pool.query(`CREATE TABLE IF NOT EXISTS lo_adjustments (
          id BIGSERIAL PRIMARY KEY, mode TEXT NOT NULL, lo_user_id BIGINT NOT NULL, amount_cents BIGINT NOT NULL, reason TEXT NOT NULL,
          loan_id BIGINT, pay_date DATE NOT NULL, status TEXT NOT NULL DEFAULT 'scheduled', paid_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
        await pool.query(`CREATE TABLE IF NOT EXISTS lo_payouts (
          id BIGSERIAL PRIMARY KEY, mode TEXT NOT NULL, lo_user_id BIGINT NOT NULL, pay_date DATE NOT NULL, amount_cents BIGINT NOT NULL,
          method TEXT, reference TEXT, paid_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (mode, lo_user_id, pay_date))`);
        await pool.query(`CREATE TABLE IF NOT EXISTS lo_handbook_acks (
          lo_user_id BIGINT NOT NULL, version TEXT NOT NULL, mode TEXT NOT NULL, signer_name TEXT, acked_at TIMESTAMPTZ NOT NULL DEFAULT now(), ip TEXT, ua TEXT,
          PRIMARY KEY (lo_user_id, version))`);
        await pool.query(`CREATE TABLE IF NOT EXISTS lo_states (
          id BIGSERIAL PRIMARY KEY, mode TEXT NOT NULL, lo_user_id BIGINT NOT NULL, state TEXT NOT NULL, status TEXT NOT NULL,
          needed_by DATE, license_status TEXT, request_note TEXT, setup_fee_cents BIGINT, monthly_fee_cents BIGINT, start_date DATE,
          requested_at TIMESTAMPTZ, offered_at TIMESTAMPTZ, signed_at TIMESTAMPTZ, signer_name TEXT, sig_method TEXT, ip TEXT, ua TEXT, text_sha256 TEXT, pdf BYTEA,
          paid_at TIMESTAMPTZ, checkout_session_id TEXT, sub_item_id TEXT, declined_at TIMESTAMPTZ, decline_note TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
        await pool.query(`CREATE TABLE IF NOT EXISTS lo_uploads (
          id BIGSERIAL PRIMARY KEY, mode TEXT NOT NULL, lo_user_id BIGINT NOT NULL, filename TEXT, note TEXT, data BYTEA NOT NULL,
          uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(), ip TEXT)`);
      })().catch((e) => { ready = null; throw e; });
    }
    await ready;
    return pool;
  }
  ctx.opsTables = tables;

  // ---------- money rows for one LO ----------
  async function ledger(pool, uid) {
    const mode = stripeMode();
    const loans = (await pool.query("SELECT *, to_char(funded_date,'YYYY-MM-DD') AS funded, to_char(pay_date,'YYYY-MM-DD') AS pay FROM lo_loans WHERE mode=$1 AND lo_user_id=$2 ORDER BY funded_date DESC, id DESC", [mode, uid])).rows;
    const bonuses = (await pool.query("SELECT *, to_char(pay_date,'YYYY-MM-DD') AS pay FROM lo_bonuses WHERE mode=$1 AND lo_user_id=$2 ORDER BY quarter DESC", [mode, uid])).rows;
    const adjs = (await pool.query("SELECT *, to_char(pay_date,'YYYY-MM-DD') AS pay FROM lo_adjustments WHERE mode=$1 AND lo_user_id=$2 ORDER BY pay_date DESC, id DESC", [mode, uid])).rows;
    const payouts = (await pool.query("SELECT *, to_char(pay_date,'YYYY-MM-DD') AS pay FROM lo_payouts WHERE mode=$1 AND lo_user_id=$2 ORDER BY pay_date DESC", [mode, uid])).rows;
    return { loans, bonuses, adjs, payouts };
  }
  function loanOut(l) {
    return { id: Number(l.id), loan_ref: l.loan_ref, borrower: l.borrower, amount: Number(l.loan_amount_cents), funded: l.funded, rate_bp: l.rate_bp,
      commission: Number(l.commission_cents), pay_date: l.pay, status: l.status, clawback_note: l.clawback_note };
  }
  function quarterVolume(loans, q) {
    const r = quarterRange(q);
    return loans.filter((l) => l.status !== "clawed_back" && l.funded >= r.start && l.funded <= r.end).reduce((s, l) => s + Number(l.loan_amount_cents), 0);
  }
  // Every pay date with what is in it.
  function payRuns(L) {
    const runs = new Map();
    const get = (d) => { if (!runs.has(d)) runs.set(d, { pay_date: d, items: [], total: 0 }); return runs.get(d); };
    for (const l of L.loans) if (l.status !== "clawed_back" || l.paid_at) { const r = get(l.pay); r.items.push({ kind: "loan", label: (l.loan_ref + (l.borrower ? " · " + l.borrower : "")), amount: Number(l.commission_cents) }); r.total += Number(l.commission_cents); }
    for (const b of L.bonuses) if (Number(b.bonus_cents) !== 0) { const r = get(b.pay); r.items.push({ kind: "bonus", label: b.quarter + " volume bonus (" + (b.rate_bp / 100).toFixed(2) + "%)", amount: Number(b.bonus_cents) }); r.total += Number(b.bonus_cents); }
    for (const a of L.adjs) { const r = get(a.pay); r.items.push({ kind: "adjustment", label: a.reason, amount: Number(a.amount_cents) }); r.total += Number(a.amount_cents); }
    const paid = new Map(L.payouts.map((p) => [p.pay, p]));
    return [...runs.values()].map((r) => {
      const p = paid.get(r.pay_date);
      return Object.assign(r, { status: p ? "paid" : "scheduled", paid_amount: p ? Number(p.amount_cents) : null, method: p ? p.method : null, reference: p ? p.reference : null, paid_at: p ? p.paid_at : null });
    }).sort((a, b) => (a.pay_date < b.pay_date ? 1 : -1));
  }
  function summary(L) {
    const today = todayET();
    const q = quarterOf(today), year = today.slice(0, 4);
    const vol = quarterVolume(L.loans, q);
    const runs = payRuns(L);
    const next = runs.filter((r) => r.status === "scheduled").sort((a, b) => (a.pay_date < b.pay_date ? -1 : 1))[0] || null;
    const paidYtd = L.payouts.filter((p) => p.pay.startsWith(year)).reduce((s, p) => s + Number(p.amount_cents), 0);
    const r = quarterRange(q);
    const qLoans = L.loans.filter((l) => l.funded >= r.start && l.funded <= r.end && l.status !== "clawed_back");
    const monthKey = today.slice(0, 7);
    const mLoans = L.loans.filter((l) => l.funded.startsWith(monthKey) && l.status !== "clawed_back");
    return {
      quarter: q, quarter_volume: vol, quarter_commission: qLoans.reduce((s, l) => s + Number(l.commission_cents), 0), quarter_loans: qLoans.length,
      bonus_rate_bp: bonusBp(vol), bonus_estimate: pct(vol, bonusBp(vol)), tier1: TIER1_CENTS, tier2: TIER2_CENTS,
      to_next_tier: vol >= TIER2_CENTS ? 0 : vol >= TIER1_CENTS ? TIER2_CENTS - vol : TIER1_CENTS - vol,
      bonus_pay_date: nextPaydayAfter(r.end),
      month_loans: mLoans.length, month_volume: mLoans.reduce((s, l) => s + Number(l.loan_amount_cents), 0),
      next_payout: next ? { pay_date: next.pay_date, amount: next.total, count: next.items.length } : null,
      paid_ytd: paidYtd, payouts_ytd: L.payouts.filter((p) => p.pay.startsWith(year)).length,
    };
  }

  // ---------- states ----------
  async function statesFor(pool, uid) {
    const { rows } = await pool.query("SELECT id,state,status,to_char(needed_by,'YYYY-MM-DD') AS needed_by,license_status,request_note,setup_fee_cents,monthly_fee_cents,to_char(start_date,'YYYY-MM-DD') AS start_date,requested_at,offered_at,signed_at,paid_at,decline_note FROM lo_states WHERE mode=$1 AND lo_user_id=$2 ORDER BY created_at DESC", [stripeMode(), uid]);
    const today = todayET();
    return rows.map((r) => Object.assign(r, {
      id: Number(r.id), name: US_STATES[r.state] || r.state, setup_fee_cents: r.setup_fee_cents == null ? null : Number(r.setup_fee_cents), monthly_fee_cents: r.monthly_fee_cents == null ? null : Number(r.monthly_fee_cents),
      active: r.status === "paid" && r.start_date && r.start_date <= today,
    }));
  }
  function activeStates(list) {
    const out = [{ state: "FL", name: "Florida", since: null, note: "Home state" }];
    for (const s of list) if (s.status === "paid") out.push({ state: s.state, name: s.name, since: s.start_date, note: s.active ? "Active since " + longDate(s.start_date) : "Starts " + longDate(s.start_date), monthly_fee_cents: s.monthly_fee_cents });
    return out;
  }

  // ---------- handbook ----------
  async function ackOf(pool, uid) {
    const { rows } = await pool.query("SELECT version, acked_at FROM lo_handbook_acks WHERE lo_user_id=$1 AND version=$2", [uid, HANDBOOK.version]);
    return rows[0] || null;
  }

  // ===================== LO routes =====================
  app.get("/lo-portal/hub", requireUser(async (req, res, u) => {
    const pool = await tables();
    const L = await ledger(pool, u.id);
    const states = await statesFor(pool, u.id);
    const ack = await ackOf(pool, u.id);
    const todos = [];
    if (ctx.payauthStatus && !u.demo && !(await ctx.payauthStatus(u.id))) todos.push({ kind: "payauth", label: "Complete your Payment Authorization (deposit account)", tab: "payroll", tag: "Needed" });
    if (!ack) todos.push({ kind: "handbook", label: "Acknowledge handbook version " + HANDBOOK.version, tab: "handbook", tag: "Due" });
    for (const s of states) {
      if (s.status === "offered") todos.push({ kind: "state", id: s.id, label: "Sign the " + s.name + " addendum", tab: "documents", tag: "Signature" });
      if (s.status === "signed") todos.push({ kind: "state", id: s.id, label: "Pay to activate " + s.name, tab: "documents", tag: "Payment" });
    }
    const ann = await ctx.getConfig("announcement").catch(() => null);
    res.json({ ok: true, first_name: u.first_name, summary: summary(L), loans: L.loans.slice(0, 6).map(loanOut), todos, announcement: ann ? JSON.parse(ann) : null, active_states: activeStates(states) });
  }));

  app.get("/lo-portal/commission", requireUser(async (req, res, u) => {
    const pool = await tables();
    const L = await ledger(pool, u.id);
    const quarters = [...new Set([quarterOf(todayET())].concat(L.loans.map((l) => quarterOf(l.funded))))].sort().reverse();
    const q = quarters.includes(String(req.query.quarter || "")) ? String(req.query.quarter) : quarters[0];
    const r = quarterRange(q);
    const vol = quarterVolume(L.loans, q);
    const b = L.bonuses.find((x) => x.quarter === q);
    res.json({
      ok: true, quarters, quarter: q, range: r, summary: summary(L),
      volume: vol, bonus_rate_bp: bonusBp(vol), bonus_estimate: pct(vol, bonusBp(vol)), bonus_pay_date: nextPaydayAfter(r.end),
      bonus: b ? { amount: Number(b.bonus_cents), rate_bp: b.rate_bp, pay_date: b.pay, status: b.status } : null,
      loans: L.loans.filter((l) => l.funded >= r.start && l.funded <= r.end).map(loanOut),
      adjustments: L.adjs.map((a) => ({ amount: Number(a.amount_cents), reason: a.reason, pay_date: a.pay, status: a.status })),
    });
  }));

  app.get("/lo-portal/payouts", requireUser(async (req, res, u) => {
    const pool = await tables();
    const L = await ledger(pool, u.id);
    const w9 = await pool.query("SELECT uploaded_at FROM lo_w9 WHERE lo_user_id=$1", [u.id]).catch(() => ({ rows: [] }));
    res.json({ ok: true, summary: summary(L), runs: payRuns(L), w9_on_file: !!w9.rows[0], w9_uploaded_at: w9.rows[0] ? w9.rows[0].uploaded_at : null });
  }));

  app.get("/lo-portal/handbook", requireUser(async (req, res, u) => {
    const pool = await tables();
    res.json({ ok: true, handbook: HANDBOOK, ack: await ackOf(pool, u.id) });
  }));
  app.post("/lo-portal/handbook/ack", json, requireUser(async (req, res, u) => {
    const pool = await tables();
    if (String((req.body || {}).version) !== HANDBOOK.version) throw bad("The handbook was updated. Reload the page.");
    if ((req.body || {}).read !== true) throw bad("Check the box to confirm you have read the handbook.");
    await pool.query("INSERT INTO lo_handbook_acks(lo_user_id,version,mode,signer_name,ip,ua) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING",
      [u.id, HANDBOOK.version, stripeMode(), (u.first_name + " " + u.last_name).trim(), ipOf(req), String(req.headers["user-agent"] || "").slice(0, 300)]);
    if (!u.demo) notifyOwner("LO acknowledged handbook v" + HANDBOOK.version + ": " + u.first_name + " " + u.last_name, ["Email: " + u.email]);
    res.json({ ok: true, ack: await ackOf(pool, u.id) });
  }));

  // states
  app.get("/lo-portal/states", requireUser(async (req, res, u) => {
    const pool = await tables();
    const list = await statesFor(pool, u.id);
    res.json({ ok: true, states: list, active: activeStates(list), choices: Object.entries(US_STATES).filter(([k]) => k !== "FL").map(([k, v]) => ({ code: k, name: v })) });
  }));
  app.post("/lo-portal/states/request", json, requireUser(async (req, res, u) => {
    const pool = await tables();
    const b = req.body || {};
    const st = String(b.state || "").toUpperCase();
    if (!US_STATES[st] || st === "FL") throw bad("Choose a state.");
    if (!isDate(b.needed_by)) throw bad("Enter the date you need the state.");
    const lic = ["licensed", "applying", "not_started"].includes(b.license_status) ? b.license_status : null;
    if (!lic) throw bad("Choose your license status in that state.");
    const open = await pool.query("SELECT 1 FROM lo_states WHERE mode=$1 AND lo_user_id=$2 AND state=$3 AND status IN ('requested','offered','signed','paid')", [stripeMode(), u.id, st]);
    if (open.rows[0]) throw bad("You already have a request or addendum for " + US_STATES[st] + ".");
    const { rows } = await pool.query("INSERT INTO lo_states(mode,lo_user_id,state,status,needed_by,license_status,request_note,requested_at) VALUES($1,$2,$3,'requested',$4,$5,$6,now()) RETURNING id",
      [stripeMode(), u.id, st, b.needed_by, lic, String(b.note || "").slice(0, 500) || null]);
    if (!u.demo) notifyOwner("LO requested a state: " + US_STATES[st] + " — " + u.first_name + " " + u.last_name, ["Email: " + u.email, "Needed by: " + longDate(b.needed_by), "License status: " + lic.replace("_", " "), "Note: " + (b.note || "—"), "Set the fees and start date in the admin page to send the addendum."]);
    res.json({ ok: true, id: Number(rows[0].id) });
  }));
  async function stateRow(pool, uid, id) {
    const { rows } = await pool.query("SELECT *, to_char(start_date,'YYYY-MM-DD') AS start_date FROM lo_states WHERE id=$1 AND lo_user_id=$2 AND mode=$3", [id, uid, stripeMode()]);
    if (!rows[0]) throw Object.assign(new Error("Not found."), { status: 404 });
    return rows[0];
  }
  app.get("/lo-portal/states/:id", requireUser(async (req, res, u) => {
    const pool = await tables();
    const a = await stateRow(pool, u.id, req.params.id);
    if (!["offered", "signed", "paid"].includes(a.status)) throw bad("This addendum is not ready yet.");
    a.setup_fee_cents = Number(a.setup_fee_cents); a.monthly_fee_cents = Number(a.monthly_fee_cents);
    res.json({ ok: true, status: a.status, state: a.state, name: US_STATES[a.state], setup_fee_cents: a.setup_fee_cents, monthly_fee_cents: a.monthly_fee_cents, start_date: a.start_date,
      due_today: a.setup_fee_cents + a.monthly_fee_cents, doc: addendumDoc(a, u), consent_text: ctx.consentText, profile_name: (u.first_name + " " + u.last_name).trim(), demo: !!u.demo });
  }));
  app.post("/lo-portal/states/:id/sign", bigJson, requireUser(async (req, res, u) => {
    const pool = await tables();
    const a = await stateRow(pool, u.id, req.params.id);
    if (a.status !== "offered") throw bad(a.status === "signed" || a.status === "paid" ? "This addendum is already signed." : "This addendum is not ready to sign.");
    const b = req.body || {};
    if (b.consent !== true) throw bad("Check the box to consent to sign electronically.");
    if (b.read !== true) throw bad("Confirm that you have read the addendum.");
    const sig = b.sig || {};
    const name = String(sig.name || "").trim().slice(0, 120);
    const want = (u.first_name + " " + u.last_name).trim().toLowerCase().replace(/\s+/g, " ");
    if (!name || name.toLowerCase().replace(/\s+/g, " ") !== want) throw bad("Type your full legal name exactly as it appears on your account: " + u.first_name + " " + u.last_name + ".");
    let sigImage = null;
    const method = sig.method === "drawn" ? "drawn" : "typed";
    if (method === "drawn") {
      const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(sig.image || ""));
      if (!m || m[1].length > 400000) throw bad("Draw your signature in the box.");
      sigImage = Buffer.from(m[1], "base64");
      if (sigImage.length < 400) throw bad("Draw your signature in the box.");
    }
    const now = new Date();
    a._sigText = method === "drawn" ? "(signature drawn below)" : "/s/ " + name;
    a._sigDate = now.toLocaleDateString("en-US", { timeZone: "America/New_York", year: "numeric", month: "long", day: "numeric" });
    const doc = addendumDoc(a, u);
    const textHash = crypto.createHash("sha256").update(JSON.stringify(doc.blocks)).digest("hex");
    const ip = ipOf(req), ua = String(req.headers["user-agent"] || "").slice(0, 300);
    const pdf = await buildSignedPdf(doc, { name, email: u.email, sigMethod: method, sigImage, sigText: a._sigText, signedAt: now, consentAt: now, ip, ua, textHash, version: ADDENDUM_VERSION });
    const r = await pool.query("UPDATE lo_states SET status='signed', signed_at=$3, signer_name=$4, sig_method=$5, ip=$6, ua=$7, text_sha256=$8, pdf=$9, updated_at=now() WHERE id=$1 AND lo_user_id=$2 AND status='offered'",
      [a.id, u.id, now, name, method, ip, ua, textHash, pdf]);
    if (!r.rowCount) throw bad("This addendum changed. Reload the page.");
    if (!u.demo) notifyOwner("LO signed the " + US_STATES[a.state] + " addendum: " + u.first_name + " " + u.last_name, ["Email: " + u.email, "Setup fee: " + usd(a.setup_fee_cents), "Monthly: " + usd(a.monthly_fee_cents), "Start date: " + longDate(a.start_date), "Next: LO pays the state setup fee + first monthly fee."]);
    res.json({ ok: true });
  }));
  app.get("/lo-portal/states/:id/pdf", requireUser(async (req, res, u) => {
    const pool = await tables();
    const a = await stateRow(pool, u.id, req.params.id);
    if (!a.pdf) return res.status(404).json({ ok: false, error: "not signed yet" });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'inline; filename="Exhibit D ' + (US_STATES[a.state] || a.state) + ' (signed).pdf"');
    res.send(a.pdf);
  }));

  // State payment: embedded Checkout (payment mode) for setup fee + first state monthly fee.
  async function stateProduct() {
    const key = "state_product_" + stripeMode();
    let id = await ctx.getConfig(key);
    if (id) return id;
    const p = await stripe("POST", "/products", { name: "TTHL Additional State Fee", description: "Monthly fee for an additional state under an Exhibit D addendum", metadata: { lo_kind: "state" } });
    await ctx.setConfig(key, p.id);
    return p.id;
  }
  app.post("/lo-portal/states/:id/checkout", requireUser(async (req, res, u) => {
    const pool = await tables();
    const a = await stateRow(pool, u.id, req.params.id);
    if (u.demo) throw bad("Demo accounts do not take payment.");
    if (a.status !== "signed") throw bad(a.status === "paid" ? "This state is already paid." : "Sign the addendum first.");
    if (!u.stripe_customer_id || !u.subscription_id) throw bad("Your platform subscription must be active before adding a state.");
    const st = US_STATES[a.state];
    const ret = new URL(ctx.portalUrl());
    ret.searchParams.set("statepay", "{CHECKOUT_SESSION_ID}");
    const lines = [{ quantity: 1, price_data: { currency: "usd", unit_amount: Number(a.setup_fee_cents), product_data: { name: st + " state setup fee (one time)" } } }];
    if (Number(a.monthly_fee_cents) > 0) lines.push({ quantity: 1, price_data: { currency: "usd", unit_amount: Number(a.monthly_fee_cents), product_data: { name: st + " additional monthly fee — first month" } } });
    const s = await stripe("POST", "/checkout/sessions", {
      ui_mode: "embedded", mode: "payment", customer: u.stripe_customer_id,
      return_url: ret.toString().replace("%7BCHECKOUT_SESSION_ID%7D", "{CHECKOUT_SESSION_ID}"),
      client_reference_id: String(u.id), metadata: { lo_user_id: String(u.id), lo_kind: "state", lo_state_id: String(a.id) },
      line_items: lines,
      payment_intent_data: { setup_future_usage: "off_session", metadata: { lo_user_id: String(u.id), lo_kind: "state", lo_state_id: String(a.id) } },
      invoice_creation: { enabled: true, invoice_data: { metadata: { lo_user_id: String(u.id), lo_state_id: String(a.id) } } },
    });
    await pool.query("UPDATE lo_states SET checkout_session_id=$2, updated_at=now() WHERE id=$1", [a.id, s.id]);
    res.json({ ok: true, clientSecret: s.client_secret });
  }));
  // Called from finishCheckoutSession (return page + webhook). Idempotent.
  ctx.onStateSession = async (s) => {
    if (!s.metadata || s.metadata.lo_kind !== "state" || s.payment_status !== "paid") return;
    await markStatePaid(s.metadata.lo_state_id, s.metadata.lo_user_id, s.id);
  };
  async function markStatePaid(stateId, userId, ref) {
    const pool = await tables();
    const { rows } = await pool.query("SELECT s.*, to_char(s.start_date,'YYYY-MM-DD') AS sd, u.subscription_id, u.first_name, u.last_name, u.email FROM lo_states s JOIN lo_users u ON u.id=s.lo_user_id WHERE s.id=$1 AND s.lo_user_id=$2", [stateId, userId]);
    const a = rows[0];
    if (!a || a.status === "paid") return;
    const claim = await pool.query("UPDATE lo_states SET status='paid', paid_at=now(), checkout_session_id=$2, updated_at=now() WHERE id=$1 AND status='signed' RETURNING id", [a.id, ref]);
    if (!claim.rowCount) return;
    if (Number(a.monthly_fee_cents) > 0 && a.subscription_id) {
      try {
        const item = await stripe("POST", "/subscription_items", {
          subscription: a.subscription_id, quantity: 1, proration_behavior: "none",
          price_data: { currency: "usd", product: await stateProduct(), unit_amount: Number(a.monthly_fee_cents), recurring: { interval: "month" } },
          metadata: { lo_state_id: String(a.id), state: a.state },
        }, "lo-state-item-" + a.id);
        await pool.query("UPDATE lo_states SET sub_item_id=$2 WHERE id=$1", [a.id, item.id]);
      } catch (e) {
        log("state sub item failed", a.id, e.message);
        notifyOwner("ACTION NEEDED: state monthly fee not added to subscription — " + a.first_name + " " + a.last_name, ["State: " + (US_STATES[a.state] || a.state), "Error: " + e.message, "The state setup fee and first month were paid. Add the monthly fee to the subscription in Stripe."]);
      }
    }
    notifyOwner("LO paid for " + (US_STATES[a.state] || a.state) + ": " + a.first_name + " " + a.last_name, ["Email: " + a.email, "Paid today: " + usd(Number(a.setup_fee_cents) + Number(a.monthly_fee_cents)), "Monthly from next 1st: " + usd(a.monthly_fee_cents), "Start date: " + longDate(a.sd)]);
  }
  // Pay the state setup fee + first state monthly fee with a card already saved in Stripe (charged as one invoice).
  const paying = new Set();
  app.post("/lo-portal/states/:id/pay-saved", json, requireUser(async (req, res, u) => {
    const pool = await tables();
    const a = await stateRow(pool, u.id, req.params.id);
    if (u.demo) throw bad("Demo accounts do not take payment.");
    if (a.status !== "signed") throw bad(a.status === "paid" ? "This state is already paid." : "Sign the addendum first.");
    if (!u.stripe_customer_id || !u.subscription_id) throw bad("Your platform subscription must be active before adding a state.");
    const pmId = String((req.body || {}).payment_method || "");
    const pm = await stripe("GET", "/payment_methods/" + encodeURIComponent(pmId), {}).catch(() => null);
    if (!pm || pm.customer !== u.stripe_customer_id || pm.type !== "card") throw bad("Choose one of your saved cards.");
    if (paying.has(String(a.id))) throw bad("This payment is already being processed.");
    paying.add(String(a.id));
    const st = US_STATES[a.state];
    let inv = null;
    try {
      inv = await stripe("POST", "/invoices", { customer: u.stripe_customer_id, collection_method: "charge_automatically", auto_advance: "false", pending_invoice_items_behavior: "exclude",
        description: st + " additional state (Exhibit D)", metadata: { lo_user_id: String(u.id), lo_kind: "state", lo_state_id: String(a.id) } }, "lo-state-inv-" + a.id + "-" + Date.now());
      await stripe("POST", "/invoiceitems", { customer: u.stripe_customer_id, invoice: inv.id, amount: Number(a.setup_fee_cents), currency: "usd", description: st + " state setup fee (one time)" });
      if (Number(a.monthly_fee_cents) > 0) await stripe("POST", "/invoiceitems", { customer: u.stripe_customer_id, invoice: inv.id, amount: Number(a.monthly_fee_cents), currency: "usd", description: st + " additional monthly fee — first month" });
      await stripe("POST", "/invoices/" + inv.id + "/finalize", { auto_advance: "false" });
      const paid = await stripe("POST", "/invoices/" + inv.id + "/pay", { payment_method: pmId });
      if (paid.status !== "paid") throw bad("The card was not charged. Try another card.");
      await markStatePaid(a.id, u.id, inv.id);
      res.json({ ok: true });
    } catch (e) {
      if (inv && inv.id) await stripe("POST", "/invoices/" + inv.id + "/void", {}).catch(() => {});
      log("state saved-card payment failed", a.id, e.message);
      const msg = /authenticat/i.test(e.message) ? "Your bank needs to confirm this payment. Use \"Pay with a different card\" and enter the card there." : (e.status === 400 && e.stripe ? "The card was declined: " + e.message : e.message);
      throw Object.assign(new Error(msg), { status: 400 });
    } finally { paying.delete(String(a.id)); }
  }));
  app.post("/lo-portal/states/complete", json, requireUser(async (req, res, u) => {
    const s = await stripe("GET", "/checkout/sessions/" + encodeURIComponent(String((req.body || {}).session_id || "")), {});
    if (!s.metadata || String(s.metadata.lo_user_id) !== String(u.id) || s.metadata.lo_kind !== "state") throw bad("Session does not belong to this account.");
    await ctx.onStateSession(s);
    res.json({ ok: true, paid: s.payment_status === "paid" });
  }));

  // uploads
  app.get("/lo-portal/uploads", requireUser(async (req, res, u) => {
    const pool = await tables();
    const { rows } = await pool.query("SELECT id, filename, note, uploaded_at FROM lo_uploads WHERE lo_user_id=$1 AND mode=$2 ORDER BY uploaded_at DESC", [u.id, stripeMode()]);
    res.json({ ok: true, uploads: rows.map((r) => Object.assign(r, { id: Number(r.id) })) });
  }));
  app.post("/lo-portal/uploads", bigJson, requireUser(async (req, res, u) => {
    const pool = await tables();
    const b = req.body || {};
    const data = Buffer.from(String(b.data || ""), "base64");
    if (data.length < 100 || data.length > 4 * 1024 * 1024 || data.slice(0, 5).toString("latin1") !== "%PDF-") throw bad("Upload a PDF of 4 MB or less.");
    const n = await pool.query("SELECT count(*)::int AS n FROM lo_uploads WHERE lo_user_id=$1", [u.id]);
    if (n.rows[0].n >= 50) throw bad("Upload limit reached. Contact Turtur Home Loans.");
    await pool.query("INSERT INTO lo_uploads(mode,lo_user_id,filename,note,data,ip) VALUES($1,$2,$3,$4,$5,$6)", [stripeMode(), u.id, String(b.filename || "document.pdf").slice(0, 120), String(b.note || "").slice(0, 200) || null, data, ipOf(req)]);
    if (!u.demo) notifyOwner("LO uploaded a document: " + u.first_name + " " + u.last_name, ["Email: " + u.email, "File: " + String(b.filename || ""), "Note: " + (b.note || "—")]);
    res.json({ ok: true });
  }));
  app.get("/lo-portal/uploads/:id", requireUser(async (req, res, u) => {
    const pool = await tables();
    const { rows } = await pool.query("SELECT filename, data FROM lo_uploads WHERE id=$1 AND lo_user_id=$2", [req.params.id, u.id]);
    if (!rows[0]) return res.status(404).json({ ok: false, error: "not found" });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'inline; filename="' + rows[0].filename.replace(/[^A-Za-z0-9 ._-]/g, "") + '"');
    res.send(rows[0].data);
  }));

  // ===================== ADMIN =====================
  async function userBy(pool, b) {
    const mode = stripeMode();
    let r;
    if (b.lo_user_id) r = await pool.query("SELECT * FROM lo_users WHERE id=$1 AND mode=$2", [b.lo_user_id, mode]);
    else if (b.lo_email) r = await pool.query("SELECT * FROM lo_users WHERE email=$1 AND mode=$2", [String(b.lo_email).trim().toLowerCase(), mode]);
    else if (b.lo_nmls) r = await pool.query("SELECT * FROM lo_users WHERE nmls_id=$1 AND mode=$2", [String(b.lo_nmls).trim(), mode]);
    if (!r || !r.rows[0]) throw bad("Loan officer not found.");
    if (r.rows.length > 1) throw bad("More than one loan officer matches. Use the loan officer's account.");
    return r.rows[0];
  }
  const cents = (v) => { const n = Math.round(Number(String(v == null ? "" : v).replace(/[$,\s]/g, "")) * 100); return Number.isFinite(n) ? n : NaN; };
  function normDate(v) { // accepts YYYY-MM-DD or M/D/YYYY
    const s = String(v || "").trim();
    if (isDate(s)) return s;
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    if (m) { const d = ymd(Number(m[3]), Number(m[1]), Number(m[2])); if (isDate(d)) return d; }
    return null;
  }
  // Recalculate a quarter's bonus after a loan change (only if that bonus was already calculated).
  async function recalcBonus(pool, uid, q, reason) {
    const mode = stripeMode();
    const b = (await pool.query("SELECT *, to_char(pay_date,'YYYY-MM-DD') AS pay FROM lo_bonuses WHERE mode=$1 AND lo_user_id=$2 AND quarter=$3", [mode, uid, q])).rows[0];
    if (!b) return null;
    const L = await ledger(pool, uid);
    const vol = quarterVolume(L.loans, q), bp = bonusBp(vol), amt = pct(vol, bp);
    const diff = amt - Number(b.bonus_cents);
    if (diff === 0) return { changed: false };
    const paidRun = L.payouts.find((p) => p.pay === b.pay);
    if (!paidRun) {
      await pool.query("UPDATE lo_bonuses SET volume_cents=$2, rate_bp=$3, bonus_cents=$4, updated_at=now() WHERE id=$1", [b.id, vol, bp, amt]);
    } else {
      await pool.query("INSERT INTO lo_adjustments(mode,lo_user_id,amount_cents,reason,pay_date) VALUES($1,$2,$3,$4,$5)", [mode, uid, diff, q + " bonus recalculated (" + reason + ")", nextPaydayAfter(todayET())]);
    }
    return { changed: true, diff };
  }

  app.get("/lo-portal/admin/:code/ops", adminWrap(async (req, res) => {
    const pool = await tables();
    const mode = stripeMode();
    const users = (await pool.query("SELECT id, first_name, last_name, email, nmls_id, demo FROM lo_users WHERE mode=$1 ORDER BY first_name, last_name", [mode])).rows;
    const loans = (await pool.query("SELECT l.*, to_char(l.funded_date,'YYYY-MM-DD') AS funded, to_char(l.pay_date,'YYYY-MM-DD') AS pay, u.first_name || ' ' || u.last_name AS lo_name FROM lo_loans l JOIN lo_users u ON u.id=l.lo_user_id WHERE l.mode=$1 ORDER BY l.funded_date DESC, l.id DESC LIMIT 300", [mode])).rows;
    const states = (await pool.query("SELECT s.id,s.lo_user_id,s.state,s.status,to_char(s.needed_by,'YYYY-MM-DD') AS needed_by,s.license_status,s.request_note,s.setup_fee_cents,s.monthly_fee_cents,to_char(s.start_date,'YYYY-MM-DD') AS start_date,s.requested_at,s.offered_at,s.signed_at,s.paid_at,s.sub_item_id, u.first_name || ' ' || u.last_name AS lo_name FROM lo_states s JOIN lo_users u ON u.id=s.lo_user_id WHERE s.mode=$1 ORDER BY s.created_at DESC", [mode])).rows;
    const acks = (await pool.query("SELECT lo_user_id, version, acked_at FROM lo_handbook_acks WHERE mode=$1", [mode])).rows;
    const runs = [];
    for (const u of users) {
      const L = await ledger(pool, u.id);
      for (const r of payRuns(L)) runs.push(Object.assign({ lo_user_id: Number(u.id), lo_name: u.first_name + " " + u.last_name }, r));
    }
    runs.sort((a, b) => (a.pay_date < b.pay_date ? 1 : -1));
    const ann = await ctx.getConfig("announcement").catch(() => null);
    res.json({ ok: true, mode, today: todayET(), handbook_version: HANDBOOK.version, users, loans, states: states.map((s) => Object.assign(s, { name: US_STATES[s.state] || s.state })), acks, runs, announcement: ann ? JSON.parse(ann) : null, state_choices: US_STATES });
  }));

  // Add a funded loan. Body: lo_user_id | lo_email | lo_nmls, loan_ref, borrower?, loan_amount, funded_date, note?
  app.post("/lo-portal/admin/:code/loans", json, adminWrap(async (req, res) => {
    const pool = await tables();
    const b = req.body || {};
    const u = await userBy(pool, b);
    const ref = String(b.loan_ref || "").trim().slice(0, 60);
    if (!ref) throw bad("Enter the loan number.");
    const amt = cents(b.loan_amount);
    if (!(amt > 0) || amt > 1000000000000) throw bad("Enter the funded loan amount.");
    const funded = normDate(b.funded_date);
    if (!funded) throw bad("Enter the funded date.");
    if (funded > todayET()) throw bad("The funded date is in the future.");
    const comm = pct(amt, BASE_BP), pay = payDateFor(funded);
    const ins = await pool.query(
      "INSERT INTO lo_loans(mode,lo_user_id,loan_ref,borrower,loan_amount_cents,funded_date,rate_bp,commission_cents,pay_date,note,source) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (mode, lo_user_id, loan_ref) DO NOTHING RETURNING id",
      [stripeMode(), u.id, ref, String(b.borrower || "").trim().slice(0, 60) || null, amt, funded, BASE_BP, comm, pay, String(b.note || "").slice(0, 300) || null, b.source === "zapier" ? "zapier" : "admin"]
    );
    if (!ins.rows[0]) return res.json({ ok: true, duplicate: true });
    await recalcBonus(pool, u.id, quarterOf(funded), "loan " + ref + " added");
    res.json({ ok: true, id: Number(ins.rows[0].id), commission_cents: comm, pay_date: pay });
  }));
  app.post("/lo-portal/admin/:code/loans/:id/delete", adminWrap(async (req, res) => {
    const pool = await tables();
    const l = (await pool.query("SELECT *, to_char(funded_date,'YYYY-MM-DD') AS funded, to_char(pay_date,'YYYY-MM-DD') AS pay FROM lo_loans WHERE id=$1 AND mode=$2", [req.params.id, stripeMode()])).rows[0];
    if (!l) throw bad("Not found.");
    const paid = await pool.query("SELECT 1 FROM lo_payouts WHERE mode=$1 AND lo_user_id=$2 AND pay_date=$3", [stripeMode(), l.lo_user_id, l.pay]);
    if (paid.rows[0]) throw bad("This loan is in a payout already marked paid. Use Clawback instead.");
    await pool.query("DELETE FROM lo_loans WHERE id=$1", [l.id]);
    await recalcBonus(pool, l.lo_user_id, quarterOf(l.funded), "loan " + l.loan_ref + " removed");
    res.json({ ok: true });
  }));
  app.post("/lo-portal/admin/:code/loans/:id/clawback", json, adminWrap(async (req, res) => {
    const pool = await tables();
    const l = (await pool.query("SELECT *, to_char(funded_date,'YYYY-MM-DD') AS funded, to_char(pay_date,'YYYY-MM-DD') AS pay FROM lo_loans WHERE id=$1 AND mode=$2", [req.params.id, stripeMode()])).rows[0];
    if (!l) throw bad("Not found.");
    if (l.status === "clawed_back") throw bad("Already clawed back.");
    const note = String((req.body || {}).note || "").slice(0, 300) || "Lender clawback";
    const paid = (await pool.query("SELECT 1 FROM lo_payouts WHERE mode=$1 AND lo_user_id=$2 AND pay_date=$3", [stripeMode(), l.lo_user_id, l.pay])).rows[0];
    if (paid) {
      await pool.query("INSERT INTO lo_adjustments(mode,lo_user_id,amount_cents,reason,loan_id,pay_date) VALUES($1,$2,$3,$4,$5,$6)",
        [stripeMode(), l.lo_user_id, -Number(l.commission_cents), "Clawback: " + l.loan_ref + " (" + note + ")", l.id, nextPaydayAfter(todayET())]);
      await pool.query("UPDATE lo_loans SET status='clawed_back', clawback_at=now(), clawback_note=$2, paid_at=COALESCE(paid_at, now()) WHERE id=$1", [l.id, note]);
    } else {
      await pool.query("UPDATE lo_loans SET status='clawed_back', clawback_at=now(), clawback_note=$2 WHERE id=$1", [l.id, note]);
    }
    await recalcBonus(pool, l.lo_user_id, quarterOf(l.funded), "clawback " + l.loan_ref);
    const u = (await pool.query("SELECT first_name,last_name FROM lo_users WHERE id=$1", [l.lo_user_id])).rows[0];
    notifyOwner("Clawback recorded: " + l.loan_ref + " — " + (u ? u.first_name + " " + u.last_name : ""), ["Commission reversed: " + usd(l.commission_cents), paid ? "Already paid: deducted from the next payout." : "Not yet paid: removed from its payout.", "Note: " + note]);
    res.json({ ok: true, deducted_from_next: !!paid });
  }));
  // Calculate bonuses for a finished quarter (all LOs). Re-running updates unpaid bonuses.
  app.post("/lo-portal/admin/:code/bonuses/calc", json, adminWrap(async (req, res) => {
    const pool = await tables();
    const q = String((req.body || {}).quarter || "");
    if (!/^\d{4}-Q[1-4]$/.test(q)) throw bad("Pick a quarter.");
    const r = quarterRange(q);
    if (r.end >= todayET()) throw bad(q + " has not ended yet.");
    const users = (await pool.query("SELECT id FROM lo_users WHERE mode=$1", [stripeMode()])).rows;
    const out = [];
    for (const u of users) {
      const L = await ledger(pool, u.id);
      const vol = quarterVolume(L.loans, q), bp = bonusBp(vol), amt = pct(vol, bp);
      const existing = L.bonuses.find((x) => x.quarter === q);
      if (existing) { out.push({ lo_user_id: Number(u.id), skipped: "already calculated", amount: Number(existing.bonus_cents) }); continue; }
      if (!bp) continue;
      await pool.query("INSERT INTO lo_bonuses(mode,lo_user_id,quarter,volume_cents,rate_bp,bonus_cents,pay_date) VALUES($1,$2,$3,$4,$5,$6,$7)", [stripeMode(), u.id, q, vol, bp, amt, nextPaydayAfter(r.end)]);
      out.push({ lo_user_id: Number(u.id), volume: vol, rate_bp: bp, amount: amt, pay_date: nextPaydayAfter(r.end) });
    }
    res.json({ ok: true, quarter: q, results: out });
  }));
  // Mark one LO's pay date as paid (records the amount THLB paid outside the portal).
  app.post("/lo-portal/admin/:code/payouts/mark-paid", json, adminWrap(async (req, res) => {
    const pool = await tables();
    const b = req.body || {};
    const pay = normDate(b.pay_date);
    if (!pay) throw bad("Pick the pay date.");
    const L = await ledger(pool, b.lo_user_id);
    const run = payRuns(L).find((r) => r.pay_date === pay);
    if (!run) throw bad("Nothing is scheduled for that pay date.");
    if (run.status === "paid") throw bad("Already marked paid.");
    await pool.query("INSERT INTO lo_payouts(mode,lo_user_id,pay_date,amount_cents,method,reference) VALUES($1,$2,$3,$4,$5,$6)", [stripeMode(), b.lo_user_id, pay, run.total, String(b.method || "Direct deposit").slice(0, 60), String(b.reference || "").slice(0, 80) || null]);
    await pool.query("UPDATE lo_loans SET status=CASE WHEN status='clawed_back' THEN status ELSE 'paid' END, paid_at=COALESCE(paid_at, now()) WHERE mode=$1 AND lo_user_id=$2 AND pay_date=$3", [stripeMode(), b.lo_user_id, pay]);
    await pool.query("UPDATE lo_bonuses SET status='paid', paid_at=now() WHERE mode=$1 AND lo_user_id=$2 AND pay_date=$3", [stripeMode(), b.lo_user_id, pay]);
    await pool.query("UPDATE lo_adjustments SET status='paid', paid_at=now() WHERE mode=$1 AND lo_user_id=$2 AND pay_date=$3", [stripeMode(), b.lo_user_id, pay]);
    res.json({ ok: true, amount_cents: run.total });
  }));
  // States: THLB creates or answers a request with fees + start date (sends the addendum to the LO).
  app.post("/lo-portal/admin/:code/states/offer", json, adminWrap(async (req, res) => {
    const pool = await tables();
    const b = req.body || {};
    const setup = cents(b.setup_fee), monthly = cents(b.monthly_fee);
    if (!(setup >= 0) || !(monthly >= 0) || setup + monthly <= 0) throw bad("Enter the state setup fee and the monthly fee.");
    if (setup + monthly < 50) throw bad("Stripe needs at least $0.50 due today.");
    if (!isDate(b.start_date)) throw bad("Enter the start date.");
    let id = b.id ? Number(b.id) : null;
    if (id) {
      const r = await pool.query("UPDATE lo_states SET status='offered', setup_fee_cents=$2, monthly_fee_cents=$3, start_date=$4, offered_at=now(), updated_at=now() WHERE id=$1 AND mode=$5 AND status IN ('requested','offered') RETURNING lo_user_id, state", [id, setup, monthly, b.start_date, stripeMode()]);
      if (!r.rows[0]) throw bad("This request can no longer be changed.");
    } else {
      const u = await userBy(pool, b);
      const st = String(b.state || "").toUpperCase();
      if (!US_STATES[st] || st === "FL") throw bad("Choose a state.");
      const r = await pool.query("INSERT INTO lo_states(mode,lo_user_id,state,status,setup_fee_cents,monthly_fee_cents,start_date,offered_at) VALUES($1,$2,$3,'offered',$4,$5,$6,now()) RETURNING id", [stripeMode(), u.id, st, setup, monthly, b.start_date]);
      id = Number(r.rows[0].id);
    }
    const row = (await pool.query("SELECT s.state, u.email, u.first_name, u.demo FROM lo_states s JOIN lo_users u ON u.id=s.lo_user_id WHERE s.id=$1", [id])).rows[0];
    let emailed = false;
    if (row && !row.demo && ctx.sendMail && ctx.mailConfigured()) {
      emailed = await ctx.sendMail(row.email, "Your " + (US_STATES[row.state] || row.state) + " addendum is ready to sign",
        "<div style='font-family:Arial,sans-serif;font-size:14px'><p>Hi " + String(row.first_name || "").replace(/[<>&]/g, "") + ",</p><p>Your Additional State Addendum for " + (US_STATES[row.state] || row.state) + " is ready. Log in to the LO portal, open Documents, and review and sign it. Payment of the state setup fee and first monthly fee follows the signature.</p><p><a href='" + ctx.portalUrl() + "'>Open the LO portal</a></p><p>Turtur Home Loans</p></div>").then(() => true).catch((e) => { log("offer mail", e.message); return false; });
    }
    res.json({ ok: true, id, emailed });
  }));
  app.post("/lo-portal/admin/:code/states/:id/decline", json, adminWrap(async (req, res) => {
    const pool = await tables();
    const r = await pool.query("UPDATE lo_states SET status='declined', declined_at=now(), decline_note=$2, updated_at=now() WHERE id=$1 AND mode=$3 AND status IN ('requested','offered') RETURNING id", [req.params.id, String((req.body || {}).note || "").slice(0, 300) || null, stripeMode()]);
    if (!r.rowCount) throw bad("Only open requests or unsigned offers can be declined.");
    res.json({ ok: true });
  }));
  app.get("/lo-portal/admin/:code/states/:id.pdf", adminWrap(async (req, res) => {
    const pool = await tables();
    const { rows } = await pool.query("SELECT state, pdf FROM lo_states WHERE id=$1", [req.params.id]);
    if (!rows[0] || !rows[0].pdf) return res.status(404).json({ ok: false, error: "not signed" });
    res.setHeader("Content-Type", "application/pdf");
    res.send(rows[0].pdf);
  }));
  app.get("/lo-portal/admin/:code/users/:id/uploads", adminWrap(async (req, res) => {
    const pool = await tables();
    const { rows } = await pool.query("SELECT id, filename, note, uploaded_at FROM lo_uploads WHERE lo_user_id=$1 ORDER BY uploaded_at DESC", [req.params.id]);
    res.json({ ok: true, uploads: rows });
  }));
  app.get("/lo-portal/admin/:code/uploads/:id.pdf", adminWrap(async (req, res) => {
    const pool = await tables();
    const { rows } = await pool.query("SELECT data FROM lo_uploads WHERE id=$1", [req.params.id]);
    if (!rows[0]) return res.status(404).json({ ok: false, error: "not found" });
    res.setHeader("Content-Type", "application/pdf");
    res.send(rows[0].data);
  }));
  app.post("/lo-portal/admin/:code/announcement", json, adminWrap(async (req, res) => {
    const b = req.body || {};
    const title = String(b.title || "").trim().slice(0, 120), text = String(b.text || "").trim().slice(0, 1500);
    await ctx.setConfig("announcement", JSON.stringify(title || text ? { title, text, posted_at: new Date().toISOString() } : null));
    res.json({ ok: true });
  }));

  log("LO ops mounted (commission, payouts, handbook v" + HANDBOOK.version + ", states, uploads)");
}
