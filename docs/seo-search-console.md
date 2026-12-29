# Google Search Console for avraverse.app — Fabio's steps

Goal: tell Google the site exists, prove you own it, hand it the sitemap.
Do this AFTER the SEO PR is merged and live. One step at a time; each step
says what you should see. Secrets stay yours: nothing here is pasted in chat.

## Step 1 of 5 — Open Search Console
Go to https://search.google.com/search-console and sign in with the Google
account that owns Avraverse (hello.avraverse@gmail.com).
You should see a welcome screen asking for a property type.

## Step 2 of 5 — Add a Domain property
Choose **Domain** (not URL prefix), type `avraverse.app`, tap Continue.
Domain covers home, /links and every app subdomain in one property.
You should see a TXT record value starting with `google-site-verification=`.

## Step 3 of 5 — Add the TXT record in Cloudflare
In Cloudflare, open the avraverse.app zone → DNS → Records → Add record:
Type `TXT`, Name `@`, Content = the value Google showed, TTL Auto. Save.
Back in Search Console, tap **Verify**. If it fails, wait 10 minutes and
tap Verify again; DNS needs a moment. Do not delete the TXT record later.

## Step 4 of 5 — Submit the sitemap
In Search Console left menu: **Sitemaps**. Enter `sitemap.xml`, tap Submit.
You should see status **Success** (it can take a day to show discovered URLs).

## Step 5 of 5 — Request indexing for the two key pages
Top search bar ("Inspect any URL"): paste `https://avraverse.app/`, Enter,
then **Request indexing**. Repeat with
`https://escaping-letters.avraverse.app/`.
You should see "Indexing requested". Google then crawls on its own schedule;
brand search results usually improve over days to a few weeks, not minutes.

## After that
- Check **Pages** report weekly: indexed pages should grow from 0.
- Repeat Step 5 for My Day and Workout if they stay unindexed after 2 weeks.
- Never pay anyone who emails offering to "submit your site to Google".
