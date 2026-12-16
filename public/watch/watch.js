/* ═══════════════════════════════════════════════════════════════
   🔴 LIVE  —  whisperplusme.com/watch
   /watch          every live as a profile card + "Coming up" + Go live
   /watch/<id>     the theater: big screen, option pills under it, chat,
                   floating hearts, and "More live now"
   Creators stream on YouTube / Twitch / Kick / Facebook (plays here) or
   TikTok / Instagram ("Watch on TikTok" button; they don't allow embeds).
   Words, which pills show, the pinned creator and who can go live all
   come from Admin → 📡 Live now (liveSettings).
═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var ADMIN = "v6aIXY12MDY9ci1wWJmCiLOAKoG2";
  var db, me = null, myProfile = {}, creator = "", live = null;
  var cfg = { who: "approved", alert: true, pills: {} };
  var lives = {}, counts = {}, soon = {}, filler = { on: false, list: {} }, fIdx = 0;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var isMember = function () { return !!(me && !me.isAnonymous); };
  var PLAT = { youtube: "YouTube", twitch: "Twitch", kick: "Kick", facebook: "Facebook", tiktok: "TikTok", instagram: "Instagram", other: "their page" };
  var PILLS = ["call", "line", "react", "notify", "chat", "share", "profile", "report"];
  var pillOn = function (k) { return !cfg.pills || cfg.pills[k] !== false; };
  var DEF_PHOTO = "/img/people.jpg";

  function toast(t) { var el = $("w-toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast._t); toast._t = setTimeout(function () { el.classList.remove("on"); }, 3400); }
  function ago(ts) { var m = Math.max(0, Math.round((Date.now() - ts) / 60000)); return m < 1 ? "just started" : m < 60 ? m + " min" : Math.floor(m / 60) + " hr " + (m % 60) + " min"; }
  function when(ts) {
    var d = new Date(ts), now = new Date(), t = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    if (d.toDateString() === now.toDateString()) return "Today " + t;
    if (d.toDateString() === new Date(now.getTime() + 864e5).toDateString()) return "Tomorrow " + t;
    return d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }) + " · " + t;
  }
  function firstName(n) { return String(n || "them").trim().split(/\s+/)[0]; }
  function joinFirst(why) { toast("Join free to " + why + ". It takes 10 seconds."); setTimeout(function () { location.href = "/"; }, 1400); }

  /* ── Turn a live link into something we can show ── */
  function parseLink(raw) {
    var u; try { u = new URL(String(raw || "").trim()); } catch (e) { return null; }
    if (u.protocol !== "https:") return null;
    var h = u.hostname.replace(/^www\.|^m\./, ""), p = u.pathname.split("/").filter(Boolean);
    var host = location.hostname || "whisperplusme.com";
    if (h === "youtube.com" || h === "youtu.be") {
      var id = h === "youtu.be" ? p[0] : (u.searchParams.get("v") || ((p[0] === "live" || p[0] === "shorts" || p[0] === "embed") ? p[1] : ""));
      if (id && /^[\w-]{6,20}$/.test(id)) return { platform: "youtube", embed: "https://www.youtube.com/embed/" + id + "?autoplay=1&mute=1&playsinline=1" };
      if (p[0] === "channel" && /^UC[\w-]{10,40}$/.test(p[1] || "")) return { platform: "youtube", embed: "https://www.youtube.com/embed/live_stream?channel=" + p[1] + "&autoplay=1&mute=1" };
      return { platform: "youtube", embed: "", note: "Tip: on YouTube tap Share → Copy link on the live video itself, so it plays right here." };
    }
    if (h === "twitch.tv" && /^\w{3,25}$/.test(p[0] || "")) {
      var parents = ["whisperplusme.com", "www.whisperplusme.com", host].filter(function (v, i, a) { return a.indexOf(v) === i; }).map(function (x) { return "&parent=" + encodeURIComponent(x); }).join("");
      return { platform: "twitch", embed: "https://player.twitch.tv/?channel=" + p[0].toLowerCase() + parents + "&muted=true" };
    }
    if (h === "kick.com" && /^[\w-]{2,30}$/.test(p[0] || "")) return { platform: "kick", embed: "https://player.kick.com/" + p[0].toLowerCase() + "?muted=true" };
    if (h === "facebook.com" || h === "fb.watch") return { platform: "facebook", embed: "https://www.facebook.com/plugins/video.php?href=" + encodeURIComponent(u.href) + "&show_text=false" };
    if (h === "tiktok.com" || h.slice(-11) === ".tiktok.com") return { platform: "tiktok", embed: "" };
    if (h === "instagram.com") return { platform: "instagram", embed: "" };
    return { platform: "other", embed: "" };
  }

  function canGoLive(cb) {
    if (!isMember()) return cb(false);
    if (me.uid === ADMIN) return cb(true);
    db.ref("liveApproved/" + me.uid).once("value").then(function (s) {
      if (s.val() === true) return cb(true);
      cb(cfg.who === "members" && (me.emailVerified || (me.providerData || []).some(function (x) { return x && x.providerId !== "password"; })));
    }, function () { cb(false); });
  }

  function sortedLives(except) {
    return Object.keys(lives).filter(function (k) { return lives[k] && lives[k].url && k !== except; }).sort(function (a, b) {
      if (a === cfg.pin) return -1; if (b === cfg.pin) return 1;
      return (counts[b] || 0) - (counts[a] || 0) || (lives[b].startedAt || 0) - (lives[a].startedAt || 0);
    });
  }
  function sortedSoon() {
    return Object.keys(soon).filter(function (k) { return soon[k] && soon[k].at > Date.now() - 3600e3 && !lives[k]; }).sort(function (a, b) { return soon[a].at - soon[b].at; });
  }

  /* ── shared little pieces ── */
  function liveCard(uid) {
    var v = lives[uid], n = counts[uid] || 0;
    return "<a class='w-card' href='/watch/" + encodeURIComponent(uid) + "'>" +
      "<div class='w-card-ph' style=\"background-image:url('" + esc(v.photo || DEF_PHOTO) + "')\">" +
        "<span class='w-badge'>● LIVE</span>" + (uid === cfg.pin ? "<span class='w-star'>⭐ Featured</span>" : "") +
        (n > 1 ? "<span class='w-eye'>👁 " + n + "</span>" : "") +
        "<div class='w-card-ov'><b>" + esc(v.name) + "</b><span>" + esc(v.title || "Live on " + (PLAT[v.platform] || "social")) + "</span></div></div>" +
      "<div class='w-card-ft'><small>" + esc(PLAT[v.platform] || "Live") + "</small><small>" + ago(v.startedAt) + "</small></div></a>";
  }
  function soonCard(uid) {
    var v = soon[uid];
    return "<div class='w-card soon'>" +
      "<div class='w-card-ph' style=\"background-image:url('" + esc(v.photo || DEF_PHOTO) + "')\"><span class='w-badge soon'>⏰ " + esc(when(v.at)) + "</span>" +
        "<div class='w-card-ov'><b>" + esc(v.name) + "</b><span>" + esc(v.title || "Going live") + "</span></div></div>" +
      "<div class='w-card-ft'><button class='w-pill sm w-block' data-remind='" + esc(uid) + "'>🔔 Remind me</button></div></div>";
  }
  /* A "while you wait" video as a small card; opens in the theater (/watch/?v=<id>). */
  function videoThumb(url) {
    var m = String(url || "").match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|live|embed)\/)([\w-]{6,20})/);
    return m ? "https://i.ytimg.com/vi/" + m[1] + "/hqdefault.jpg" : "";
  }
  function videoIcon(url) { return /tiktok\.com/.test(url) ? "🎵 TikTok" : /instagram\.com/.test(url) ? "📸 Instagram" : /youtu/.test(url) ? "▶️ YouTube" : "🎞️ Video"; }
  function videoCard(v) {
    var th = videoThumb(v.url);
    return "<a class='w-card vid' href='/watch/v/" + encodeURIComponent(v.id) + "'>" +
      "<div class='w-card-ph" + (th ? "" : " noth") + "'" + (th ? " style=\"background-image:url('" + esc(th) + "')\"" : "") + ">" +
        (th ? "" : "<span class='w-vid-ic'>" + videoIcon(v.url).split(" ")[0] + "</span>") +
        "<span class='w-play'>▶</span><div class='w-card-ov'><b>" + esc(v.title || "Video") + "</b></div></div>" +
      "<div class='w-card-ft'><small>" + videoIcon(v.url) + "</small><small>Watch</small></div></a>";
  }
  function morePill(uid) {
    var v = lives[uid];
    return "<a class='w-more' href='/watch/" + encodeURIComponent(uid) + "'><span class='w-more-av'><img src='" + esc(v.photo || DEF_PHOTO) + "' alt='' onerror=\"this.src='" + DEF_PHOTO + "'\"></span>" +
      "<span><b>" + esc(v.name) + "</b><small>" + esc(v.title || PLAT[v.platform] || "Live") + "</small></span></a>";
  }
  function wireRemind(root) {
    (root || document).querySelectorAll("[data-remind]").forEach(function (b) {
      b.onclick = function () { follow(b.dataset.remind, true, b); };
    });
  }
  function follow(uid, yes, btn) {
    if (!isMember()) return joinFirst("get alerts when they go live");
    var ref = db.ref("liveFollows/" + uid + "/" + me.uid);
    (yes ? ref.set(Date.now()) : ref.remove()).then(function () {
      if (btn) { btn.textContent = yes ? "✓ We'll remind you" : "🔔 Notify me"; btn.classList.toggle("on", yes); }
      toast(yes ? "🔔 We'll send you an alert when they go live. Make sure alerts are on in Whisper+Me." : "Alerts off for them");
    }, function (e) { toast("Couldn't save: " + e.message); });
  }


  /* ═════════ 📺 "While you wait" videos (Admin → Live now → While nobody's live) ═════════
     YouTube, TikTok and Instagram links play in their own players; uploaded MP4s play
     here and roll to the next one by themselves. */
  function fillerList() {
    return Object.keys(filler.list || {}).map(function (k) { return Object.assign({ id: k }, filler.list[k]); }).filter(function (v) { return v && v.url; })
      .sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }
  function fillerPlayer(v) {
    var u; try { u = new URL(v.url); } catch (e) { return ""; }
    var h = u.hostname.replace(/^www\.|^m\./, ""), p = u.pathname.split("/").filter(Boolean);
    if (h === "youtube.com" || h === "youtu.be") {
      var id = h === "youtu.be" ? p[0] : (u.searchParams.get("v") || ((p[0] === "shorts" || p[0] === "live" || p[0] === "embed") ? p[1] : ""));
      if (id && /^[\w-]{6,20}$/.test(id)) return "<iframe src='https://www.youtube.com/embed/" + id + "?autoplay=1&mute=1&playsinline=1&loop=1&playlist=" + id + "&rel=0' allow='autoplay; encrypted-media; picture-in-picture; fullscreen' allowfullscreen title='" + esc(v.title || "Video") + "'></iframe>";
    }
    if ((h === "tiktok.com" || h.slice(-11) === ".tiktok.com") && p[1] === "video" && /^\d{8,25}$/.test(p[2] || ""))
      return "<iframe src='https://www.tiktok.com/player/v1/" + p[2] + "?autoplay=1&loop=1&music_info=0&description=0' allow='autoplay; fullscreen' allowfullscreen title='" + esc(v.title || "Video") + "'></iframe>";
    if (h === "instagram.com" && (p[0] === "reel" || p[0] === "p") && /^[\w-]{5,20}$/.test(p[1] || ""))
      return "<iframe src='https://www.instagram.com/" + p[0] + "/" + p[1] + "/embed' allow='autoplay; fullscreen' title='" + esc(v.title || "Video") + "'></iframe>";
    return "<video id='w-fvid' src='" + esc(v.url) + "' autoplay muted playsinline" + (fillerList().length < 2 ? " loop" : "") + " preload='metadata'></video>";
  }
  function isTall(v) { return /tiktok\.com|instagram\.com|\/shorts\//.test(v.url || ""); }
  function fillerHTML(intro) {
    var list = fillerList(); if (!filler.on || !list.length) return "";
    fIdx = ((fIdx % list.length) + list.length) % list.length;
    var v = list[fIdx];
    return "<section class='w-wait' id='w-wait'>" +
      "<div class='w-wait-top'><b>📺 " + esc(filler.title || "While you wait") + "</b><span>" + esc(intro || "Nobody's live this minute. Enjoy these until someone goes live.") + "</span></div>" +
      "<div class='w-stage" + (isTall(v) ? " tall" : "") + "' id='w-fstage'>" + fillerPlayer(v) + "</div>" +
      "<div class='w-pills w-mt'>" +
        (list.length > 1 ? list.map(function (x, i) { return "<button class='w-pill" + (i === fIdx ? " on" : "") + "' data-f='" + i + "'>" + (i === fIdx ? "▶ " : "") + esc(x.title || "Video " + (i + 1)) + "</button>"; }).join("") +
          "<button class='w-pill' data-f='next'>⏭ Next</button>" : "") +
        "<button class='w-pill' data-f='sound'>🔊 Sound</button>" +
      "</div></section>";
  }
  function wireFiller(intro) {
    var box = $("w-wait"); if (!box) return;
    box.querySelectorAll("[data-f]").forEach(function (b) {
      b.onclick = function () {
        var f = b.dataset.f;
        if (f === "sound") {
          var vid = $("w-fvid"); if (vid) { vid.muted = !vid.muted; b.textContent = vid.muted ? "🔊 Sound" : "🔇 Mute"; return; }
          var fr = box.querySelector("iframe"); if (fr && /youtube/.test(fr.src)) { fr.src = fr.src.replace("mute=1", "mute=0"); b.textContent = "🔊 On"; return; }
          toast("Tap the video to turn the sound on"); return;
        }
        fIdx = f === "next" ? fIdx + 1 : Number(f);
        box.outerHTML = fillerHTML(intro); wireFiller(intro);
      };
    });
    var vid = $("w-fvid");
    if (vid && fillerList().length > 1) vid.onended = function () { fIdx++; var b2 = $("w-wait"); if (b2) { b2.outerHTML = fillerHTML(intro); wireFiller(intro); } };
  }

  /* ═════════ /watch — every live as a profile card ═════════ */
  function renderList() {
    document.title = (cfg.heading || "Live now") + " | Whisper+Me";
    $("w-share").hidden = false;
    $("w-main").innerHTML =
      "<section class='w-hero'><h1><i class='w-dot'></i> " + esc(cfg.heading || "Live now") + "</h1><p>" + esc(cfg.sub || "Creators streaming right now. Tap one to watch, chat and get in line for a call.") + "</p>" +
      "<button class='w-pill w-mt' id='w-share-live'>🔗 Share the Live page</button></section>" +
      "<h2 class='w-cat'><i class='w-dot'></i> " + esc(cfg.labelLive || "Live") + "</h2><div class='w-grid' id='w-grid'></div>" +
      "<div id='w-soon'></div><div id='w-vids'></div><div id='w-golive'></div>";
    paintList();
    $("w-share-live").onclick = share;
    canGoLive(paintGoLive);
  }
  function paintList() {
    var g = $("w-grid"); if (!g) return;
    var list = sortedLives();
    g.innerHTML = list.length ? list.map(liveCard).join("") :
      "<div class='w-none'>📡 " + esc(cfg.empty || "Nobody's live right now. When a creator goes live, they show up here.") + "</div>";
    var s = sortedSoon(), box = $("w-soon");
    box.innerHTML = s.length ? "<h2 class='w-cat'>⏰ " + esc(cfg.labelSoon || "Up & coming") + "</h2><div class='w-grid'>" + s.map(soonCard).join("") + "</div>" : "";
    wireRemind(box);
    var v = fillerList(), vb = $("w-vids");
    vb.innerHTML = filler.on && v.length ? "<h2 class='w-cat'>📺 " + esc(cfg.labelWait || "Watch while you wait") + "</h2><div class='w-grid'>" + v.map(videoCard).join("") + "</div>" : "";
  }
  function paintGoLive(ok) {
    var box = $("w-golive"); if (!box || !ok) return;
    var mine = me && lives[me.uid], my = me && soon[me.uid];
    if (mine) { box.innerHTML = "<a class='w-btn w-btn-main w-block w-mt' href='/watch/" + encodeURIComponent(me.uid) + "'>You're live: open your theater →</a>"; return; }
    var dflt = new Date(Date.now() + 3600e3); dflt.setMinutes(0, 0, 0);
    var local = new Date(dflt.getTime() - dflt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    box.innerHTML =
      "<details class='w-panel w-gl'" + (new URLSearchParams(location.search).get("go") ? " open" : "") + "><summary><span>🔴 Go live</span><small>You're a creator: tap to start</small></summary>" +
      "<p class='w-help'>Start your live on YouTube, TikTok, Instagram, Twitch or Kick first. Then paste the link here. Fans watch and chat here, and get in line to call you.</p>" +
      "<input class='w-in' id='gl-url' type='url' inputmode='url' placeholder='Paste your live link (https://…)' autocomplete='off'>" +
      "<div class='w-hint' id='gl-hint'></div>" +
      "<input class='w-in' id='gl-title' maxlength='80' placeholder='What are you doing? (optional) e.g. Q&A night 💜'>" +
      "<button class='w-btn w-btn-main w-block w-mt' id='gl-go'>🔴 I'm live</button>" +
      "<div class='w-or'><span>or plan one</span></div>" +
      (my ? "<div class='w-soon mine'><div><b>⏰ " + when(my.at) + "</b><span>" + esc(my.title || "Your next live") + "</span></div><button class='w-pill sm' id='gl-unplan'>Remove</button></div>" : "") +
      "<p class='w-help'>Put your next live on the schedule. Fans see it under “Up & coming” and can tap 🔔 Remind me.</p>" +
      "<div class='w-row'><input class='w-in' id='gl-when' type='datetime-local' value='" + local + "'><input class='w-in' id='gl-ptitle' maxlength='80' placeholder='What it is (optional)'></div>" +
      "<button class='w-btn w-block w-mt' id='gl-plan'>⏰ " + (my ? "Change my next live" : "Add to Up & coming") + "</button></details>";
    $("gl-url").addEventListener("input", function () {
      var x = parseLink(this.value), hint = $("gl-hint");
      if (!this.value.trim()) { hint.textContent = ""; return; }
      if (!x) { hint.textContent = "That doesn't look like a link. It should start with https://"; hint.className = "w-hint bad"; return; }
      hint.className = "w-hint ok";
      hint.textContent = x.embed ? "✓ " + PLAT[x.platform] + ": fans can watch right here." : x.note || ("✓ " + PLAT[x.platform] + ": fans get a button to watch there, then chat here.");
    });
    $("gl-go").onclick = goLive;
    $("gl-plan").onclick = function () {
      var at = new Date($("gl-when").value).getTime();
      if (!at || at < Date.now() - 60000) { toast("Pick a time in the future"); return; }
      db.ref("liveSchedule/" + me.uid).set({ name: String(myProfile.name || "Creator").slice(0, 60), photo: String(myProfile.photo || "").slice(0, 500), title: ($("gl-ptitle").value || "").trim().slice(0, 80), at: at })
        .then(function () { toast("⏰ You're on the schedule for " + when(at)); }, function (e) { toast("Couldn't save: " + e.message); });
    };
    var un = $("gl-unplan"); if (un) un.onclick = function () { db.ref("liveSchedule/" + me.uid).remove(); };
  }
  function goLive() {
    var url = $("gl-url").value.trim(), x = parseLink(url);
    if (!x) { toast("Paste your live link first"); return; }
    var btn = $("gl-go"); btn.disabled = true; btn.textContent = "Starting…";
    db.ref("lives/" + me.uid).set({
      url: url.slice(0, 300), platform: x.platform, title: ($("gl-title").value || "").trim().slice(0, 80),
      name: String(myProfile.name || me.displayName || "Creator").slice(0, 60), photo: String(myProfile.photo || "").slice(0, 500),
      price: Math.max(1, Math.min(10, Math.round(Number(myProfile.price) || 1))), startedAt: firebase.database.ServerValue.TIMESTAMP
    }).then(function () { location.href = "/watch/" + encodeURIComponent(me.uid); },
      function (e) { btn.disabled = false; btn.textContent = "🔴 I'm live"; toast(/permission/i.test(e.message) ? "Going live isn't turned on for your account yet." : "Couldn't start: " + e.message); });
  }


  /* ═════════ /watch/?v=<id> — a "while you wait" video in the theater ═════════ */
  function renderVideo(vid) {
    var list = fillerList(), i = -1;
    list.forEach(function (v, k) { if (v.id === vid) i = k; });
    if (i < 0) { history.replaceState(null, "", "/watch"); return renderList(); }
    fIdx = i;
    var v = list[i], others = sortedLives();
    document.title = (v.title || "Video") + " | Whisper+Me";
    $("w-share").hidden = true;
    $("w-main").innerHTML =
      "<div class='w-vtheater' id='w-vtheater'>" +
        "<a class='w-back' href='/watch/'>← " + esc(cfg.heading || "Live now") + "</a>" +
        (others.length ? "<a class='w-livebar' href='/watch/" + encodeURIComponent(others[0]) + "'><i class='w-dot'></i> " + esc(lives[others[0]].name) + " is live now · Watch →</a>" : "") +
        "<div class='w-stage" + (isTall(v) ? " tall" : "") + "'>" + fillerPlayer(v) + "</div>" +
        "<div class='w-info'><div class='w-info-tx'><b>" + esc(v.title || "Video") + "</b><small>" + esc(filler.title || cfg.labelWait || "Watch while you wait") + " · " + (i + 1) + " of " + list.length + "</small></div></div>" +
        "<div class='w-pills'>" +
          (list.length > 1 ? "<a class='w-pill main' href='/watch/v/" + encodeURIComponent(list[(i + 1) % list.length].id) + "'>⏭ Next video</a>" : "") +
          "<button class='w-pill' id='v-sound'>🔊 Sound</button>" +
          "<button class='w-pill' id='v-share'>🔗 Share</button>" +
          "<a class='w-pill' href='/watch/'>🔴 See who's live</a>" +
        "</div>" +
        (list.length > 1 ? "<h2 class='w-cat'>📺 More to watch</h2><div class='w-grid'>" + list.filter(function (x) { return x.id !== v.id; }).map(videoCard).join("") + "</div>" : "") +
      "</div>";
    $("v-share").onclick = function () { shareUrl(location.origin + "/watch/v/" + encodeURIComponent(v.id), "📺 " + (v.title || "Watch this") + " on Whisper+Me"); };
    $("v-sound").onclick = function () {
      var el = $("w-fvid"); if (el) { el.muted = !el.muted; this.textContent = el.muted ? "🔊 Sound" : "🔇 Mute"; return; }
      var fr = document.querySelector("#w-vtheater iframe"); if (fr && /youtube/.test(fr.src)) { fr.src = fr.src.replace("mute=1", "mute=0"); this.textContent = "🔊 On"; return; }
      toast("Tap the video to turn the sound on");
    };
    var el = $("w-fvid");
    if (el && list.length > 1) el.onended = function () { location.href = "/watch/v/" + encodeURIComponent(list[(i + 1) % list.length].id); };
  }

  /* ═════════ /watch/<id> — the theater ═════════ */
  var T = { url: "", line: [], following: false, hearts: null, chatOpen: true, offs: [] };
  function tOn(ref, ev, fn) { ref.on(ev, fn); T.offs.push(function () { ref.off(ev, fn); }); }

  function renderTheater() {
    $("w-main").innerHTML = "<div class='w-loading'><div class='w-spin'></div></div>";
    db.ref("lives/" + creator).on("value", function (s) {
      var v = s.val(); live = v;
      if (!v) { paintEnded(); return; }
      if (T.url !== v.url) { T.url = v.url; paintTheater(); } else { paintInfo(); paintPills(); }
    });
  }
  function paintEnded() {
    T.url = ""; T.offs.forEach(function (f) { f(); }); T.offs = [];
    document.title = "Live ended | Whisper+Me"; $("w-share").hidden = true;
    var next = soon[creator], others = sortedLives(creator);
    $("w-main").innerHTML = "<div class='w-empty w-ended'><div class='w-empty-ic'>🌙</div><b>This live has ended</b><span>Thanks for coming through. You can still call them or say hi on their profile.</span>" +
      (next ? "<div class='w-soon w-mt'><img src='" + esc(next.photo || DEF_PHOTO) + "' alt=''><div><b>Next live</b><span>" + esc(next.title || "") + "</span><small>⏰ " + when(next.at) + "</small></div><button class='w-pill sm' data-remind='" + esc(creator) + "'>🔔 Remind me</button></div>" : "") +
      "<div class='w-row w-mt'><a class='w-btn w-btn-main' href='/?openProfile=" + encodeURIComponent(creator) + "'>See their profile</a><a class='w-btn' href='/watch/'>Who else is live</a></div></div>" +
      (others.length ? "<h2 class='w-h2'>Live now</h2><div class='w-more-row'>" + others.map(morePill).join("") + "</div>" : fillerHTML("Watch something while you wait for the next live."));
    wireRemind(); wireFiller("Watch something while you wait for the next live.");
  }

  function paintTheater() {
    T.offs.forEach(function (f) { f(); }); T.offs = [];
    var v = live, x = parseLink(v.url) || { platform: v.platform, embed: "" }, mine = me && me.uid === creator;
    document.title = "🔴 " + v.name + " is live | Whisper+Me";
    $("w-share").hidden = false;
    var screen = x.embed
      ? "<iframe src='" + esc(x.embed) + "' allow='autoplay; encrypted-media; picture-in-picture; fullscreen' allowfullscreen title='Live stream'></iframe>"
      : "<div class='w-out'><span class='w-badge'>● LIVE on " + esc(PLAT[x.platform] || "social") + "</span><b>" + esc(v.name) + " is live on " + esc(PLAT[x.platform] || "their page") + "</b>" +
        "<span>" + esc(PLAT[x.platform] || "That app") + " doesn't let other sites show lives. Watch there, then come back to chat, react and call.</span>" +
        "<a class='w-btn w-btn-main' href='" + esc(v.url) + "' target='_blank' rel='noopener'>Watch on " + esc(PLAT[x.platform] || "their page") + " ↗</a></div>";
    $("w-main").innerHTML =
      "<div class='w-theater" + (T.chatOpen ? "" : " nochat") + "' id='w-theater' style=\"--ph:url('" + esc(v.photo || DEF_PHOTO) + "')\">" +
        "<div class='w-stage-wrap'>" +
          "<div class='w-stage" + (x.embed ? "" : " out") + "' id='w-stage'>" + screen + "<div class='w-hearts' id='w-hearts'></div></div>" +
          "<div class='w-info' id='w-info'></div>" +
          "<div class='w-pills' id='w-pills' role='toolbar' aria-label='Options'></div>" +
          "<div id='w-linebox'></div>" +
          (mine ? "<section class='w-panel w-mine' id='w-mine'></section>" : "") +
        "</div>" +
        (pillOn("chat") ? "<section class='w-chat' id='w-chat'>" +
          "<div class='w-chat-top'><b>Live chat</b><span id='w-watching'></span></div>" +
          "<div class='w-msgs' id='w-msgs'><div class='w-chat-empty'>Say hi 👋</div></div>" +
          "<form class='w-send' id='w-send'>" + (isMember()
            ? "<input class='w-in' id='w-text' maxlength='300' placeholder='Say something…' autocomplete='off'><button class='w-btn w-btn-main' type='submit' aria-label='Send'>Send</button>"
            : "<a class='w-btn w-btn-main w-block' href='/'>Join free to chat</a>") +
          "</form></section>" : "") +
      "</div>" +
      "<div id='w-morebox'></div>";
    paintInfo(); paintPills(); paintMore();
    startChat(); startPresence(); startHearts(); startFollow();
    if (mine) startMyLine(); else startFanLine();
  }

  function paintInfo() {
    var v = live, el = $("w-info"); if (!el || !v) return;
    var n = counts[creator] || 0;
    el.innerHTML = "<img src='" + esc(v.photo || DEF_PHOTO) + "' alt='' onerror=\"this.src='" + DEF_PHOTO + "'\">" +
      "<div class='w-info-tx'><b>" + esc(v.name) + " <span class='w-badge sm'>● LIVE</span></b>" +
      (v.title ? "<span>" + esc(v.title) + "</span>" : "") +
      "<small>on " + esc(PLAT[v.platform] || "social") + " · " + ago(v.startedAt) + (n > 1 ? " · 👁 " + n + " here" : "") + "</small></div>";
  }

  /* The option pills under the screen. Admin can hide any of them. */
  function paintPills() {
    var box = $("w-pills"); if (!box || !live) return;
    var mine = me && me.uid === creator, price = Math.max(1, Number(live.price) || 1), inLine = T.line.some(function (e) { return me && e[0] === me.uid; });
    var p = [];
    /* 📞 Calls ring the creator right away, so during a live they only show when the creator
       switched on "Take calls during my live". Otherwise fans get in line, and get a Call button
       when the creator taps Ready. */
    var callsLive = live.callsLive === true;
    if (pillOn("line") && !mine && !callsLive) p.push("<button class='w-pill" + (inLine ? " on" : " main") + "' data-act='line'>" + (inLine ? "🙋 In line ✓" : "🙋 Get in line to call · " + price + " coin" + (price > 1 ? "s" : "")) + "</button>");
    if (pillOn("call") && !mine && callsLive) p.push("<a class='w-pill main' href='/?openProfile=" + encodeURIComponent(creator) + "'>📞 Call now · " + price + " coin" + (price > 1 ? "s" : "") + "</a>");
    if (pillOn("line") && !mine && callsLive) p.push("<button class='w-pill" + (inLine ? " on" : "") + "' data-act='line'>" + (inLine ? "🙋 In line ✓" : "🙋 Get in line") + "</button>");
    if (pillOn("react")) p.push("<button class='w-pill heart' data-act='heart'>❤️ <span id='w-hcount'>" + (T.hearts || "") + "</span></button>");
    if (pillOn("notify") && !mine) p.push("<button class='w-pill" + (T.following ? " on" : "") + "' data-act='notify'>" + (T.following ? "🔔 Following ✓" : "🔔 Notify me") + "</button>");
    if (pillOn("chat")) p.push("<button class='w-pill w-only-wide" + (T.chatOpen ? " on" : "") + "' data-act='chat'>💬 Chat</button>");
    if (pillOn("share")) p.push("<button class='w-pill' data-act='share'>🔗 Share</button>");
    if (pillOn("profile")) p.push("<a class='w-pill' href='/?openProfile=" + encodeURIComponent(creator) + "'>👤 Profile</a>");
    p.push("<button class='w-pill' data-act='full'>⛶ Full screen</button>");
    if (pillOn("report") && !mine) p.push("<button class='w-pill quiet' data-act='report'>🚩 Report</button>");
    box.innerHTML = p.join("");
    box.querySelectorAll("[data-act]").forEach(function (b) { b.onclick = function () { act(b.dataset.act, b); }; });
  }
  function act(a, btn) {
    if (a === "share") return share();
    if (a === "heart") return sendHeart();
    if (a === "notify") return follow(creator, !T.following);
    if (a === "full") {
      var st = $("w-stage"); if (!st) return;
      var fs = st.requestFullscreen || st.webkitRequestFullscreen;
      var fr = st.querySelector("iframe");
      if (fs) fs.call(st); else if (fr && fr.webkitEnterFullscreen) fr.webkitEnterFullscreen(); else toast("Turn your phone sideways for a bigger picture");
      return;
    }
    if (a === "chat") {
      T.chatOpen = !T.chatOpen; var th = $("w-theater"); if (th) th.classList.toggle("nochat", !T.chatOpen);
      btn.classList.toggle("on", T.chatOpen); return;
    }
    if (a === "line") {
      if (!isMember()) return joinFirst("get in line for a call");
      var ref = db.ref("liveQueue/" + creator + "/" + me.uid);
      var inLine = T.line.some(function (e) { return e[0] === me.uid; });
      if (inLine) return ref.remove();
      ref.set({ name: String(myProfile.name || "Member").slice(0, 60), photo: String(myProfile.photo || "").slice(0, 500), ts: firebase.database.ServerValue.TIMESTAMP })
        .then(function () { toast("🙋 You're in line. We'll tell you when it's your turn."); }, function (e) { toast("Couldn't save your spot: " + e.message); });
      return;
    }
    if (a === "report") return report();
  }

  /* ❤️ hearts: one shared counter per live; everyone sees them float up. */
  var lastHeart = 0;
  function sendHeart() {
    floatHeart(true);
    if (!me) return;
    var now = Date.now(); if (now - lastHeart < 350) return; lastHeart = now;
    db.ref("liveHearts/" + creator).transaction(function (n) { return (Number(n) || 0) + 1; }).catch(function () {});
  }
  function floatHeart(mineToo) {
    var box = $("w-hearts"); if (!box) return;
    var h = document.createElement("i");
    h.textContent = ["❤️", "💜", "💖", "🔥", "😍"][Math.floor(Math.random() * 5)];
    h.style.left = (70 + Math.random() * 22) + "%"; h.style.animationDuration = (2.2 + Math.random() * 1.4) + "s";
    if (mineToo) h.className = "mine";
    box.appendChild(h); setTimeout(function () { h.remove(); }, 3800);
  }
  function startHearts() {
    tOn(db.ref("liveHearts/" + creator), "value", function (s) {
      var n = Number(s.val()) || 0;
      if (T.hearts !== null && n > T.hearts) { var d = Math.min(6, n - T.hearts); for (var i = 0; i < d; i++) setTimeout(floatHeart, i * 160); }
      T.hearts = n; var c = $("w-hcount"); if (c) c.textContent = n ? (n > 999 ? (n / 1000).toFixed(1) + "k" : n) : "";
    });
  }
  function startFollow() {
    if (!isMember() || me.uid === creator) return;
    tOn(db.ref("liveFollows/" + creator + "/" + me.uid), "value", function (s) { T.following = !!s.val(); paintPills(); });
  }

  /* 🚩 report */
  function report() {
    if (!isMember()) return joinFirst("report a live");
    var reasons = ["Nudity or sexual stuff", "Hate or bullying", "Scam or asking for money", "Not really live / wrong link", "Someone under 18", "Something else"];
    var m = document.createElement("div"); m.className = "w-modal";
    m.innerHTML = "<div class='w-modal-box'><h3>🚩 Report this live</h3><p class='w-help'>Only the Whisper+Me team sees this. What's wrong?</p>" +
      reasons.map(function (r, i) { return "<label class='w-radio'><input type='radio' name='rr' value='" + i + "'" + (i === 0 ? " checked" : "") + "> " + esc(r) + "</label>"; }).join("") +
      "<input class='w-in w-mt' id='rr-more' maxlength='200' placeholder='Anything else? (optional)'>" +
      "<div class='w-row w-mt'><button class='w-btn' id='rr-x'>Cancel</button><button class='w-btn w-btn-red' id='rr-go'>Send report</button></div></div>";
    document.body.appendChild(m);
    m.onclick = function (e) { if (e.target === m) m.remove(); };
    $("rr-x").onclick = function () { m.remove(); };
    $("rr-go").onclick = function () {
      var r = reasons[Number((m.querySelector("input[name=rr]:checked") || {}).value || 0)];
      var more = ($("rr-more").value || "").trim();
      db.ref("liveReports").push({ creator: creator, by: me.uid, name: String(live && live.name || "").slice(0, 60), reason: (r + (more ? ": " + more : "")).slice(0, 300), ts: firebase.database.ServerValue.TIMESTAMP })
        .then(function () { m.remove(); toast("Thanks. The team will look at it right away."); }, function (e) { toast("Couldn't send: " + e.message); });
    };
  }

  /* 💬 chat (room "live_<creator>", trimmed by the server like every room) */
  function startChat() {
    if (!pillOn("chat")) return;
    var room = "live_" + creator.replace(/[^\w-]/g, "").slice(0, 60), first = true;
    tOn(db.ref("chat/" + room).limitToLast(60), "value", function (s) {
      var box = $("w-msgs"); if (!box) return;
      var near = box.scrollHeight - box.scrollTop - box.clientHeight < 80, html = "";
      s.forEach(function (c) {
        var m = c.val() || {}; if (!m.text) return;
        var host = m.uid === creator;
        html += "<div class='w-msg" + (host ? " host" : "") + (me && m.uid === me.uid ? " me" : "") + "'><b>" + esc(m.name || "Someone") + (host ? " <i>host</i>" : "") + "</b> " + esc(m.text) + "</div>";
      });
      box.innerHTML = html || "<div class='w-chat-empty'>Say hi 👋</div>";
      if (near || first) box.scrollTop = box.scrollHeight; first = false;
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

  function startPresence() {
    if (!me) return;
    var ref = db.ref("livePresence/" + creator + "/" + me.uid);
    ref.onDisconnect().remove(); ref.set(firebase.database.ServerValue.TIMESTAMP).catch(function () {});
    T.offs.push(function () { ref.remove().catch(function () {}); });
  }

  /* 🙋 the line (fans) */
  function startFanLine() {
    tOn(db.ref("liveQueue/" + creator), "value", function (s) {
      var line = []; s.forEach(function (c) { line.push([c.key, c.val() || {}]); });
      line.sort(function (a, b) { return (a[1].ts || 0) - (b[1].ts || 0); });
      T.line = line; paintPills();
      var box = $("w-linebox"); if (!box || !me) return;
      var pos = -1; line.forEach(function (e, i) { if (e[0] === me.uid) pos = i; });
      var price = Math.max(1, Number(live.price) || 1);
      if (pos >= 0 && line[pos][1].ready) {
        box.innerHTML = "<div class='w-up'><b>📞 You're up! " + esc(firstName(live.name)) + " is ready for you.</b><a class='w-btn w-btn-main w-block w-pulse' href='/?openProfile=" + encodeURIComponent(creator) + "'>Call now · " + price + " coin" + (price > 1 ? "s" : "") + "</a></div>";
      } else if (pos >= 0) {
        box.innerHTML = "<div class='w-inline'><span>🙋 You're <b>#" + (pos + 1) + "</b> in line. When " + esc(firstName(live.name)) + " is ready for you, a <b>Call now</b> button shows up here and we send you an alert. You only pay when they answer.</span></div>";
      } else box.innerHTML = "";
    });
  }

  /* 🔴 the creator's own controls */
  function startMyLine() {
    var box = $("w-mine");
    tOn(db.ref("liveQueue/" + creator), "value", function (s) {
      var line = []; s.forEach(function (c) { line.push([c.key, c.val() || {}]); });
      line.sort(function (a, b) { return (a[1].ts || 0) - (b[1].ts || 0); });
      box.innerHTML =
        "<div class='w-mine-top'><b>🔴 You're live</b><span>Share your link so fans can find you.</span></div>" +
        "<div class='w-row'><button class='w-btn' id='me-share'>🔗 Share link</button><button class='w-btn w-btn-red' id='me-end'>End live</button></div>" +
        "<label class='w-switch'><input type='checkbox' id='me-calls'" + (live && live.callsLive ? " checked" : "") + "><span><b>📞 Take calls during my live</b><small>Off: fans get in line and you tap Ready when you can talk. On: fans can call you right now (your phone rings during the live).</small></span></label>" +
        "<h3>🙋 Your line <span>" + (line.length ? line.length + " waiting" : "") + "</span></h3>" +
        (line.length ? "<ol class='w-line'>" + line.map(function (e) {
          var f = e[1];
          return "<li><img src='" + esc(f.photo || DEF_PHOTO) + "' alt='' onerror=\"this.src='" + DEF_PHOTO + "'\"><b>" + esc(f.name || "Member") + "</b>" +
            (f.ready ? "<span class='w-ok'>Told ✓</span><button class='w-link' data-done='" + esc(e[0]) + "'>Done</button>"
                     : "<button class='w-btn w-btn-main sm' data-ready='" + esc(e[0]) + "'>Ready</button>") + "</li>";
        }).join("") + "</ol><p class='w-help'>Tap <b>Ready</b> and that fan gets an alert to call you now. Tap <b>Done</b> after you've talked.</p>"
          : "<p class='w-help'>When fans get in line for a call, they show up here. Tap <b>Ready</b> when you can take the next one.</p>");
      box.querySelectorAll("[data-ready]").forEach(function (b) { b.onclick = function () { db.ref("liveQueue/" + creator + "/" + b.dataset.ready + "/ready").set(Date.now()).catch(function (e) { toast(e.message); }); }; });
      box.querySelectorAll("[data-done]").forEach(function (b) { b.onclick = function () { db.ref("liveQueue/" + creator + "/" + b.dataset.done).remove(); }; });
      $("me-share").onclick = share;
      $("me-calls").onchange = function () {
        var on = this.checked;
        db.ref("lives/" + creator + "/callsLive").set(on).then(function () { toast(on ? "📞 Fans can call you now" : "🙋 Fans get in line instead"); }, function (e) { toast(e.message); });
      };
      $("me-end").onclick = function () {
        var btn = this;
        if (!btn.dataset.armed) { btn.dataset.armed = "1"; btn.textContent = "Tap again to end"; setTimeout(function () { delete btn.dataset.armed; btn.textContent = "End live"; }, 3000); return; }
        Promise.all([db.ref("lives/" + creator).remove(), db.ref("liveQueue/" + creator).remove()])
          .then(function () { toast("Live ended. Great show 💜"); }, function (e) { toast(e.message); });
      };
    });
  }

  function paintMore() {
    var box = $("w-morebox"); if (!box) return;
    var others = sortedLives(creator);
    box.innerHTML = others.length ? "<h2 class='w-h2'>More live now</h2><div class='w-more-row'>" + others.map(morePill).join("") + "</div>" : "";
  }

  function share() {
    if (!creator && !$("w-vtheater")) return shareUrl(location.origin + "/watch", cfg.listShare || "🔴 Watch creators live on Whisper+Me. Chat with them and get in line to talk 1-on-1 👇");
    var url = location.origin + "/watch" + (creator ? "/" + encodeURIComponent(creator) : "");
    var name = live ? live.name : "";
    var text = live ? String(cfg.shareText || "🔴 {name} is live. Watch and talk with them on Whisper+Me").replace(/\{name\}/gi, name) : "🔴 Live on Whisper+Me";
    shareUrl(url, text);
  }
  function shareUrl(url, text) {
    if (navigator.share) navigator.share({ title: "Whisper+Me", text: text, url: url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text + " " + url).then(function () { toast("Link copied. Paste it anywhere."); });
    else prompt("Copy this link", url);
  }

  /* ── Start ── */
  function boot() {
    db = firebase.database();
    var vm = location.pathname.match(/^\/watch\/v\/([\w-]+)/);
    var m = vm ? null : location.pathname.match(/^\/watch\/([^\/?#]+)/);
    creator = m ? decodeURIComponent(m[1]).replace(/[^\w-]/g, "") : (new URLSearchParams(location.search).get("c") || "").replace(/[^\w-]/g, "");
    var videoId = vm ? vm[1] : "";
    $("w-share").onclick = share;
    var started = false;
    /* Shared lists (small): everyone live, the "watching" counts, and Coming up. */
    db.ref("lives").on("value", function (s) { lives = s.val() || {}; if (started) { if (creator) paintMore(); else paintList(); } });
    db.ref("livePresence").on("value", function (s) { var c = {}; s.forEach(function (x) { c[x.key] = x.numChildren(); }); counts = c; if (started) { if (creator) { paintInfo(); var w = $("w-watching"); if (w) w.textContent = (counts[creator] || 0) > 1 ? counts[creator] + " here" : ""; } else paintList(); } });
    db.ref("liveSchedule").orderByChild("at").limitToFirst(20).on("value", function (s) { soon = s.val() || {}; if (started && !creator) paintList(); });
    db.ref("liveFiller").on("value", function (s) { filler = Object.assign({ on: false, list: {} }, s.val() || {}); if (started && !creator && !$("w-vtheater")) paintList(); });
    firebase.auth().onAuthStateChanged(function (u) {
      me = u;
      if (!u) { firebase.auth().signInAnonymously().catch(function () { go(); }); return; }  /* guests can watch and read */
      Promise.all([
        db.ref("users/" + u.uid).once("value").then(function (s) { myProfile = s.val() || {}; }, function () {}),
        db.ref("liveSettings").once("value").then(function (s) { cfg = Object.assign(cfg, s.val() || {}); }, function () {}),
        db.ref("liveFiller").once("value").then(function (s) { filler = Object.assign({ on: false, list: {} }, s.val() || {}); }, function () {})
      ]).then(go, go);
    });
    function go() {
      if (started) return; started = true;
      var vid = videoId || (new URLSearchParams(location.search).get("v") || "").replace(/[^\w-]/g, "");
      if (creator) renderTheater(); else if (vid) renderVideo(vid); else renderList();
    }
  }
  if (window.firebase && firebase.apps && firebase.apps.length) boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();
