// =========================
// LO PORTAL — THLB countersignature (built 2026-12-07)
// After an LO signs, documents that carry a THLB signature block wait in the admin page under
// "Waiting for your signature". The admin opens the LO-signed PDF and signs it. A countersignature
// page is appended to the LO's signed PDF (the LO's pages are left unchanged); the original is kept.
// =========================
import crypto from "crypto";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const THLB_KEYS = ["03", "04", "05", "06", "09"]; // documents with a THLB signature block
const THLB = { company: "Turtur Home Loans LLC", name: "Didier Latortue", title: "Principal Loan Originator", nmls: "1649918", companyNmls: "2836215" };

async function appendCountersign(pdfBytes, meta) {
  const pdf = await PDFDocument.load(pdfBytes);
  const reg = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold), it = await pdf.embedFont(StandardFonts.HelveticaOblique);
  const page = pdf.addPage([612, 792]);
  let y = 738;
  const line = (t, f, s, gap) => { page.drawText(String(t), { x: 54, y, size: s || 10, font: f || reg, color: rgb(0.1, 0.1, 0.1) }); y -= gap || 16; };
  line("Countersignature — " + THLB.company, bold, 14, 26);
  line("Document: " + meta.title, reg, 10);
  line("Signed by the loan originator: " + meta.loName + " on " + meta.loSignedAt, reg, 10, 26);
  line("TURTUR HOME LOANS LLC — By: " + THLB.name + ", " + THLB.title, bold, 11, 20);
  if (meta.sigImage) {
    try { const img = await pdf.embedPng(meta.sigImage); const d = img.scale(Math.min(200 / img.width, 60 / img.height)); page.drawImage(img, { x: 54, y: y - d.height + 10, width: d.width, height: d.height }); y -= d.height + 4; } catch (e) { /* typed fallback below */ }
  }
  line("Signature: " + (meta.sigImage ? "(signature drawn above)" : "/s/ " + meta.signer) + "    Date: " + meta.date, reg, 11);
  line("Printed name: " + THLB.name + "    NMLS #: " + THLB.nmls + "    Company NMLS #: " + THLB.companyNmls, reg, 11, 30);
  line("Electronic signature record", bold, 11, 18);
  for (const [k, v] of [["Signer", meta.signer + " (THLB admin login, two-factor verified)"], ["Signed", meta.stamp], ["IP address", meta.ip || "unknown"], ["Browser", String(meta.ua || "unknown").slice(0, 95)],
    ["SHA-256 of the loan originator's signed PDF", meta.loPdfHash], ["Signed through", "Turtur Home Loans LO portal admin, E-SIGN Act / Fla. Stat. 668.50"]]) {
    line(k, bold, 9, 12); line(v, reg, 9, 16);
  }
  const pages = pdf.getPages();
  page.drawText("Turtur Home Loans - " + meta.title + " - countersigned electronically - page " + pages.length + " of " + pages.length, { x: 54, y: 28, size: 7.5, font: it, color: rgb(0.4, 0.4, 0.4) });
  return Buffer.from(await pdf.save());
}

