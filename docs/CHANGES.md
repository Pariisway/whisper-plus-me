# Whisper+Me social upgrade

Branch `social-upgrade`. This rebuild turns the front door, the profile, and the admin into a social app, and closes several security holes found along the way.

## What changed

| Area | Before | Now |
|---|---|---|
| **Landing / sign-in** | "Your Voice. Your Sanctuary." safe-space page, Organization button, date-ticket banner | Full-screen live background: a **video playlist**, a **picture**, or a **solid color**. Headline "Talk. Go live. Meet up.", a live "N people online" counter, Google first, email sign-in tucked under one button, "Peek inside first" for guests, and an optional **🔇 Tap for sound** button. The Organization button and the Dates banner are gone from the home page. |
| **Profile screen** (was "Dash") | One long form | 👤 **Profile** tab with 4 simple tabs: **Profile** (photo, name, bio, links), **Wallet** (coins, earnings, payouts), **Calls** (on/off switch, price buttons, call alerts), **More** (help, support, log out). A progress bar shows the next step to finish your profile. The phone frame shows "how others see you". Photos upload the moment you pick them and are shrunk first, so they load fast for everyone. |
| **Member card** | Small popup | Cover photo, bio, call count, safe social links, **📞 Call**, **⭐ Invite to an M&G**, **Share**. |
| **Admin** (`/admin.html`) | One long page of tables, browser pop-ups | MergeChat-style layout: top emoji tabs (🏁 Start here · 📡 Live now · 👥 People · 💰 Money · 🎬 Landing page · 📢 Announce · 💬 Rooms · 🛡️ Safety · ⭐ M&G · 🧾 Activity), "What do you want to do?" tiles, a "Needs your attention" list, "At a glance" numbers, and a "How the site fits together" map. Simple/Full layout switch. Every confirmation is an in-page dialog. The activity log is saved, so it survives a refresh. |
| **Landing page manager** (new, Admin → 🎬) | none | Upload videos or pictures (or paste links), reorder, remove, shuffle, seconds per picture, darkness slider, sound-button switch, headline and subline, phone/computer preview, then **🚀 Publish**. |

## ✉️ Cleaner emails + "your earnings are waiting" (Dec 17, latest)

Normal deploy: `./update.sh "Cleaner emails"` (only functions-nights changed).

- **All site emails now come from support@whisperplusme.com** through Resend (the name and address in Admin → Email members → Settings). If Resend fails, Gmail is the backup.
- **New plain design.** White card, no color banner, no emoji in subjects, one button, and a short footer saying why the email came. Bulk emails use the same look.
- **Confirm-email and reset-password emails are ours now.** Firebase's built-in ones came from a firebaseapp.com address under the old project name ("Convoy Chat"). They're limited to 3 an hour per email address, and a reset request never reveals whether an email has an account.
- **"Your earnings are ready" email:** anyone with $50+ in earnings and no payout setup gets one around noon. They get it again after 30 days if still not set up, 3 times at most. The button opens Profile → Wallet.

## 🪙 Coin bar + payments review (Dec 16)

Deploy with **`./update.sh "Coin bar and payment fixes" --money`**. The coin webhook and the payout setup link are in the main functions.

