# Email setup for whisperplusme.com

You need two separate things:

1. **An inbox** where people can write to you (support@whisperplusme.com)
2. **A sender** so the site can email your members (Admin → 📢 Announce → 📧 Email members)

## 1. Inbox: support@whisperplusme.com (free)

Zoho's free plan is generally one domain, and you already use it for mergechat.fun. A second domain there usually means paying. You don't need a second mailbox anyway. Forward the new address to the Gmail you already check:

- **If whisperplusme.com's DNS is on Cloudflare:** Cloudflare dashboard → your domain → **Email → Email Routing** → turn it on → add `support@whisperplusme.com` → send to `whisper.me.support@gmail.com`. It's free.
- **If it isn't on Cloudflare:** use **ImprovMX** (free) to set up the same forward. It gives you two MX records to add at whoever holds your DNS.

Replying *as* support@whisperplusme.com from Gmail: Gmail → Settings → Accounts → **Send mail as** → add support@whisperplusme.com. Use Resend's SMTP (step 2: host `smtp.resend.com`, port 465, user `resend`, password = your Resend API key).

## 2. Sender: Resend (free plan: 3,000 a month, 100 a day)

You already have Resend for MergeChat, and its free plan allows more than one domain.

1. resend.com → **Domains → Add domain** → `whisperplusme.com`.
2. Add the DNS records it shows you (SPF, DKIM, and the MX for `send.`) wherever your DNS is. Wait until it says **Verified**.
   - Don't remove the Firebase Hosting records, and don't add a second SPF record if one already exists. Merge them into one instead.
3. Resend → **API Keys → Create** (choose "Sending access"). Copy the key (starts with `re_`).
4. On your computer:
   ```bash
   cd ~/whisperplusme
   firebase functions:secrets:set RESEND_API_KEY     # paste the key
   ./deploy.sh "Email members"
   ```
   (deploy.sh also asks for it once, if it's missing.)
5. Admin → 📢 Announce → 📧 Email members → **⚙️ Sender settings**:
   - From email: `hello@whisperplusme.com` (any name @whisperplusme.com works once the domain is verified)
   - Replies go to: `support@whisperplusme.com` (or your Gmail)
   - Max emails a day: **95** on the free plan. If you move to Resend Pro ($20/mo, 50,000 a month), raise it.
   - Mailing address: required by US email law (CAN-SPAM) in every marketing email. A P.O. box or a virtual mailbox is fine if you don't want your home address on it.
6. **Send me a test** first, then **Send to all members**.

## How sending works

- The email goes only to members who have an email address and haven't turned emails off. Each email has a one-tap **Unsubscribe** link, and Gmail/Yahoo show their own unsubscribe button too.
- It sends up to your daily max right away, then keeps going every hour until everyone has it. You can **Pause** or **Stop** it on the same card.
- With no Resend key it falls back to the Gmail account, capped at 100 a day. Big sends from Gmail can get the account flagged, so set up Resend before doing that.
- Receipts, tickets and reminders still go through Gmail, so they keep their own ~500/day room.