export function mountCountersign(ctx) {
  const { app, db, adminWrap, bigJson, log, stripeMode } = ctx;
  const bad = (m) => Object.assign(new Error(m), { status: 400 });
  const ipOf = (req) => String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  let ready = null;
  async function tables() {
    const pool = await db();
    if (!ready) {
      ready = (async () => {
        await ctx.docsStatus(-1); // creates lo_signatures / lo_w9
        await ctx.opsTables();     // creates lo_states
        for (const t of ["lo_signatures", "lo_states"]) {
          for (const col of ["thlb_signed_at TIMESTAMPTZ", "thlb_signer TEXT", "thlb_sig_method TEXT", "thlb_ip TEXT", "thlb_ua TEXT", "pdf_lo BYTEA"]) {
            await pool.query("ALTER TABLE " + t + " ADD COLUMN IF NOT EXISTS " + col);
          }
        }
      })().catch((e) => { ready = null; throw e; });
    }
    await ready;
    return pool;
  }
  async function pending(pool) {
    const docs = (await pool.query(`SELECT s.id, s.doc_key, s.doc_title, s.signed_at, s.lo_user_id, u.first_name || ' ' || u.last_name AS lo_name, u.demo
      FROM lo_signatures s JOIN lo_users u ON u.id=s.lo_user_id WHERE s.mode=$1 AND s.doc_key = ANY($2) AND s.thlb_signed_at IS NULL ORDER BY s.signed_at, s.doc_key`, [stripeMode(), THLB_KEYS])).rows;
    const states = (await pool.query(`SELECT s.id, s.state, s.signed_at, s.lo_user_id, u.first_name || ' ' || u.last_name AS lo_name, u.demo
      FROM lo_states s JOIN lo_users u ON u.id=s.lo_user_id WHERE s.mode=$1 AND s.status IN ('signed','paid') AND s.pdf IS NOT NULL AND s.thlb_signed_at IS NULL ORDER BY s.signed_at`, [stripeMode()])).rows;
    return docs.map((d) => ({ kind: "doc", id: Number(d.id), title: d.doc_title, lo_name: d.lo_name, lo_user_id: Number(d.lo_user_id), signed_at: d.signed_at, demo: d.demo }))
      .concat(states.map((s) => ({ kind: "state", id: Number(s.id), title: "Exhibit D — Additional State Addendum (" + s.state + ")", lo_name: s.lo_name, lo_user_id: Number(s.lo_user_id), signed_at: s.signed_at, demo: s.demo })));
  }
  ctx.countersignPending = async () => (await pending(await tables())).length;

  app.get("/lo-portal/admin/:code/countersign", adminWrap(async (req, res) => {
    const pool = await tables();
    const done = (await pool.query(`SELECT s.doc_title AS title, s.thlb_signed_at, u.first_name || ' ' || u.last_name AS lo_name FROM lo_signatures s JOIN lo_users u ON u.id=s.lo_user_id WHERE s.mode=$1 AND s.thlb_signed_at IS NOT NULL
      UNION ALL SELECT 'Exhibit D (' || s.state || ')', s.thlb_signed_at, u.first_name || ' ' || u.last_name FROM lo_states s JOIN lo_users u ON u.id=s.lo_user_id WHERE s.mode=$1 AND s.thlb_signed_at IS NOT NULL
      ORDER BY 2 DESC LIMIT 30`, [stripeMode()])).rows;
    res.json({ ok: true, pending: await pending(pool), done });
  }));
  app.get("/lo-portal/admin/:code/countersign/:kind/:id.pdf", adminWrap(async (req, res) => {
    const pool = await tables();
    const t = req.params.kind === "state" ? "lo_states" : req.params.kind === "doc" ? "lo_signatures" : null;
    if (!t) return res.status(404).json({ ok: false });
    const r = (await pool.query("SELECT pdf FROM " + t + " WHERE id=$1", [req.params.id])).rows[0];
    if (!r || !r.pdf) return res.status(404).json({ ok: false, error: "not found" });
    res.setHeader("Content-Type", "application/pdf");
    res.send(r.pdf);
  }));
  app.post("/lo-portal/admin/:code/countersign", bigJson, adminWrap(async (req, res) => {
    if (req.params.code !== "session") throw bad("Sign from your admin login at myemployeeportal.turturhomeloans.com.");
    const pool = await tables();
    const b = req.body || {};
    if (b.consent !== true) throw bad("Check the box to sign electronically.");
    const items = Array.isArray(b.items) ? b.items.slice(0, 50) : [];
    if (!items.length) throw bad("Choose at least one document.");
    const signer = String(b.name || "").trim();
    if (signer.toLowerCase().replace(/\s+/g, " ") !== THLB.name.toLowerCase()) throw bad("Type your full name exactly: " + THLB.name + ".");
    let sigImage = null;
    if (b.method === "drawn") {
      const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ""));
      if (!m || m[1].length > 400000) throw bad("Draw your signature in the box.");
      sigImage = Buffer.from(m[1], "base64");
      if (sigImage.length < 400) throw bad("Draw your signature in the box.");
    }
    const now = new Date(), ip = ipOf(req), ua = String(req.headers["user-agent"] || "").slice(0, 300);
    const date = now.toLocaleDateString("en-US", { timeZone: "America/New_York", year: "numeric", month: "long", day: "numeric" });
    const stamp = now.toLocaleString("en-US", { timeZone: "America/New_York", hour12: false }) + " ET (" + now.toISOString() + ")";
    let signed = 0;
    for (const it of items) {
      const t = it.kind === "state" ? "lo_states" : it.kind === "doc" ? "lo_signatures" : null;
      if (!t) continue;
      const r = (await pool.query("SELECT s.*, u.first_name || ' ' || u.last_name AS lo_name FROM " + t + " s JOIN lo_users u ON u.id=s.lo_user_id WHERE s.id=$1 AND s.mode=$2 AND s.thlb_signed_at IS NULL AND s.pdf IS NOT NULL", [it.id, stripeMode()])).rows[0];
      if (!r) continue;
      if (t === "lo_signatures" && !THLB_KEYS.includes(r.doc_key)) continue;
      const title = t === "lo_states" ? "Exhibit D — Additional State Addendum (" + r.state + ")" : r.doc_title;
      const loPdf = r.pdf_lo || r.pdf;
      const out = await appendCountersign(loPdf, { title, loName: r.lo_name, loSignedAt: new Date(r.signed_at).toLocaleString("en-US", { timeZone: "America/New_York", hour12: false }) + " ET",
        signer: THLB.name, sigImage, date, stamp, ip, ua, loPdfHash: crypto.createHash("sha256").update(loPdf).digest("hex") });
      const u = await pool.query("UPDATE " + t + " SET pdf_lo=COALESCE(pdf_lo, pdf), pdf=$2, thlb_signed_at=$3, thlb_signer=$4, thlb_sig_method=$5, thlb_ip=$6, thlb_ua=$7 WHERE id=$1 AND thlb_signed_at IS NULL",
        [r.id, out, now, THLB.name, sigImage ? "drawn" : "typed", ip, ua]);
      signed += u.rowCount;
    }
    log("admin countersigned", signed, "document(s)");
    res.json({ ok: true, signed });
  }));
  log("LO countersign mounted");
}
