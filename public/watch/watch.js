/* ═══════════════════════════════════════════════════════════════
   🔴 LIVE LOUNGE  —  whisperplusme.com/watch/<creator id>
   The creator streams on YouTube / Twitch / Kick / Facebook (shown right
   here) or TikTok / Instagram (a "Watch on TikTok" button, they don't
   allow showing it elsewhere). Fans chat here and get in line for a
   1-on-1 call after the live. Calls use the normal paid call flow.
   /watch/          → who's live now (+ "Go live" for creators)
   /watch/<id>      → that creator's lounge
═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var ADMIN = "v6aIXY12MDY9ci1wWJmCiLOAKoG2";
  var db, me = null, myProfile = {}, creator = "", live = null, settings = { who: "approved", alert: true };
  var offs = [];
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var isMember = function () { return !!(me && !me.isAnonymous); };
  var PLAT = { youtube: "YouTube", twitch: "Twitch", kick: "Kick", facebook: "Facebook", tiktok: "TikTok", instagram: "Instagram", other: "their page" };

  function toast(t) { var el = $("w-toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast._t); toast._t = setTimeout(function () { el.classList.remove("on"); }, 3200); }
  function on(ref, ev, fn) { ref.on(ev, fn); offs.push(function () { ref.off(ev, fn); }); }
  function ago(ts) { var m = Math.max(0, Math.round((Date.now() - ts) / 60000)); return m < 1 ? "just started" : m < 60 ? m + " min" : Math.floor(m / 60) + " hr " + (m % 60) + " min"; }

  /* ── Turn a live link into something we can show ── */
  function parseLink(raw) {
    var u; try { u = new URL(String(raw || "").trim()); } catch (e) { return null; }
    if (u.protocol !== "https:") return null;
    var h = u.hostname.replace(/^www\.|^m\./, ""), p = u.pathname.split("/").filter(Boolean);
    var host = location.hostname || "whisperplusme.com";
    if (h === "youtube.com" || h === "youtu.be") {
      var id = h === "youtu.be" ? p[0] : (u.searchParams.get("v") || ((p[0] === "live" || p[0] === "shorts" || p[0] === "embed") ? p[1] : ""));
      if (id && /^[\w-]{6,20}$/.test(id)) return { platform: "youtube", embed: "https://www.youtube.com/embed/" + id + "?autoplay=1&mute=1&playsinline=1", wide: true };
      if (p[0] === "channel" && /^UC[\w-]{10,40}$/.test(p[1] || "")) return { platform: "youtube", embed: "https://www.youtube.com/embed/live_stream?channel=" + p[1] + "&autoplay=1&mute=1", wide: true };
      return { platform: "youtube", embed: "", note: "Tip: on YouTube tap Share → Copy link on the live video itself, so it can play right here." };
    }
    if (h === "twitch.tv" && /^\w{3,25}$/.test(p[0] || "")) {
      var parents = ["whisperplusme.com", "www.whisperplusme.com", host].filter(function (v, i, a) { return a.indexOf(v) === i; }).map(function (x) { return "&parent=" + encodeURIComponent(x); }).join("");
      return { platform: "twitch", embed: "https://player.twitch.tv/?channel=" + p[0].toLowerCase() + parents + "&muted=true", wide: true };
    }
    if (h === "kick.com" && /^[\w-]{2,30}$/.test(p[0] || "")) return { platform: "kick", embed: "https://player.kick.com/" + p[0].toLowerCase() + "?muted=true", wide: true };
    if (h === "facebook.com" || h === "fb.watch") return { platform: "facebook", embed: "https://www.facebook.com/plugins/video.php?href=" + encodeURIComponent(u.href) + "&show_text=false", wide: true };
    if (h === "tiktok.com" || h.slice(-11) === ".tiktok.com") return { platform: "tiktok", embed: "" };
    if (h === "instagram.com") return { platform: "instagram", embed: "" };
    return { platform: "other", embed: "" };
  }

  /* ── Can this person go live? ── */
  function canGoLive(cb) {
    if (!isMember()) return cb(false);
    if (me.uid === ADMIN) return cb(true);
    db.ref("liveApproved/" + me.uid).once("value").then(function (s) {
      if (s.val() === true) return cb(true);
      cb(settings.who === "members" && (me.emailVerified || (me.providerData || []).some(function (x) { return x && x.providerId !== "password"; })));
    }, function () { cb(false); });
  }

  /* ═════════ /watch  —  who's live ═════════ */
  function renderList() {
    document.title = "Live now | Whisper+Me";
    $("w-share").hidden = true;
    $("w-main").innerHTML =
      "<section class='w-hero'><h1><i class='w-dot'></i> Live now</h1><p>Creators streaming right now. Tap one to watch and talk with them.</p></section>" +
      "<div id='w-golive'></div><div class='w-grid' id='w-grid'><div class='w-loading'><div class='w-spin'></div></div></div>";
    on(db.ref("lives"), "value", function (s) {
      var list = []; s.forEach(function (c) { var v = c.val(); if (v && v.url) list.push([c.key, v]); });
      list.sort(function (a, b) { return (b[1].startedAt || 0) - (a[1].startedAt || 0); });
      $("w-grid").innerHTML = list.length ? list.map(function (e) {
        var v = e[1];
        return "<a class='w-card' href='/watch/" + encodeURIComponent(e[0]) + "'>" +
          "<div class='w-card-ph' style=\"background-image:url('" + esc(v.photo || "/img/people.jpg") + "')\"><span class='w-badge'>● LIVE</span></div>" +
          "<div class='w-card-tx'><b>" + esc(v.name) + "</b><span>" + esc(v.title || "Live on " + (PLAT[v.platform] || "social")) + "</span><small>on " + esc(PLAT[v.platform] || "social") + " · " + ago(v.startedAt) + "</small></div></a>";
      }).join("") : "<div class='w-empty'><div class='w-empty-ic'>📡</div><b>Nobody's live right now</b><span>When a creator goes live you'll see them here.</span></div>";
      var mine = me && list.some(function (e) { return e[0] === me.uid; });
      paintGoLive(mine);
    });
  }
  function paintGoLive(alreadyLive) {
    var box = $("w-golive"); if (!box) return;
    if (alreadyLive) { box.innerHTML = "<a class='w-btn w-btn-main w-block' href='/watch/" + encodeURIComponent(me.uid) + "'>You're live: open your lounge →</a>"; return; }
    canGoLive(function (ok) {
      if (!ok) { box.innerHTML = ""; return; }
      box.innerHTML =
        "<details class='w-panel w-gl'" + (new URLSearchParams(location.search).get("go") ? " open" : "") + "><summary><span>🔴 Go live</span><small>You're a creator: tap to start</small></summary>" +
        "<p class='w-help'>Start your live on YouTube, TikTok, Instagram, Twitch or Kick first. Then paste the link here. Your fans watch and chat here, and get in line to call you.</p>" +
        "<input class='w-in' id='gl-url' type='url' inputmode='url' placeholder='Paste your live link (https://…)' autocomplete='off'>" +
        "<div class='w-hint' id='gl-hint'></div>" +
        "<input class='w-in' id='gl-title' maxlength='80' placeholder='What are you doing? (optional) e.g. Q&A night 💜'>" +
        "<button class='w-btn w-btn-main w-block' id='gl-go'>🔴 I'm live</button></details>";
      $("gl-url").addEventListener("input", function () {
        var x = parseLink(this.value), hint = $("gl-hint");
        if (!this.value.trim()) { hint.textContent = ""; return; }
        if (!x) { hint.textContent = "That doesn't look like a link. It should start with https://"; hint.className = "w-hint bad"; return; }
        hint.className = "w-hint ok";
        hint.textContent = x.embed ? "✓ " + PLAT[x.platform] + ": fans can watch right here." : x.note || ("✓ " + PLAT[x.platform] + ": fans get a button to watch there, then chat here.");
      });
      $("gl-go").onclick = goLive;
    });
  }
  function goLive() {
    var url = $("gl-url").value.trim(), x = parseLink(url);
    if (!x) { toast("Paste your live link first"); return; }
    var btn = $("gl-go"); btn.disabled = true; btn.textContent = "Starting…";
    var price = Math.max(1, Math.min(10, Math.round(Number(myProfile.price) || 1)));
    db.ref("lives/" + me.uid).set({
      url: url.slice(0, 300), platform: x.platform, title: ($("gl-title").value || "").trim().slice(0, 80),
      name: String(myProfile.name || me.displayName || "Creator").slice(0, 60), photo: String(myProfile.photo || "").slice(0, 500),
      price: price, startedAt: firebase.database.ServerValue.TIMESTAMP
    }).then(function () { location.href = "/watch/" + encodeURIComponent(me.uid); },
      function (e) { btn.disabled = false; btn.textContent = "🔴 I'm live"; toast(/permission/i.test(e.message) ? "Going live isn't turned on for your account yet." : "Couldn't start: " + e.message); });
  }

  /* ═════════ /watch/<id>  —  the lounge ═════════ */
  function renderLounge() {
    $("w-main").innerHTML = "<div class='w-loading'><div class='w-spin'></div></div>";
    on(db.ref("lives/" + creator), "value", function (s) {
      var v = s.val(), was = live; live = v;
      if (!v) { paintEnded(); return; }
      if (!was || was.url !== v.url) paintLounge(); else paintHead();
    });
  }
  function paintEnded() {
    document.title = "Live ended | Whisper+Me";
    $("w-share").hidden = true;
    $("w-main").innerHTML = "<div class='w-empty w-ended'><div class='w-empty-ic'>🌙</div><b>This live has ended</b><span>Thanks for coming through. You can still call them or say hi on their profile.</span>" +
      "<div class='w-row'><a class='w-btn w-btn-main' href='/?openProfile=" + encodeURIComponent(creator) + "'>See their profile</a><a class='w-btn' href='/watch/'>Who else is live</a></div></div>";
  }
  function paintLounge() {
    var v = live, x = parseLink(v.url) || { platform: v.platform, embed: "" }, mine = me && me.uid === creator;
    document.title = "🔴 " + v.name + " is live | Whisper+Me";
    $("w-share").hidden = false;
    var stage = x.embed
      ? "<div class='w-frame" + (x.wide ? "" : " tall") + "'><iframe src='" + esc(x.embed) + "' allow='autoplay; encrypted-media; picture-in-picture; fullscreen' allowfullscreen title='Live stream' loading='eager'></iframe></div>"
      : "<div class='w-frame w-out' style=\"--ph:url('" + esc(v.photo || "/img/people.jpg") + "')\"><div class='w-out-in'><span class='w-badge'>● LIVE on " + esc(PLAT[x.platform] || "social") + "</span>" +
        "<b>" + esc(v.name) + " is live on " + esc(PLAT[x.platform] || "their page") + "</b><span>" + esc(PLAT[x.platform] || "That app") + " doesn't let other sites show lives, so watch there and keep chatting here.</span>" +
        "<a class='w-btn w-btn-main' href='" + esc(v.url) + "' target='_blank' rel='noopener'>Watch on " + esc(PLAT[x.platform] || "their page") + " ↗</a></div></div>";
    $("w-main").innerHTML =
      "<div class='w-lounge'>" +
        "<div class='w-left'>" + stage +
          "<div class='w-head' id='w-head'></div>" +
          (mine ? "<section class='w-panel w-mine' id='w-mine'></section>" : "<div class='w-actions' id='w-actions'></div>") +
        "</div>" +
        "<section class='w-chat'>" +
          "<div class='w-chat-top'><b>Chat</b><span id='w-watching'></span></div>" +
          "<div class='w-msgs' id='w-msgs'><div class='w-chat-empty'>Say hi 👋</div></div>" +
          "<form class='w-send' id='w-send'>" + (isMember()
            ? "<input class='w-in' id='w-text' maxlength='300' placeholder='Say something…' autocomplete='off'><button class='w-btn w-btn-main' type='submit'>Send</button>"
            : "<a class='w-btn w-btn-main w-block' href='/'>Join free to chat</a>") +
          "</form>" +
        "</section>" +
      "</div>";
    paintHead();
    startChat();
    startPresence();
    if (mine) startMyLine(); else startFanLine();
  }
  function paintHead() {
    var v = live, el = $("w-head"); if (!el || !v) return;
    el.innerHTML = "<img src='" + esc(v.photo || "/img/people.jpg") + "' alt='' onerror=\"this.src='/img/people.jpg'\">" +
      "<div><b>" + esc(v.name) + " <span class='w-badge sm'>● LIVE</span></b>" +
      (v.title ? "<span class='w-title'>" + esc(v.title) + "</span>" : "") +
      "<small>on " + esc(PLAT[v.platform] || "social") + " · " + ago(v.startedAt) + "</small></div>";
  }

  /* ── Chat (room "live_<creator>", pruned by the server like every room) ── */
  function startChat() {
    var room = "live_" + creator.replace(/[^\w-]/g, "").slice(0, 60);
    on(db.ref("chat/" + room).limitToLast(50), "value", function (s) {
      var box = $("w-msgs"); if (!box) return;
      var near = box.scrollHeight - box.scrollTop - box.clientHeight < 80, html = "";
      s.forEach(function (c) {
        var m = c.val() || {}; if (!m.text) return;
        var host = m.uid === creator;
        html += "<div class='w-msg" + (host ? " host" : "") + (me && m.uid === me.uid ? " me" : "") + "'><b>" + esc(m.name || "Someone") + (host ? " <i>host</i>" : "") + "</b> " + esc(m.text) + "</div>";
      });
      box.innerHTML = html || "<div class='w-chat-empty'>Say hi 👋</div>";
      if (near || !startChat._once) box.scrollTop = box.scrollHeight;
      startChat._once = true;
    });
    var f = $("w-send"); if (!f || !isMember()) return;
    f.onsubmit = function (e) {
      e.preventDefault();
      var t = $("w-text"), text = (t.value || "").trim().slice(0, 300); if (!text) return;
      t.value = "";
      db.ref("chat/" + room).push({ uid: me.uid, name: String(myProfile.name || "Member").slice(0, 60), photo: String(myProfile.photo || "").slice(0, 500), text: text, type: "text", ts: firebase.database.ServerValue.TIMESTAMP })
        .catch(function (err) { t.value = text; toast("Couldn't send: " + err.message); });
    };
  }

  /* ── "N watching here" ── */
  function startPresence() {
    if (me) {
      var ref = db.ref("livePresence/" + creator + "/" + me.uid);
      ref.onDisconnect().remove(); ref.set(firebase.database.ServerValue.TIMESTAMP).catch(function () {});
      offs.push(function () { ref.remove().catch(function () {}); });
    }
    on(db.ref("livePresence/" + creator), "value", function (s) {
      var n = s.numChildren(), el = $("w-watching");
      if (el) el.textContent = n > 1 ? n + " here" : "";
    });
  }

  /* ── Fans: call, or get in line for a call after the live ── */
  function startFanLine() {
    var box = $("w-actions"), price = Math.max(1, Number(live.price) || 1);
    var callBtn = "<a class='w-btn w-btn-main' href='/?openProfile=" + encodeURIComponent(creator) + "'>📞 Call " + esc(firstName(live.name)) + " · " + price + " coin" + (price > 1 ? "s" : "") + "</a>";
    if (!isMember()) { box.innerHTML = callBtn + "<p class='w-help'>Join free to chat and get in line for a call after the live.</p>"; return; }
    on(db.ref("liveQueue/" + creator), "value", function (s) {
      var line = []; s.forEach(function (c) { line.push([c.key, c.val() || {}]); });
      line.sort(function (a, b) { return (a[1].ts || 0) - (b[1].ts || 0); });
      var pos = -1; line.forEach(function (e, i) { if (e[0] === me.uid) pos = i; });
      var mine = pos >= 0 ? line[pos][1] : null;
      if (mine && mine.ready) {
        box.innerHTML = "<div class='w-up'><b>📞 You're up! " + esc(firstName(live.name)) + " is ready for you.</b><a class='w-btn w-btn-main w-block w-pulse' href='/?openProfile=" + encodeURIComponent(creator) + "'>Call now · " + price + " coin" + (price > 1 ? "s" : "") + "</a><button class='w-link' id='q-leave'>Leave the line</button></div>";
      } else if (mine) {
        box.innerHTML = callBtn + "<div class='w-inline'><span>🙋 You're <b>#" + (pos + 1) + "</b> in line. We'll tell you when it's your turn.</span><button class='w-link' id='q-leave'>Leave</button></div>";
      } else {
        box.innerHTML = callBtn + "<button class='w-btn' id='q-join'>🙋 Get in line for after the live" + (line.length ? " (" + line.length + " waiting)" : "") + "</button>";
      }
      var j = $("q-join"), l = $("q-leave");
      if (j) j.onclick = function () {
        db.ref("liveQueue/" + creator + "/" + me.uid).set({ name: String(myProfile.name || "Member").slice(0, 60), photo: String(myProfile.photo || "").slice(0, 500), ts: firebase.database.ServerValue.TIMESTAMP })
          .then(function () { toast("You're in line 🙌"); }, function (e) { toast("Couldn't save your spot: " + e.message); });
      };
      if (l) l.onclick = function () { db.ref("liveQueue/" + creator + "/" + me.uid).remove(); };
    });
  }

  /* ── Creator: your line, and End live ── */
  function startMyLine() {
    var box = $("w-mine");
    on(db.ref("liveQueue/" + creator), "value", function (s) {
      var line = []; s.forEach(function (c) { line.push([c.key, c.val() || {}]); });
      line.sort(function (a, b) { return (a[1].ts || 0) - (b[1].ts || 0); });
      box.innerHTML =
        "<div class='w-mine-top'><b>🔴 You're live</b><span>Share your link so fans can find you.</span></div>" +
        "<div class='w-row'><button class='w-btn' id='me-share'>🔗 Share link</button><button class='w-btn w-btn-red' id='me-end'>End live</button></div>" +
        "<h3>🙋 Your line <span>" + (line.length ? line.length + " waiting" : "") + "</span></h3>" +
        (line.length ? "<ol class='w-line'>" + line.map(function (e) {
          var f = e[1];
          return "<li><img src='" + esc(f.photo || "/img/people.jpg") + "' alt='' onerror=\"this.src='/img/people.jpg'\"><b>" + esc(f.name || "Member") + "</b>" +
            (f.ready ? "<span class='w-ok'>Told ✓</span><button class='w-link' data-done='" + esc(e[0]) + "'>Done</button>"
                     : "<button class='w-btn w-btn-main sm' data-ready='" + esc(e[0]) + "'>Ready</button>") + "</li>";
        }).join("") + "</ol><p class='w-help'>Tap <b>Ready</b> and that fan gets an alert to call you now. Tap <b>Done</b> after you've talked.</p>"
          : "<p class='w-help'>When fans get in line for a call, they show up here. Tap <b>Ready</b> when you can take the next one.</p>");
      box.querySelectorAll("[data-ready]").forEach(function (b) { b.onclick = function () { db.ref("liveQueue/" + creator + "/" + b.dataset.ready + "/ready").set(Date.now()).catch(function (e) { toast(e.message); }); }; });
      box.querySelectorAll("[data-done]").forEach(function (b) { b.onclick = function () { db.ref("liveQueue/" + creator + "/" + b.dataset.done).remove(); }; });
      $("me-share").onclick = share;
      $("me-end").onclick = function () {
        if (!confirmInline(this, "Tap again to end")) return;
        Promise.all([db.ref("lives/" + creator).remove(), db.ref("liveQueue/" + creator).remove()])
          .then(function () { toast("Live ended. Great show 💜"); }, function (e) { toast(e.message); });
      };
    });
  }
  function confirmInline(btn, label) {
    if (btn.dataset.armed) return true;
    btn.dataset.armed = "1"; var old = btn.textContent; btn.textContent = label;
    setTimeout(function () { delete btn.dataset.armed; btn.textContent = old; }, 3000);
    return false;
  }

  function firstName(n) { return String(n || "them").trim().split(/\s+/)[0]; }
  function share() {
    var url = location.origin + "/watch/" + encodeURIComponent(creator);
    var text = live ? "🔴 " + live.name + " is live. Watch and talk with them on Whisper+Me" : "Live on Whisper+Me";
    if (navigator.share) navigator.share({ title: "Whisper+Me", text: text, url: url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast("Link copied"); });
    else prompt("Copy this link", url);
  }

  /* ── Start ── */
  function boot() {
    db = firebase.database();
    var m = location.pathname.match(/^\/watch\/([^\/?#]+)/);
    creator = m ? decodeURIComponent(m[1]).replace(/[^\w-]/g, "") : (new URLSearchParams(location.search).get("c") || "").replace(/[^\w-]/g, "");
    $("w-share").onclick = share;
    var started = false;
    firebase.auth().onAuthStateChanged(function (u) {
      me = u;
      if (!u) { firebase.auth().signInAnonymously().catch(function () { go(); }); return; }  /* guests can watch and read */
      Promise.all([
        db.ref("users/" + u.uid).once("value").then(function (s) { myProfile = s.val() || {}; }, function () {}),
        db.ref("liveSettings").once("value").then(function (s) { settings = Object.assign(settings, s.val() || {}); }, function () {})
      ]).then(go, go);
    });
    function go() {
      if (started) return; started = true;
      if (creator) renderLounge(); else renderList();
    }
  }
  if (window.firebase && firebase.apps && firebase.apps.length) boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();
