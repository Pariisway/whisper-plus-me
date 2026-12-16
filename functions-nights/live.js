/* ═══════════════════════════════════════════════════════════════
   🔴 LIVE LOUNGE (public/watch): a creator goes live on YouTube, Twitch,
   TikTok, Instagram…, taps "I'm live" here, and fans watch + chat + line
   up for a call on whisperplusme.com/watch/<their id>.
     lives/{uid}            what's live right now (written by the creator)
     liveQueue/{c}/{fan}    fans waiting for a call after the live
     livePresence/{c}/{u}   who's on the page (for the "watching here" count)
     liveSettings           { who: approved|members, alert: bool } (admin)
   This file only sends alerts and cleans up. No money moves here: when a
   fan is up, they place a normal paid call from the creator's profile.
═══════════════════════════════════════════════════════════════ */
"use strict";

module.exports = function ({ rtdb, logger, APP_URL, sendToDevices }) {
  const COOLDOWN = 6 * 3600e3;   // one "X is live" alert per creator per 6 hours
  const MAX_LIVE = 10 * 3600e3;  // a live left on for 10 hours is ended automatically
  const clean = s => String(s || "").replace(/[\r\n]+/g, " ").trim();

  /** A creator just went live: alert members who turned alerts on. */
  async function onLiveStart(uid, live) {
    if (!live || !live.url) return 0;
    await rtdb.ref(`liveSchedule/${uid}`).set(null).catch(() => {});   // they're live: drop their "coming up" card
    await rtdb.ref(`liveHearts/${uid}`).set(null).catch(() => {});     // hearts start at 0 each live
    const st = (await rtdb.ref("liveSettings").once("value")).val() || {};
    const last = Number((await rtdb.ref(`liveAlerts/${uid}`).once("value")).val()) || 0;
    if (Date.now() - last < COOLDOWN) return 0;
    /* Who hears about it: people who tapped 🔔 Notify me on this creator, always;
       plus everyone with alerts on, if the admin has that switched on. */
    const followers = (await rtdb.ref(`liveFollows/${uid}`).once("value")).val() || {};
    if (st.alert === false && !Object.keys(followers).length) return 0;
    await rtdb.ref(`liveAlerts/${uid}`).set(Date.now());
    const all = st.alert === false ? {} : ((await rtdb.ref("fcmTokens").once("value")).val() || {});
    const tokens = Object.assign({}, all); for (const f of Object.keys(followers)) tokens[f] = true;
    const name = clean(live.name).slice(0, 40) || "Someone";
    const url = `${APP_URL}/watch/${encodeURIComponent(uid)}`;
    const msg = {
      notification: { title: `🔴 ${name} is live now`, body: clean(live.title).slice(0, 100) || "Watch and talk with them on Whisper+Me." },
      data: { type: "live", url },
      webpush: { fcmOptions: { link: url }, notification: { icon: `${APP_URL}/favicon-32.png` } }
    };
    let sent = 0;
    for (const to of Object.keys(tokens).slice(0, 3000)) {
      if (to === uid) continue;
      try { sent += await sendToDevices(to, msg); } catch (e) { /* one bad device never stops the rest */ }
    }
    logger.info(`live alert for ${uid}: ${sent} devices`);
    return sent;
  }

  /** The creator tapped "Ready" for a fan in line: tell that fan. */
  async function onFanReady(creator, fan, before, after) {
    if (!after || !after.ready || (before && before.ready)) return false;
    const live = (await rtdb.ref(`lives/${creator}`).once("value")).val() || {};
    const name = clean(live.name).slice(0, 40) || "They";
    const url = `${APP_URL}/watch/${encodeURIComponent(creator)}`;
    await sendToDevices(fan, {
      notification: { title: `📞 ${name} is ready for you`, body: "You're up! Open Whisper+Me and tap Call now." },
      data: { type: "live", url },
      webpush: { fcmOptions: { link: url }, notification: { icon: `${APP_URL}/favicon-32.png` }, headers: { Urgency: "high" } }
    });
    return true;
  }

  /** Runs with the half-hourly cleanup: ends forgotten lives and clears old lines and counters. */
  async function sweep() {
    const [lives, queue, pres] = await Promise.all(["lives", "liveQueue", "livePresence"].map(p => rtdb.ref(p).once("value").then(s => s.val() || {})));
    const upd = {}, now = Date.now();
    for (const [uid, l] of Object.entries(lives)) if (!l || now - Number(l.startedAt || 0) > MAX_LIVE) upd[`lives/${uid}`] = null;
    const on = uid => lives[uid] && upd[`lives/${uid}`] === undefined;
    for (const c of Object.keys(queue)) if (!on(c)) upd[`liveQueue/${c}`] = null;
    const [hearts, sched] = await Promise.all(["liveHearts", "liveSchedule"].map(p => rtdb.ref(p).once("value").then(s => s.val() || {})));
    for (const c of Object.keys(hearts)) if (!on(c)) upd[`liveHearts/${c}`] = null;
    for (const [c, v] of Object.entries(sched)) if (!v || Number(v.at || 0) < now - 3 * 3600e3) upd[`liveSchedule/${c}`] = null;
    for (const [c, people] of Object.entries(pres)) {
      if (!on(c)) { upd[`livePresence/${c}`] = null; continue; }
      for (const [u, ts] of Object.entries(people || {})) if (now - Number(ts) > 3 * 3600e3) upd[`livePresence/${c}/${u}`] = null;
    }
    if (Object.keys(upd).length) await rtdb.ref().update(upd);
    return Object.keys(upd).length;
  }

  /* ── Link previews for /watch links (texts, Facebook, X, iMessage…) ──
     Every /watch address goes through here so a shared link shows the creator:
       /watch                 the Live page          → words from admin (list title / line)
       /watch/<creator id>    one creator             → "🔴 Tiara Marie is live now", their profile card picture
       /watch/v/<video id>    a "while you wait" video → its title and thumbnail
     The page itself is the same Live page; only the preview tags change. */
  const E = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const fill = (t, name) => String(t || "").replace(/\{name\}/gi, name || "Someone");
  const DEF = {
    previewTitle: "🔴 {name} is live now",
    previewDesc: "Watch, chat, and get in line to talk with them 1-on-1 on Whisper+Me.",
    soonTitle: "⏰ {name} goes live soon",
    offTitle: "{name} on Whisper+Me",
    listTitle: "🔴 Live on Whisper+Me",
    listDesc: "Watch your favorite creators live, chat with them, and get in line for a 1-on-1 call."
  };
  async function watchPage(pathname) {
    const parts = String(pathname || "").split("/").filter(Boolean);   // ["watch", id] or ["watch","v",id]
    const st = Object.assign({}, DEF, (await rtdb.ref("liveSettings").once("value").catch(() => null))?.val() || {});
    for (const k of Object.keys(DEF)) if (!st[k]) st[k] = DEF[k];
    let title = st.listTitle, desc = st.listDesc, image = /^https:\/\//.test(st.listImage || "") ? st.listImage : `${APP_URL}/og-image.jpg?v=6`, url = `${APP_URL}/watch/`, pageTitle = (st.heading || "Live now") + " | Whisper+Me";
    try {
      if (parts[1] === "v" && /^[\w-]{1,64}$/.test(parts[2] || "")) {
        const v = (await rtdb.ref(`liveFiller/list/${parts[2]}`).once("value")).val();
        if (v && v.url) {
          const m = String(v.url).match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|live|embed)\/)([\w-]{6,20})/);
          title = "📺 " + (v.title || "Watch on Whisper+Me"); desc = st.listDesc;
          if (m) image = `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`;
          url = `${APP_URL}/watch/v/${parts[2]}`; pageTitle = (v.title || "Video") + " | Whisper+Me";
        }
      } else if (/^[\w-]{6,128}$/.test(parts[1] || "")) {
        const uid = parts[1];
        const [l, sch, u] = await Promise.all([`lives/${uid}`, `liveSchedule/${uid}`, `users/${uid}`].map(p => rtdb.ref(p).once("value").then(s => s.val())));
        const name = String((l && l.name) || (u && u.name) || "").slice(0, 60);
        if (name && !(u && u.banned)) {
          url = `${APP_URL}/watch/${uid}`;
          image = `${APP_URL}/s/u/${encodeURIComponent(uid)}/card.png`;
          if (l && l.url) { title = fill(st.previewTitle, name); desc = l.title ? `${l.title} · ${fill(st.previewDesc, name)}` : fill(st.previewDesc, name); pageTitle = `🔴 ${name} is live | Whisper+Me`; }
          else if (sch && sch.at) { title = fill(st.soonTitle, name); desc = (sch.title ? sch.title + " · " : "") + "Tap 🔔 Remind me so you don't miss it."; pageTitle = `${name} | Whisper+Me`; }
          else { title = fill(st.offTitle, name); desc = "Not live right now. Call them, or get an alert next time they go live."; pageTitle = `${name} | Whisper+Me`; }
        }
      }
    } catch (e) { logger.warn("watchPage", e.message); }
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${E(pageTitle)}</title>
<meta name="description" content="${E(desc)}">
<link rel="canonical" href="${E(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Whisper+Me">
<meta property="og:url" content="${E(url)}">
<meta property="og:title" content="${E(title)}">
<meta property="og:description" content="${E(desc)}">
<meta property="og:image" content="${E(image)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${E(title)}">
<meta name="twitter:description" content="${E(desc)}">
<meta name="twitter:image" content="${E(image)}">
<meta name="theme-color" content="#07060d">
<link rel="icon" href="/favicon-32.png">
<link rel="stylesheet" href="/watch/watch.css">
</head>
<body>
<header class="w-top">
  <a class="w-brand" href="/">← Whisper+Me</a>
  <button class="w-share" id="w-share" hidden>Share</button>
</header>
<main id="w-main" class="w-main"><div class="w-loading"><div class="w-spin"></div></div></main>
<div class="w-toast" id="w-toast" role="status" aria-live="polite"></div>
<script src="https://www.gstatic.com/firebasejs/8.10.1/firebase-app.js" defer></script>
<script src="https://www.gstatic.com/firebasejs/8.10.1/firebase-auth.js" defer></script>
<script src="https://www.gstatic.com/firebasejs/8.10.1/firebase-database.js" defer></script>
<script src="/firebase.js" defer></script>
<script src="/watch/watch.js" defer></script>
</body>
</html>`;
  }

  return { onLiveStart, onFanReady, sweep, watchPage, DEF };
};
