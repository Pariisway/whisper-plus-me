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

  return { onLiveStart, onFanReady, sweep };
};
