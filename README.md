# Ordered Steps: deploy on Vercel (with closed-app reminders)

## 1. Deploy
Upload this folder to a GitHub repo, then import it in Vercel (no build settings needed), or run `npx vercel` here.

## 2. Add storage
In your Vercel project open **Storage**, add **Upstash Redis** (free plan) and connect it to the project.

## 3. Add environment variables
Run `npx web-push generate-vapid-keys` once, then in **Settings > Environment Variables** add:

| Name | Value |
|---|---|
| VAPID_PUBLIC_KEY | the public key |
| VAPID_PRIVATE_KEY | the private key |
| VAPID_SUBJECT | mailto:you@example.com |
| CRON_SECRET | any long random text |

Redeploy after saving them.

## 4. Run the reminder check every minute
Vercel's free plan only allows one cron a day, so use a free timer instead:
create a job on cron-job.org that opens `https://YOUR-APP.vercel.app/api/cron?key=YOUR_CRON_SECRET` **every 1 minute**.
(On a Vercel Pro plan you can add `"crons":[{"path":"/api/cron","schedule":"* * * * *"}]` to vercel.json instead.)

## 5. Reminders switch on by themselves
Open the site in Chrome and choose **Add to Home screen**. The first time you open the app it asks to send notifications: tap **Allow**. That is the only tap needed, and the app re-connects itself every time it opens after that.
To check it, go to **Awards > Send a test in 1 minute** and close the app.
On iPhone you need iOS 16.4 or newer, and the app must be added to the Home Screen first.

Reminders arrive within about a minute of their time. If an Android phone is slow to show them, switch off battery optimisation for Chrome.

## Hosting the site on Firebase while reminders stay on Vercel
Firebase Hosting serves the pages (`firebase.json` is included; run `firebase deploy --only hosting`). The reminder API (`/api/sync`, `/api/cron`) needs a server, so keep deploying this folder to Vercel too, then set `API_BASE` in `index.html` to your Vercel address with a trailing slash, for example `https://your-app.vercel.app/`. Optionally set `ALLOWED_ORIGIN` in Vercel to your Firebase domain.

## Alarms
Each alarm (morning, afternoon, evening) has its own time and tone. Tones play while the app is open. When the app is closed, the phone shows the notification with its own sound, because web apps cannot ring a custom tone in the background.