- **🪙 Coin bar under the menu:** your balance and one-tap packs (5 · $15, **10 · $30**, 25 · $75, More → Profile). Guests see "Join free". Admin → 💰 Money → 🪙 Coin bar turns it on or off and sets the 3 packs and the word for coins. Packs start at 5 because the card fee is 30¢ + 2.9% per purchase.
- **Fixed: buyers with no name lost their coins.** The coin webhook checked `users/{uid}/name`, so someone who paid before setting a name got no coins, and the purchase was still marked done. It now checks the account itself. If the account is truly gone, the purchase is listed under `coinPurchases/orphaned` so you can refund it in Stripe.
- **Coins show up even if the webhook is slow or broken.** Coming back from Stripe, the app asks the new `confirmCoinCheckout` function, which checks the payment with Stripe directly and adds the coins. It uses the same "claim" as the webhook, so coins are never added twice.
- **Purchase records use the amount actually paid** (Stripe's total), not qty × $3.
- **The "new coin purchase" email to you works.** The webhook was missing the Gmail secret, so it failed quietly.
- **Payout setup asks Stripe for the "transfers" ability** (US Express accounts). Payouts check that it's active before sending, with a clear "Stripe still needs info from them" message if not.

## 🔗 Share the Live page (Dec 15, latest)

- **🔗 Share** buttons for the Live section itself: on the app's 🔴 Live screen (top right), and on whisperplusme.com/watch ("Share the Live page", plus the Share button in the top bar). They post whisperplusme.com/watch with a message about what Live is.
- **All sharing in one place: Admin → 🔗 Share → 🔴 Live sharing** (moved there from Live settings, next to the room, profile and M&G share messages and page previews): set the share messages, preview titles and lines, and **upload the picture** that shows when the Live page link is posted (best size 1200 × 630). "Use the default" goes back to the site's regular picture.

## 🔗 Live sharing + safer calls during a live (Dec 15, latest)

- **Each live link has its own preview.** whisperplusme.com/watch/<creator> now shows the creator's profile card picture and "🔴 Tiara Marie is live now" (with their title) in texts, Facebook, X and iMessage. Before the live it says "⏰ … goes live soon", and when they're not live it says "… on Whisper+Me". The Live page link and each video link (/watch/v/<id>, with the YouTube thumbnail) get their own previews too. The `watchOG` server function serves every /watch address; /watch.html is the fallback if it ever fails.
- **Share wording is editable** in Admin → 📡 Live now → ⚙️ Live settings → 🔗 Sharing: the Share message, and the preview titles and lines for live, going live soon, not live, and the Live page. Use {name} for the creator's name.
- **🔗 Share on "while you wait" videos.**
- **📞 Calls no longer ring a creator mid-live by surprise.** During a live, the main button is **🙋 Get in line to call · N coins**. When the creator taps Ready, that fan gets the **Call now** button and an alert. Creators can flip **📞 Take calls during my live** on their page to show Call now to everyone. Fans only pay if the creator answers.

## 🗂️ Live categories, no more sign-in flash, menu order (Dec 15, latest)

- **No more sign-in screen on refresh.** The page was drawn before Firebase finished remembering who you are, so the sign-in page flashed first. Now, if you were signed in last time, a small loading ring shows for that moment instead. If Firebase hasn't answered within 5 seconds, the sign-in page shows as before.
- **Menu:** Phone · Chat · **Live** · **M&G** · Map · Profile.
- **Three categories** on the app's 🔴 Live screen (pill cards) and on whisperplusme.com/watch (small profile cards):
  - **🔴 Live**: creators streaming now
  - **⏰ Up & coming**: scheduled lives, each with 🔔 Remind me
  - **📺 Watch while you wait**: the videos you add in Admin. YouTube videos show their own thumbnail; TikTok, Instagram and uploads get a colored tile.
- **Tapping a video** opens it in the big theater (whisperplusme.com/watch/?v=…) with ⏭ Next video, 🔊 Sound, 🔴 See who's live, and "More to watch" cards. If someone is live, a red bar on top links to them. Uploaded MP4s roll to the next video by themselves.
- **Admin → 📡 Live now → ⚙️ Live settings → Words:** you can rename the three sections.

## 🔧 Map fix, Live next to M&G, 📺 videos while nobody's live (Dec 15, latest)

- **Map works again.** With six screens, the one opposite the screen you picked was being drawn in the middle on top of it. Tapping Map showed the Live screen. Far-away screens are now hidden.
- **Menu order:** Phone · Chat · M&G · **Live** · Map · Profile.
- **📺 While nobody's live** (Admin → 📡 Live now):
  - Turn it on, set the title, and add videos by pasting a YouTube, TikTok or Instagram link, or by uploading an MP4. You can reorder or remove them.
  - When nobody is streaming, the Live page plays them in the big theater, with pills to pick a video, ⏭ Next and 🔊 Sound. Uploaded MP4s roll to the next one by themselves.
  - They also show when a live ends.
  - The app's Live screen shows a "▶ Watch while you wait" button.
  - Links play from YouTube, TikTok or Instagram for free. Uploaded MP4s are downloaded from your storage on every view, so keep them short.

## 📺 Live screen + theater (Dec 15, latest)

- **New 🔴 Live screen in the app**, right after Phone in the menu. It shows pill cards of everyone live right now (photo with a LIVE ring, name, what they're doing, platform, 👁 how many are watching here), then **Coming up**, then **🔴 Go live** for approved creators. Tap a pill to open the theater. Guests can open it too.
- **whisperplusme.com/watch:** every live as a **profile card** (2 across on phones), the ⭐ Featured creator first, then **⏰ Coming up** with **🔔 Remind me**. Creators can **go live** or **plan their next live** at the bottom.
- **The theater (/watch/<id>):**
  - A big screen with the neon edge and a soft glow from the creator's photo.
  - Under it: the creator's name, LIVE, time live and 👁 count.
  - **Option pills:** 📞 Call · 🙋 Get in line · ❤️ Hearts (they float up on everyone's screen) · 🔔 Notify me · 💬 Chat (on computers it hides the chat for a wider screen) · 🔗 Share · 👤 Profile · ⛶ Full screen · 🚩 Report.
  - Live chat sits on the right on computers and below on phones, and a **More live now** row sits at the bottom.
- **For viewers:**
  - **🔔 Notify me** means you always get an alert when that creator goes live, even if site-wide alerts are off.
  - **🚩 Report** lets you pick a reason, and the report goes straight to your dashboard.
  - When a live ends, the page shows their **next live** (with Remind me) and who else is live.
- **Admin → 📡 Live now:**
  - Live list with End.
  - **🚩 Reports**: Look, End live, Ban or Dismiss. They also show in "Needs your attention" and on the tab's badge.
  - **⏰ Coming up**: add or remove any creator's next live.
  - **⚙️ Live settings**: who can go live, the ⭐ Featured creator, alert everyone on or off, show the 🔴 Live screen in the app on or off, the words on the Live page (title, line under it, "nobody's live" message), and which buttons show under the big screen.

## 🔴 Live Lounge (Dec 15, latest)

Creators go live on TikTok, Instagram, YouTube, Twitch or Kick like they already do. Whisper+Me becomes where fans **watch, chat and get in line to call them**. It uses no video minutes of yours: the stream plays from YouTube's or Twitch's own servers.

- **whisperplusme.com/watch:** who's live now. Approved creators see **🔴 Go live** there. They paste their live link, add an optional title, and tap **I'm live**. There's also a **🔴 Go live** button in their 👤 Profile.
- **whisperplusme.com/watch/<id>:** the Lounge.
  - YouTube, Twitch, Kick and Facebook lives play right on the page.
  - TikTok and Instagram don't allow other sites to show lives, so the page shows a big "Watch on TikTok ↗" button instead.
  - Below the stream: live chat, **📞 Call** (the normal paid call) and **🙋 Get in line for after the live**.
- **Creator view:** Share link, End live, and their line. Tapping **Ready** alerts that fan ("You're up!") with a Call now button, and **Done** clears them.
- **Alerts:** when an approved creator goes live, everyone with alerts on gets "🔴 Tiara is live now", at most once per creator every 6 hours. You can turn this off in admin.
- **In the app:** a "🔴 Live now" strip of faces appears above the member cards only while someone's live. The phone screen shows "🔴 Live now · Watch" on that person.
- **Admin → 📡 Live now → 🔴 Creators live from social media:** see who's live, open their stream, End a live, choose who can go live (only creators you approve, or any confirmed member), and turn alerts on or off. To approve someone: 👥 People → Open → **🔴 Let them go live**.
- Lives left on for 10 hours end automatically. Lines and counts clear when a live ends.

## ✉️ Reaching members (Dec 9, latest)

- **✉️ Email one person:** People tab → **✉️ Email** on any member, or **Open → ✉️ Email them**. It comes from your support address, and replies land in your support inbox. Quick starters: Personal hello, Ask them to host, Need help?
- **{name} in emails:** type `{name}` and each person sees their own first name. People with no real name get "there" ("Hey there,"). A dangling "{name}," is just dropped.
- **Pick who gets it:** everyone; people away 7+ or 30+ days; new people (last 7 days); people missing a photo or bio; people who've never had a call; creators; people online right now. It shows how many people match before you send.
- **Ready-made messages:** We miss you, Finish your profile, Someone's live tonight, Welcome, Get paid to talk, Meet & greet. Each one also picks the right group. Parts in [brackets] must be filled in before it will send to everyone.
- Banned members never get mass emails.

## 🛡️ Security + bill protection, ✨ new look, 📧 email members (Dec 2026, latest)

Deploy with **`./update.sh "Security, new look, email members" --money`**. The `--money` part is needed this time because two fixes live in the main functions.

**Security fixes**
- **Coin theft through fake calls (serious).** Before this, any member could write a made-up call record naming someone else as the caller and themself as the person called, mark it answered, then ask the server to settle it. That took the other member's coins and paid them out as earnings. Now only calls the server started can be charged (`completeCallPayout`). The database also refuses new call records from browsers, and once a call exists nobody can change who's on it, the price or the start time. Only the person being called can mark it answered.
- **Member room price swap.** A room owner could raise the price (up to 100 coins) a moment before someone tapped Enter. Now the server checks that the price is still the one the member saw.
- **Chat photos.** Guests (throwaway accounts) can no longer upload. Photos must be pictures, under 2 MB, and saved under the uploader's own name. Chat messages can only show pictures from your own storage, so nobody can drop tracking images from other sites into rooms. Field sizes are capped too.
- **Public emails.** Members can no longer write their email onto the public profile. It's kept private, as it already was for new sign-ups.
- **Presence records** can only hold the room, guest flag and time.

**Lower bills**
- `cleanupStalePresence` used to download nearly the whole member list every 5 minutes (288 times a day). Now it reads only the members marked online.
- Chat photos are shrunk to about 1280px before upload: about 200 KB instead of up to 5 MB, for every person who sees them.
- Live-mic listening pauses after 20 minutes with no taps (calls and your own mic are never cut). That saves Agora minutes on tabs left open. Any tap starts it again.
- Each visit loads the 600 most recent members, not 1,500, and reads the last 15 calls, not the whole call history.
- No main function can run more than 10 copies at once (Nights already had this).
- Old rate-limit logs (`agoraTokenLog`, `checkoutLog`) are cleared daily.

**New look** (Admin → 🎬 Landing page → ✨ App look)
- A bigger phone that fits the window, with a slowly color-shifting neon ring. You can set it on or off, its 3 colors, its speed, rainbow drift, and the size (Normal, Large, Extra large).
- The phone screen shows one clear person: online status, ✓ for confirmed accounts, short bio, **📞 Call · N coins**, a "See profile" link and a "2 / 14" counter. People online now come first. The fake "Whisper+Me" card while loading is gone.
- The crowded "How Whisper+Me Works" box is replaced by a heading you set in admin ("Talk 1-on-1 with creators & local stars"), an "N online now" pill and a one-line 3-step strip, which you can hide.
- Readable tab labels in a glass bar. "SYSTEM ACTIVE" is gone.
- New default landing headline: "Your favorite people. One call away." If you saved your own headline in admin, yours still shows. Change it in 🎬 Landing page → Words on the page.
- On computers the sign-up box sits higher, and the cookie notice moves to the corner.

**📧 Email members** (Admin → 📢 Announce). See **EMAIL-SETUP.md**. It sends through Resend under your daily limit, with an unsubscribe link and a mailing address in every email, plus test send, pause and stop.

## ⚡ Faster first load (PageSpeed) (latest)

- Firebase scripts load with `defer`, so the page isn't held up while they download; push setup runs once they're ready.
- AdSense and the Facebook SDK load after the first tap/scroll, or 5 s after the page loads (they were the biggest "unused JavaScript" and main-thread cost). Google Analytics still starts right away.
- The Cinzel font no longer blocks the first paint (it was an `@import` inside style.css).
- Long-term caching: `tools/stamp-assets.js` (run by deploy.sh) adds a fingerprint `?v=` to app.js, dates.js, profile.js, landing.js, install.js and style.css in index.html; those files are cached for a year and refresh the moment they change. Pictures are cached 30 days.
- Security headers: HSTS, Cross-Origin-Opener-Policy (Google sign-in popups still work), X-Frame-Options (embeds still work on other sites).
- Smaller header icon, live-dot pulse runs on the GPU, second landing video no longer downloads up front.
- `/llms.txt` describes the site for AI assistants (ChatGPT, Gemini, Perplexity).

## 🖼️ Bigger share pictures, searchable profiles, rooms removed

- **Share pictures**: "Share as a picture" stories now fill the whole 1080×1920 frame (no empty band at the bottom); photos are larger on every story and on link previews. The "Take me out" / date-ideas story shows one big package with two below.
- **Profiles in Google**: `/u/{uid}` pages with a photo or bio can be indexed (ProfilePage data, Instagram/X/website linked) and are listed in `/sitemap.xml`. Bare and banned profiles stay out; banned members' pages now say "isn't available". Privacy Policy says so.
- **Rooms removed** from the built-in list, link-in-bio page and embeds: Gang Stalking Help, Spicy, Hot Dates, Sugar.

## 🔎 Search engines (SEO), App Check, review fixes

- **Topic room pages** `/rooms/` and `/rooms/{slug}/` (static files in `public/rooms/`, style in `public/pages.css`): one page per room (vent, anxiety, grief, night owls, open mic, LGBTQ+, astrology, tarot…) with real content, FAQ, crisis-line note on support rooms, and a "Join free" button to `/?room={id}`. Gang-stalking, 18+ and the 18–25 room have no pages.
- **Live sitemap** `/sitemap.xml` (function `sitemap`): fixed pages, room pages, and every M&G and Connect Me on sale right now. Submit it once in Google Search Console and Bing Webmaster Tools.
- **Event data**: live M&G (`/m/`) and Connect Me (`/c/`) pages carry schema.org Event data (date, city, price, sold out) so Google can show them as events. Private addresses never appear. Ended ones, "take me out" links and member profiles are `noindex` (profiles: flip `INDEX_PROFILES` in `share.js`).
- **Home page**: new title/description, Organization + WebSite + WebApplication data, plain-HTML content for crawlers that don't run JavaScript (replaces the hidden text Google treats as spam), and a "Find your people" section on the landing page linking to rooms and date ideas.
- **Share picture** `og-image.jpg` 1200×630, 119 KB (was a 2 MB PNG at the wrong size; WhatsApp skips previews over ~300 KB). `og-image.png` replaced by a 271 KB version. Background `bbg.jpg` 44 KB (was 700 KB PNG).
- **App Check** with the reCAPTCHA Enterprise key on every page that talks to Firebase (`firebase.js`, admin, `/nights`).
- **Fixes**: profile embed could run a script from a crafted photo link; embeds crashed where storage is blocked; push toasts showed text as HTML; zoom was locked (accessibility); "Rainbow Youth" on an 18+ site renamed "Rainbow 18–25"; About page: removed ad boxes that could never fill, "teenager" wording, and "end-to-end encrypted" claim; Terms no longer carries an old copy of the Privacy Policy; Privacy now discloses analytics, AdSense cookies, Meta and reCAPTCHA.
- **Removed**: `diagnose.html` (old test page asking for login tokens), static `sitemap.xml`, ~140 unused style rules (old landing page; screens checked pixel-for-pixel).

## 🙋 Take me out, date ideas page, tidy repo

- **Take me out**: Connect Me has "🙋 Ask someone to take me out" (all packages: `/connect?ask={uid}`) and "🙋 Ask to be taken" on each package (`/c/{id}?ask={uid}`). The shared picture and page say "{Name} wants to go" with a "Take {name} out" button. Whoever buys it pays; the asker gets the other spot as an invite right away (push + email) and can Accept or "Not this time" (`declineConnect`), which opens the spot back up for the buyer.
- **💡 Share date ideas**: `/connect` is a public "No date ideas? Start here" page listing every live package, with its own preview picture (`/s/l/connect/card.png`).
- **Repo cleanup**: removed unused copies at the top level (`index.html`, `manifest.json`, `og-image1.png`, `robots.txt`, `sitemap.xml`, `ads.txt`, empty `package-lock.json`, `extra/`) and the broken `public/ring.mp3`. Notes moved to `docs/`. New `README.md`, `deploy.sh` and `update.sh`.

## 🚀 Launch-ready: Connect Me ad links, ad tracking, purchase safety net

- **Public Connect Me links** `/c/{id}` (function `dealPage`): an app-style page with Get it / Send it to your date, and an app-style picture for link previews and stories (`/s/c/{id}/card.png`, `story.png`). "↗ Send it to your date" on every package.
- **Ad visitors**: a new visitor from a package or M&G link sees it at the top of the sign-up page, and it opens again right after they sign up (also for guests who tap "Get it").
- **Ad tracking**: links with `?utm_source=…&utm_campaign=…` (or `?ref=`) are remembered for 30 days and saved with the sign-up (`userSrc/`) and with every M&G / Connect Me purchase. Admin → Money → Sales → **Where sales come from**. Admin → Connect Me / M&G → **📣 Ad link** builds a tagged link per place you advertise.
- **Purchase safety net**: after paying, the app asks Stripe directly (`confirmCheckout`), so a slow or missing Stripe webhook never leaves a buyer without a ticket. It can't count twice.
- **Fixed**: a brand-new account buying in its first seconds could get "Enter your birth year" with no box to type it; now the box appears and it tries again.

## 🛡️ Chargebacks, 3-minute calls enforced, real bans, App Check ready

- **Chargebacks** (`onDispute` in the nights webhook). When a card payment is disputed: the account is frozen (sign-in disabled, signed out everywhere), unspent coins are taken back, the creators' share of spent coins comes out of their *unpaid* earnings (newest calls first), M&G payouts are held, and you get a push + email. Admin → 💰 Money → 🛡️ Chargebacks lists them with a Stripe link and Unfreeze. A "possible stolen card" warning (before a dispute) freezes the account and tells you to refund it, which avoids the $15 fee.
  **Stripe setup (once):** Developers → Webhooks → the endpoint for `nightsStripeWebhook` → add events `charge.dispute.created`, `charge.dispute.closed`, `radar.early_fraud_warning.created`.
- **Calls end at 3 minutes for real.** The voice pass now comes from `callToken` (nights): it only works for the two people on the call and runs out 3 min + 45 s after answering, so the voice service drops the call even if someone edits the page. `generateAgoraToken` (default) refuses call channels; deploy it once with `firebase deploy --only functions:default:generateAgoraToken`.
- **Bans really lock people out** (`banSync`): Ban/Unban in admin now disables/enables their sign-in too.
- **Coin sales were counted twice** in the sales chart and the Coin purchases total; fixed.
- **App Check (bot protection)** is wired in `public/firebase.js`; it does nothing until you paste a reCAPTCHA v3 site key there.

## 📞 Ringing fixed for good: no more dings after hang-up

- **Why it kept dinging:** the server waited between re-rings inside one function (~30 s). Google treats a slow database event as undelivered and sends it again, and each re-send started ringing again without checking whether the call had ended.
- **Now:** every ring is its own quick step (`callRing` for the first, `ringAgain` asked for by the caller's app every 9 s for rings 2-4). Each one re-reads the call, is claimed once (`callAlerts/{id}`), and stops the moment the call isn't ringing. Each alert expires 50 s after the call started; a late one shows as a quiet "Missed call".
- **Decline on the lock screen** now ends the call even with the site closed (`/api/declineCall`, one-time key per call), so the caller sees it right away.

## 🔗 Share cards that look like the app + incoming calls fixed

- **Calls ring with the site closed (fixed).** The incoming-call push carried a field named `from`, which Firebase push doesn't allow, so Google rejected every one (only the "missed call" push got through). It's now `callerUid`, and the tests check every push the way Google does.
- **Link previews look like the app.** `/s/u/{uid}/card.png` and `/s/m/{id}/card.png` (function `shareImage`) draw the profile screen or M&G poster with the buttons on it. Texts, Facebook, X, WhatsApp and Discord show this picture.
- **Landing pages with real buttons.** `/u/{uid}` (function `profilePage`, replaces `profileOG`) and `/m/{id}` show the profile or M&G with buttons: Call, See full profile, M&Gs / live room, Share, Join free.
- **New share sheet** in the app: preview of the card, Share link, **Share as a picture** (1080×1920 story image with a QR code, for Instagram/TikTok/Snapchat stories), and one-tap Text, WhatsApp, Facebook, X, Instagram, TikTok, Snapchat and Email.

## 🕘 Call log, Home Screen app, emails, ratings, 21+ ID, sales charts

- **Call log** (Profile → 📞 Calls): every call in and out with Missed / Declined / No answer, length, coins spent or earned, and a 📞 call-back button. A red number on the Calls tab shows new missed calls, and tapping a "Missed call" alert opens the log (`/?calls=1`).
- **Add to Home Screen** (`public/install.js`): members are invited about 25 seconds in (then at most every 10 days). Android/desktop get the browser's one-tap Install, iPhone gets a picture guide (Share → Add to Home Screen), and Instagram/Facebook browsers on iPhone are told to open Safari first. Also in Profile → More and the Calls tab. `users/{uid}/appInstalled` records who has it.
- **Logging out stops that phone ringing**, and a phone that switches accounts is moved to the new account (`fcmClaim`, `fcmOwners/`).
- **Emails** (from whisper.me.support@gmail.com, `GMAIL_APP_PASSWORD` secret): M&G ticket receipt with code + calendar invite, host "spot sold", deposit receipt, "you're live" with share link, Connect Me booking with invite links, invite accepted, a reminder the day before (guests and host checklist), host payout notice, "you got paid", and credit added. Gmail allows about 500 a day.
- **Ratings ⭐**: after an M&G guests rate the host; after a Connect Me everyone rates the night and the place (push "How was it?" when it ends). Stars show on member cards, M&G cards and packages; comments go only to you (Admin → ⭐ M&G → Ratings & reviews, with Remove). Admin → 💞 Connect Me → Best-rated places.
- **21+ ID at the door**: tick it when posting an M&G or Connect Me. Buyers and invited guests must confirm they'll bring a photo ID, cards show "🪪 21+ ID", emails and tickets remind them, and check-in reminds the host/admin to look at it.
- **📈 Sales** (Admin → 💰 Money): sales by week or month (coins, M&G, Connect Me), your cut, change vs last week, table view, and top hosts, places and call earners.

## 📞 Calls ring the phone even when the app is closed

- **Server rings, not the browser.** `callRing` (nights) fires the moment a call is created and pushes to **every** device the member turned alerts on for, re-ringing 4× every 9 s while the call is still ringing. `callStopRing` takes the alert down when the call is answered/declined/ended and leaves a **"Missed call from …"** alert if they never picked up.
- **Old function retired.** `notifyIncomingCall` (default codebase) is gone — delete it once with
  `firebase functions:delete notifyIncomingCall --region us-central1 --force` so phones don't get two alerts.
- **Every device counts.** `fcmTokens/{uid}/devices/*` keeps a token per phone/laptop; dead tokens are removed automatically.
- **Lock-screen alert:** Answer / Decline buttons, long vibration, stays up until handled. Tapping Answer with the app closed opens it and picks up.
- **In-app ringtone** (Web Audio) — the old `ring.mp3` was a broken file.
- **Profile → Calls → 📞 Test my ringer:** sends a real test call in 8 s so members can lock the phone and check.
- **iPhone:** web alerts only work after **Share → Add to Home Screen** (iOS 16.4+); the Calls tab now says so.
- **Block & Report** on every member card: blocked people can't ring you and disappear from your lists; reports land in admin → 🛡️ Safety → 🚩 Member reports (Ban / Dismiss).

## 💞 Connect Me, held deposits, credit instead of refunds

**Host deposits are never sent back automatically.** A host pays it once (one spot's price, or $5 for a 1-spot M&G). It stays on their account and covers all their future M&Gs; a bigger M&G only charges the difference. Part of it is kept only on a late cancel or no-show. If someone stops hosting, Admin can refund what's left on request (that's the only time a refund fee happens).

**Credit instead of refunds.** When an M&G or Connect Me is canceled (by the host or by you), buyers get their money back as **Whisper+Me credit** instantly. No Stripe refund, no fee. Credit is used first on their next purchase, and if it covers the whole thing there's no checkout at all (no card fee either). Anyone can tap **Send it to my card instead** if they want the cash back; only then does Stripe process a refund.

**Payouts monthly.** Automatic payouts now run on the 1st of each month (fewer per-payout and monthly Stripe Connect fees than weekly).

**💞 Connect Me** (new, separate from M&G): night-out packages for a set day and time ("Dinner for 2 at Ember & Oak, Fri 7 PM, $80").
1. You post packages in Admin → 💞 Connect Me (search the place so check-in can use its location; price is for the whole group; 2, 3 or 4 people; how many to sell).
2. A member buys one on the M&G screen → **💞 Connect Me** tab.
3. They invite who's coming: **👋 Member** (sends a notification) or **↗ Send link** (text it, DM it, post it). The person signs up free (21+) and taps **Accept**; people who aren't signed in see a "Paris invited you out" card above the sign-up box.
4. Everyone gets the address and their own code (CM-XXXXX).
5. At the venue, each person taps **📍 I'm here**. It only works within about a quarter mile of the place, so you know both really showed up. If the staff reads you a code instead, enter it in Admin → 💞 Connect Me → **Check someone in**.
6. Three hours after the start it closes on its own: the money is yours (you pay the venue). If one person checked in and the other didn't, the one who showed gets 1 coin as a sorry.
- **Who's going** on each package shows every order, who accepted, and who checked in (and how).
- Packages aren't refundable once bought. If you cancel one, buyers get credit.

## 💸 Purchase to payout

**M&G stands for Meet & Greet**, and the M&G screen, "How M&G works" box and host pitch now say so.

**Card fees are on you, never on users or hosts.** A $50 spot: the buyer pays $50, the host gets $45 (90%), and Stripe's fee (about $1.75) comes out of your $5. Each M&G records the real Stripe fee, and Admin → ⭐ M&G → Details shows what you kept after fees.

**Buy for friends:** buyers pick 1 to 6 spots in one checkout; one code checks in the whole group.

**Real payouts (new):** everything creators and hosts earn (calls, rooms, M&Gs) adds up in their earnings. Admin → 💰 Money → Creator payouts:
- **💸 Pay now** sends their full balance to their bank through Stripe (they need $50+ and payouts set up in Profile → Wallet). It's taken off their balance first, so nobody can be paid twice.
- **Paid another way** records money you sent outside Stripe (Cash App, cash) and takes it off their balance.
- **Pay everyone who's ready**, or tick **Pay everyone automatically every Monday**.
- Creators you marked paid with the old button still show their full balance (the old button never took it off). They're flagged with ⚠ and skipped by "Pay everyone": check Stripe and use **Paid another way** for what you already sent.
- New payments take about 2 days to become available in your Stripe balance; if there isn't enough yet, nothing is taken and you can try again later.

**The whole path, start to finish:**
1. Buyer taps **Get my spot** (or picks 2–6 spots) → Stripe checkout → address + code under 🎟️ My tickets.
2. Host checks the code at the door (or you do, in Details).
3. 3 hours after the start: guests checked in → "Paying soon". Nobody checked in, or a buyer reported a problem → "Needs you".
4. 3 days after the start: the host's 90% goes to their earnings and their deposit is refunded.
5. At $50+, **Pay now** (or the Monday auto-payout) sends it to their bank.

## ⭐ M&G: one simple flow

Everything on the M&G screen is now an **M&G sold per person**. The old "for 2 / group of 4" venue tickets, split payments, card holds, invites, the $5 account deposit, strikes for buyers and reschedules are gone from the screen (bookings already made with them still work and show under "Earlier bookings").

**Buyers (3 steps):** pick an M&G → **Get my spot** (one button; the first time it also asks their birth year, no separate setup) → the address, the place's phone, a Maps link and their code show under **🎟️ My tickets** (button at the top of the M&G screen). If the host cancels or no-shows they get every cent back. They can **Report a problem** until the host is paid.

**Hosts:** ⭐ Host one → a 4-part form (What · Where · When & price · How we reach you) → pay the deposit → you review it → they share their link → check guests in with codes → paid **3 days after** the M&G (you can change the days in Admin → ⭐ M&G → Rules).
- **Host deposit:** one spot's price when selling 2+ spots, **$5 when selling 1 spot**. Returned with their pay, if you reject it, or if they cancel early. Kept on a late cancel (48h) after sales, or a no-show.
- Their card shows what happens next ("We're reviewing it", "You'll get $108 on Friday…"), the guest list with check marks, and Share / Edit / Cancel.

**More sales:**
- **Guests** ("Peek inside first") can browse M&Gs; tapping Get my spot asks them to sign up, then brings them right back to that M&G.
- **Shared links** (`whisperplusme.com/m/<id>`): people who aren't signed in see a "You're invited" card with the M&G above the sign-up box.
- Cards show **"5 left"** badges and **"🔥 23 going"**; the M&G page shows price, spots left and how many are going.
- **👋 Invite a member** on every M&G (and "Invite to an M&G" on profiles) sends them a notification that opens it.
- After buying: **↗ Bring a friend**.
- "Host your own M&G" sits at the end of the list.

**Your admin (⭐ M&G):**
- **Needs you:** new M&Gs to approve, plus ones where nobody was checked in or a buyer reported a problem (pay host or refund buyers). **Details** shows the host's email/phone, the place's address/phone, the guest list with codes, and reports; on the day you can check guests in there too.
- **Paying soon:** hosts waiting for their 3-day payout: **Pay now** or **✋ Hold**.
- **Post a Whisper+Me M&G:** replaces "Post a venue ticket". Same place search, price per person, spots. Live right away; you keep the ticket money and pay the venue yourself.
- **Old venue tickets:** any still on sale are listed with **Repost as M&G** (fills the form, price ÷ group size) and **Stop selling**.

**Fixed:** coming back from Stripe never switched to the M&G screen or showed "You're in!" (the app cleared the web address before M&G could read it). Shared M&G links had the same problem.

## ⭐ M&G (meet & greets), reviewed by you

"Dates" is now **M&G** everywhere: the bottom menu, the M&G screen, the admin tab, buttons, messages, share pages, and a new **M&G section in the Terms** (`/terms.html`, section 6).

**How a member hosts one**

1. M&G screen → **⭐ Host one**. They name it, describe it, pick a category and what's included.
2. **Where:** they type a place name and pick it from the search (free OpenStreetMap data, no key or bill). Picking fills in the address, city and, when OpenStreetMap has it, the phone. If it isn't listed they tap **Other: type it in**. Name, address, city and phone are all required.
3. When (at least 24 hours out), price per spot ($5+), spots (1–500), optional picture, and **how we reach you**: the host's email and phone (only you see these).
4. They pay a **host deposit equal to one spot's price**. It's returned after the M&G happens, or if you reject it, or if they cancel early. It's kept if they cancel within 48 hours after spots are sold, or don't show (it helps cover Stripe refund fees), and they get a strike.
5. It goes to **you for review**. Nothing is public until you approve it.

**Your review** (Admin → ⭐ M&G → Hosted M&Gs; the tab and the Start page show how many are waiting):

- **Details** shows the place name, full address, place phone (tap to call and verify the booking), the host's email and phone, the price, the spots and the deposit.
- **✅ Approve** puts it on sale. **✏️ Ask for changes** sends the host your note; they fix it under ⭐ Your M&Gs → **Edit**, and it comes back to you. **Reject** returns their deposit and refunds anyone who bought.
- **On sale:** Pause / Resume, Ask for changes, copy the share link, Cancel & refund.
- If a host edits the time, place or price of a live M&G, it goes back to you for review. Once spots are sold, the time, price and place are locked.

**For buyers:** before paying they see the place name and city only. After paying they get the **full address, the place's phone, a Maps link and their code (`MG-…`)** under ⭐ Your M&Gs.

**On the day:** the host opens ⭐ Your M&Gs → **Check in a guest** and types each guest's code. About 3 hours after the start:
- if anyone was checked in, the host gets the price minus your fee (10%, set in Rules) for every spot, added to their Whisper+Me earnings, plus their deposit back;
- if nobody was checked in, it shows up in your review list: **It happened: pay host**, or **Host no-show: refund buyers** (keeps their deposit and adds a strike).

Example: $100 a spot, 8 sold → buyers pay $800, you keep $80, the host gets $720 and their $100 deposit back.

**About the venue search:** it uses Photon (photon.komoot.io), a free public search over OpenStreetMap, and the form shows the required "© OpenStreetMap contributors" credit. It's meant for fair use; if M&G gets very busy, it can be pointed at your own Photon server or a paid places search later. Venue phone numbers come from OpenStreetMap when listed, so hosts sometimes type them in.

Share links: `whisperplusme.com/m/<id>` show the title, host, place name, city, time, price and spots left, never the address.

**What "venue night" was:** the old version made hosts attach their M&G to a venue ticket you'd posted. That's gone. Hosts now pick any public place themselves, and you approve it. The venue tickets you post in the admin still work as their own thing.

## M&G: editing, deposits at checkout, share links

- **Edit after posting:** Admin → ⭐ M&G → ✏️ Edit on any ticket or venue. Once someone has booked a ticket, its price, group size and date are locked (stop selling it and post a new one instead).
- **Pause / Resume** tickets, **Sell again** after stopping, **Delete** venues (gone from the dashboard and the site; the record stays in Firebase).
- **Deposit at checkout:** nobody has to add the $5 deposit first. It's shown in the price breakdown and added to their first checkout as its own line, one time.
- **Share links:** `whisperplusme.com/d/<ticket>` shows the ticket's picture, name, venue, time and price when shared on social media, then opens the ticket in the app. 🔗 Link in the admin copies it; members get a Share button on every ticket.
- Swiping the category buttons no longer flips to the next screen.

## Main site background

Admin → 🎬 Landing page → **Main site background**: what members see behind the app after they sign in. Pick Original, a picture or GIF, a video, or a color, set how dark it is, then **🚀 Publish**.

## M&G updates

- **Post tickets from the main admin:** Admin → ⭐ M&G. Pick a venue (or add one; it's approved right away), name it, pick a category, 2 or 4 people, price, date, how many, what's included, an optional picture, then **Post it**. It shows on everyone's M&G screen immediately. Venues waiting for approval can be approved there too.
- **Stood-up reward is 1 coin** (was 5). If you ever saved the M&G settings, the old 5 is still stored: Admin → ⭐ M&G → Stood-up reward → **Save**.
- **M&G moved** between Chat and Map in the bottom menu.
- **M&G categories** have a scroll bar under them (tap it or swipe), and a mouse wheel scrolls them sideways on computers.
- **Landing page GIFs:** upload GIFs alongside videos and pictures, or as the single picture.

## Organization side removed

- Gone: `/spirits`, `/spirits-admin`, `/briefing` and their files (`spirits.html`, `spirits.js`, `spirits.css`, `spirits-admin.html`, `briefing.html`). Old links to them now land on the home page.
- Its data (`spirits`, `spiritFeed`, `spiritCalls`, `orgCodes`, `organizations`, `orgUsers` and the rest, plus `config`) is locked so only you can read it, and **Admin → 🛡️ Safety** has a button to download a backup and then delete all of it, including the uploaded Organization photos.
- `config/geminiKey` (the AI key the Organization side used) was readable by every signed-in member, guests included. Treat that key as exposed: delete it in Google AI Studio.

## Security fixes (important)

- **Stored XSS:** a member could put code in their name or room name and it ran for everyone who saw it, including you in the admin. Names, bios, room names and links are now escaped everywhere, and `javascript:` links are dropped.
- **Chat:** anyone could delete or rewrite any room's whole history, or post as someone else. Now members can only post as themselves and delete their own messages; moderators and you can delete any message. Old messages are trimmed by the server (`chatPrune`) instead of by members' browsers.
- **Room IDs:** a member could create a room with a booby-trapped ID. Room IDs must now look like the ones the app makes.
- **Emails:** every member's email was readable by every other member. Emails now live in a private `userPrivate` area (only that member and you). Members' old emails move there automatically the next time they log in; Admin → People → "Keep emails private" moves everyone else at once.
- Guests can no longer upload profile photos.
- (From the first pass) member rooms can't be taken over, room entry can't be faked, and the admin's End call / Turn off mic buttons actually work.

## Faster

- The voice SDK (about 1 MB) and Firestore (for M&G) load only when needed.
- The app keeps the 1,500 most recently active members live instead of downloading every member ever, and fetches anyone else on demand.
- Profile photos are shrunk to 720 px before upload.
- Visitors with Data Saver or reduced motion get a still picture instead of streaming video.
- HTML/JS/CSS are served `no-cache`, so a deploy shows up right away on whisperplusme.com instead of waiting on old cached copies; images and videos are cached for a week.

## New server functions (in the `nights` codebase)

| Function | Runs | Does |
|---|---|---|
| `landingStats` | every 5 min | Writes the "N people online · N live rooms" counter for the landing page |
| `chatPrune` | every 30 min | Keeps each room to its newest 100 messages (never removes the welcome message) |

## Deploy

The zip has one folder inside, `whisperplusme/`, which is your whole project root (the folder with `firebase.json`, `public/`, `functions/`). Extract it **fresh** rather than on top of your old copy: this upgrade deletes files (the Organization pages), and extracting on top would leave those old files in place and deploy them again.

On the computer you deploy from, with the zip in Downloads and your project at `~/whisperplusme`:

```bash
cd ~
mv whisperplusme whisperplusme-before-upgrade      # your old copy, kept as a backup
unzip ~/Downloads/whisperplusme-social.zip -d ~/   # creates a fresh ~/whisperplusme
cp -r ~/whisperplusme-before-upgrade/.git ~/whisperplusme/   # keep your GitHub link
cd ~/whisperplusme
cd functions-nights && npm install && npm test && cd ..
firebase deploy --only database,firestore,storage,hosting,functions:nights
```

If your project folder has a different name, use that name in the first three commands.

Back it up to GitHub on its own branch (don't push to `master`):

```bash
git checkout -b social-upgrade
git add -A
git commit -m "Social upgrade: live landing, profile, admin, security, org removed"
git push -u origin social-upgrade
```

Then:

1. Open `whisperplusme.com/admin.html` → **🎬 Landing page** → upload 2–3 short videos → **🚀 Publish**.
2. Admin → **👥 People** → switch to **Full** → **Move emails to private storage**.
3. Admin → **🛡️ Safety** → **Old Organization (Spirits) data** → **Download a backup**, then **Delete it all**.
4. Delete the Gemini AI key that the Organization side used, in Google AI Studio (aistudio.google.com → API keys). It was stored where any signed-in member could read it.
5. Open whisperplusme.com in a private window to see the new landing page.

### Video tips

Short loops look best: 10–30 seconds, MP4 (H.264), 720p, under 15 MB each. Every visitor downloads the videos, so file size is what you pay for. Your storage bucket (`whisperplusme-46d9c.firebasestorage.app`) includes 100 GB of downloads a month at no cost; past that it's billed at Cloud Storage rates. Example: 3 videos of 8 MB, 1,000 visitors a day who watch all three ≈ 720 GB a month, so keep files small or use 1–2 videos. Uploaded videos are cached on each visitor's device for 30 days, so returning visitors don't download them again, and only the video that's playing is downloaded.

## If something looks wrong after deploy

- **Old page still showing on whisperplusme.com:** hard refresh once (Ctrl+Shift+R, or close and reopen the tab on a phone). From now on the no-cache headers prevent this.
- **Landing page is plain purple:** nothing has been published yet in Admin → 🎬 Landing page. That's the default.
- **"N people online" missing:** `landingStats` runs every 5 minutes after the first deploy; it shows "Live now · open 24/7" until then.
