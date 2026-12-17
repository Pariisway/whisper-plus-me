/* ═══════════════════════════════════════════════════════════════
   📧 EMAIL MEMBERS (Admin → Announce → Email members)
   The admin writes one email; it goes to every member who has an email
   and hasn't turned emails off. It's sent a little at a time so it stays
   inside the sending service's daily limit:
     • Resend (recommended): set the RESEND_API_KEY secret and verify
       whisperplusme.com in Resend. Free plan = 100 emails a day.
     • No Resend key yet: falls back to the Gmail account, capped at
       100 a day so receipts and tickets still have room.
   Every email has a one-tap unsubscribe link (the same one reminders use)
   and the mailing address the admin enters (US law, CAN-SPAM, needs one).
═══════════════════════════════════════════════════════════════ */
"use strict";

module.exports = function ({ db, rtdb, admin, FieldValue, logger, fail, APP_URL, unsubToken, mailer, MAIL_FROM, RESEND, isAdminReq, ADMIN_UIDS }) {
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const DEFAULTS = { fromName: "Whisper+Me", fromEmail: "", replyTo: "", mailingAddress: "", dailyCap: 95 };
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const s = (v, n) => String(v == null ? "" : v).trim().slice(0, n);
  const dayKey = () => new Date().toISOString().slice(0, 10);

  function resendKey() {
    let k = ""; try { k = RESEND.value(); } catch (e) { /* secret not bound */ }
    return k && k !== "none" && k.startsWith("re_") ? k : "";
  }
  async function settings() {
    const d = (await db.doc("settings/email").get()).data() || {};
    return { ...DEFAULTS, ...d };
  }

  /* Same plain, personal look as the site's other emails (index.js emailHTML): no banner, no heavy colors. */
  function html(c, st, unsub) {
    const paras = String(c.body || "").split(/\n{2,}/).map(p => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#3d3a4c">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.subject)}</title></head>
<body style="margin:0;padding:0;background:#f6f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1d1b26">
<div style="display:none;max-height:0;overflow:hidden">${esc(String(c.body || "").replace(/\s+/g, " ").slice(0, 120))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f5f9"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px">
<tr><td style="padding:0 4px 14px;font-size:16px;font-weight:700;color:#5b2bd6">Whisper+Me</td></tr>
<tr><td style="background:#ffffff;border:1px solid #e7e4ef;border-radius:12px;overflow:hidden">
${c.image ? `<img src="${esc(c.image)}" alt="" width="540" style="display:block;width:100%;height:auto;border:0">` : ""}
<div style="padding:28px 26px">
<h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;font-weight:700;color:#1d1b26">${esc(c.heading || c.subject)}</h1>
${paras}
${c.buttonUrl ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 0"><tr><td style="border-radius:8px;background:#5b2bd6"><a href="${esc(c.buttonUrl)}" style="display:inline-block;padding:12px 22px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px">${esc(c.buttonText || "Open Whisper+Me")}</a></td></tr></table>` : ""}
</div></td></tr>
<tr><td style="padding:16px 6px 0;color:#8a869b;font-size:12px;line-height:1.6">Whisper+Me · <a href="${APP_URL}" style="color:#8a869b">whisperplusme.com</a><br>You're getting this because you have a Whisper+Me account. Questions? Just reply.${unsub ? `<br><a href="${esc(unsub)}" style="color:#8a869b">Unsubscribe</a>` : ""}${st.mailingAddress ? `<br>${esc(st.mailingAddress)}` : ""}</td></tr>
</table></td></tr></table></body></html>`;
  }
  function text(c, st, unsub) {
    return [c.heading || c.subject, "", c.body, "", c.buttonUrl ? `${c.buttonText || "Open Whisper+Me"}: ${c.buttonUrl}` : "", "", unsub ? `Unsubscribe: ${unsub}` : "", st.mailingAddress || ""].filter(x => x !== "").join("\n");
  }

  /** Sends a list of {to, uid} with the campaign's content. Returns { sent, failed }. */
  async function deliver(c, st, list) {
    const key = resendKey();
    const from = key ? `${st.fromName || "Whisper+Me"} <${EMAIL_RE.test(st.fromEmail) ? st.fromEmail : "support@whisperplusme.com"}>` : `"${st.fromName || "Whisper+Me"}" <${MAIL_FROM}>`;
    const replyTo = EMAIL_RE.test(st.replyTo) ? st.replyTo : undefined;
    const msgs = [];
    for (const r of list) {
      const unsub = r.uid ? `${APP_URL}/email-prefs?u=${encodeURIComponent(r.uid)}&t=${await unsubToken(r.uid)}` : "";
      const m = personalize(c, r.name);
      msgs.push({ from, to: [r.to], subject: m.subject, html: html(m, st, unsub), text: text(m, st, unsub), reply_to: replyTo,
        headers: unsub ? { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined });
    }
    if (process.env.DATES_TEST) { (global.__blastSent ||= []).push(...msgs); return { sent: msgs.length, failed: 0 }; }
    if (key) {
      let sent = 0, failed = 0;
      for (let i = 0; i < msgs.length; i += 100) {
        const chunk = msgs.slice(i, i + 100);
        const res = await fetch("https://api.resend.com/emails/batch", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(chunk) });
        if (res.ok) sent += chunk.length; else { failed += chunk.length; logger.warn("Resend batch failed", res.status, (await res.text()).slice(0, 300)); }
      }
      return { sent, failed };
    }
    const m = mailer(); if (!m) return { sent: 0, failed: msgs.length };
    let sent = 0, failed = 0;
    for (const x of msgs) {
      try { await m.sendMail({ from: x.from, to: x.to[0], replyTo: x.reply_to, subject: x.subject, html: x.html, text: x.text, headers: x.headers }); sent++; }
      catch (e) { failed++; logger.warn("blast gmail failed", e.message); }
    }
    return { sent, failed };
  }

  /* {name} / {first} → the member's first name ("there" if they have none). */
  function firstName(n) {
    const f = String(n || "").trim().split(/\s+/)[0] || "";
    return /^(user|guest|anonymous|whisper)$/i.test(f) ? "" : f.slice(0, 30);
  }
  function personalize(c, name) {
    const f = firstName(name);
    const sub = t => {
      t = String(t || "");
      if (f) return t.replace(/\{(name|first)\}/gi, f);
      return t
        .replace(/,\s*\{(name|first)\}/gi, "")                                   // "Come say hi, {name}." → "Come say hi."
        .replace(/^\{(name|first)\}\s*[,!:]?\s*(.)/gm, (m, k, ch) => ch.toUpperCase()) // "{name}, Tiara is live" → "Tiara is live"
        .replace(/\{(name|first)\}/gi, "there");                                  // "Hey {name}," → "Hey there,"
    };
    return { ...c, subject: sub(c.subject), heading: sub(c.heading), body: sub(c.body) };
  }

  /* Who an email goes to. Everyone below has a real email and hasn't turned emails off.
       all      everyone
       away7    hasn't been on in 7+ days      away30  hasn't been on in 30+ days
       new7     joined in the last 7 days      nophoto  no profile photo or no bio yet
       nocall   never made or taken a call     creators has earned money (hosts / callers)
       online   on the site right now */
  const AUDIENCES = ["all", "away7", "away30", "new7", "nophoto", "nocall", "creators", "online"];
  async function audience(kind) {
    kind = AUDIENCES.includes(kind) ? kind : "all";
    const [privSnap, usersSnap] = await Promise.all([rtdb.ref("userPrivate").once("value"), kind === "all" ? null : rtdb.ref("users").once("value")]);
    const off = privSnap.val() || {}, users = usersSnap ? (usersSnap.val() || {}) : {};
    const now = Date.now(), out = []; let token;
    do {
      const page = await admin.auth().listUsers(1000, token);
      for (const u of page.users) {
        if (!u.email || u.disabled || !EMAIL_RE.test(u.email)) continue;
        if (off[u.uid] && off[u.uid].emailOff === true) continue;
        const p = users[u.uid] || {};
        if (p.banned) continue;
        const seen = Number(p.lastSeen) || Date.parse((u.metadata || {}).lastSignInTime || "") || 0;
        const joined = Number(p.createdAt) || Date.parse((u.metadata || {}).creationTime || "") || 0;
        if (kind === "away7" && !(seen && now - seen > 7 * 864e5)) continue;
        if (kind === "away30" && !(seen && now - seen > 30 * 864e5)) continue;
        if (kind === "new7" && !(joined && now - joined < 7 * 864e5)) continue;
        if (kind === "nophoto" && p.photo && p.bio) continue;
        if (kind === "nocall" && Number(p.calls || 0) > 0) continue;
        if (kind === "creators" && !(Number(p.earnings || 0) > 0 || Number(p.totalEarned || 0) > 0)) continue;
        if (kind === "online" && p.online !== true) continue;
        out.push(u.uid);
      }
      token = page.pageToken;
    } while (token);
    return out;
  }
  async function nameFor(uid) {
    try { return String((await rtdb.ref(`users/${uid}/name`).once("value")).val() || ""); } catch (e) { return ""; }
  }
  async function emailFor(uid) {
    try { const e = (await rtdb.ref(`userPrivate/${uid}/email`).once("value")).val(); if (e && EMAIL_RE.test(e)) return e; } catch (e) { /* next */ }
    try { const u = await admin.auth().getUser(uid); if (u.email) return u.email; } catch (e) { /* gone */ }
    return "";
  }

  /** How many campaign emails may still go out today. */
  async function roomToday(st) {
    const cap = Math.max(1, Math.min(resendKey() ? 100000 : 100, Number(st.dailyCap) || 95));
    const used = Number((await rtdb.ref(`limits/blast/${dayKey()}`).once("value")).val()) || 0;
    return Math.max(0, cap - used);
  }
  const countToday = n => rtdb.ref(`limits/blast/${dayKey()}`).transaction(v => (Number(v) || 0) + n);

  async function work() {
    const q = await db.collection("emailCampaigns").where("status", "==", "sending").limit(3).get();
    let total = 0;
    for (const d of q.docs) {
      const st = await settings();
      let room = await roomToday(st);
      if (room <= 0) break;
      const c = d.data(), pending = (c.pending || []).slice();
      const take = pending.splice(0, Math.min(room, 200));
      const list = [];
      for (const uid of take) { const to = await emailFor(uid); if (to) list.push({ uid, to, name: await nameFor(uid) }); }
      const r = list.length ? await deliver(c, st, list) : { sent: 0, failed: 0 };
      await countToday(r.sent);
      total += r.sent;
      await d.ref.update({ pending, sent: FieldValue.increment(r.sent), failed: FieldValue.increment(r.failed + (take.length - list.length)),
        status: pending.length ? "sending" : "done", lastRunAt: Date.now(), ...(pending.length ? {} : { doneAt: Date.now() }) });
    }
    return total;
  }

  async function action(req) {
    if (!isAdminReq(req)) fail("permission-denied", "Admins only.");
    const a = req.data || {};
    if (a.op === "settings") {
      const st = { fromName: s(a.fromName, 60) || "Whisper+Me", fromEmail: s(a.fromEmail, 120), replyTo: s(a.replyTo, 120), mailingAddress: s(a.mailingAddress, 200), dailyCap: Math.max(1, Math.min(100000, Math.round(Number(a.dailyCap) || 95))) };
      if (st.fromEmail && !EMAIL_RE.test(st.fromEmail)) fail("invalid-argument", "The 'from' email doesn't look right.");
      if (st.replyTo && !EMAIL_RE.test(st.replyTo)) fail("invalid-argument", "The reply-to email doesn't look right.");
      await db.doc("settings/email").set(st);
      return { ok: true, settings: st, resend: !!resendKey() };
    }
    if (a.op === "status") {
      const st = await settings();
      const list = await db.collection("emailCampaigns").orderBy("createdAt", "desc").limit(10).get();
      return { settings: st, resend: !!resendKey(), roomToday: await roomToday(st),
        campaigns: list.docs.map(x => { const c = x.data(); return { id: x.id, subject: c.subject, audience: c.audience || "all", status: c.status, sent: c.sent || 0, failed: c.failed || 0, left: (c.pending || []).length, createdAt: c.createdAt }; }) };
    }
    if (a.op === "cancel" || a.op === "pause" || a.op === "resume") {
      const ref = db.doc(`emailCampaigns/${s(a.id, 64)}`);
      await ref.update({ status: a.op === "cancel" ? "canceled" : a.op === "pause" ? "paused" : "sending" });
      return { ok: true };
    }
    if (a.op === "count") {
      const ids = await audience(a.audience);
      return { count: ids.filter(u => !ADMIN_UIDS.includes(u)).length };
    }
    if (a.op === "one") {
      /* A personal email to one member, from your support address. */
      const uid = s(a.uid, 128);
      const c = { subject: s(a.subject, 120), heading: s(a.heading, 120), body: s(a.body, 5000), buttonText: s(a.buttonText, 40), buttonUrl: s(a.buttonUrl, 500) };
      if (!uid || !c.subject || !c.body) fail("invalid-argument", "Add a subject and a message.");
      if (c.buttonUrl && !/^https:\/\//.test(c.buttonUrl)) fail("invalid-argument", "The button link has to start with https://");
      const to = await emailFor(uid);
      if (!to) fail("failed-precondition", "This member has no email on file.");
      const st = await settings();
      if ((await roomToday(st)) <= 0) fail("resource-exhausted", "You've hit today's email limit (Sender settings → Max emails a day). Try again tomorrow.");
      const r = await deliver(c, st, [{ uid, to, name: await nameFor(uid) }]);
      if (!r.sent) fail("unavailable", resendKey() ? "Resend didn't accept it. Check the 'from' email in Sender settings." : "The email didn't send.");
      await countToday(1);
      await rtdb.ref(`userPrivate/${uid}/lastAdminEmail`).set({ at: Date.now(), subject: c.subject }).catch(() => {});
      await db.collection("adminLog").add({ by: req.auth.uid, byEmail: req.auth.token.email || "", action: "emailOne", target: uid, detail: c.subject, at: FieldValue.serverTimestamp() });
      return { ok: true, sentTo: to };
    }
    if (a.op === "send") {
      const c = { subject: s(a.subject, 120), heading: s(a.heading, 120), body: s(a.body, 5000), buttonText: s(a.buttonText, 40), buttonUrl: s(a.buttonUrl, 500), image: s(a.image, 500) };
      if (!c.subject || !c.body) fail("invalid-argument", "Add a subject and a message.");
      if (c.buttonUrl && !/^https:\/\//.test(c.buttonUrl)) fail("invalid-argument", "The button link has to start with https://");
      if (c.image && !/^https:\/\//.test(c.image)) fail("invalid-argument", "The picture link has to start with https://");
      const st = await settings();
      if (a.test) {
        const to = s(a.testTo, 120) || (req.auth.token.email || "");
        if (!EMAIL_RE.test(to)) fail("invalid-argument", "Add an email to send the test to.");
        const r = await deliver({ ...c, subject: "[TEST] " + c.subject }, st, [{ uid: req.auth.uid, to, name: await nameFor(req.auth.uid) }]);
        if (!r.sent) fail("unavailable", resendKey() ? "Resend didn't accept it. Check that the 'from' email's domain is verified in Resend." : "The email didn't send. Set up Resend (see the steps on this card).");
        return { ok: true, sentTo: to };
      }
      if (!st.mailingAddress) fail("failed-precondition", "Add a mailing address first (email law needs one in every marketing email). A P.O. box works.");
      const recent = await db.collection("emailCampaigns").where("createdAt", ">", Date.now() - 10 * 60000).limit(1).get();
      if (!recent.empty) fail("resource-exhausted", "You just started an email. Wait 10 minutes before starting another.");
      const pending = (await audience(a.audience)).filter(u => !ADMIN_UIDS.includes(u) || a.includeMe);
      if (!pending.length) fail("failed-precondition", "Nobody matches that group right now.");
      if (pending.length > 20000) fail("failed-precondition", "That's more than 20,000 people. Ask Claude to switch this to Resend's broadcast lists.");
      const ref = await db.collection("emailCampaigns").add({ ...c, audience: AUDIENCES.includes(a.audience) ? a.audience : "all", status: "sending", pending, total: pending.length, sent: 0, failed: 0, createdAt: Date.now(), by: req.auth.uid });
      await db.collection("adminLog").add({ by: req.auth.uid, byEmail: req.auth.token.email || "", action: "emailCampaign", target: ref.id, detail: `${c.subject} → ${pending.length} people`, at: FieldValue.serverTimestamp() });
      const first = await work();
      return { ok: true, id: ref.id, total: pending.length, sentNow: first, perDay: (await settings()).dailyCap, resend: !!resendKey() };
    }
    fail("invalid-argument", "Unknown action.");
  }

  return { action, work, html, personalize };
};
