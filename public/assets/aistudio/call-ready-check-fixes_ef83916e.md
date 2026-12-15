# Call-ready check: review fixes (15 Dec 2026)

Repo reviewed: github.com/welles-carbert/michek (commit bec409c).

## What works (tested in Chromium with fake devices)
- Full check runs end to end: mic level meter passes on steady sound, camera preview + specs, tone, L/R sequence, result card, Copy result ("Call-ready check: Mic pass, Camera pass, Speakers pass, Headphones problem").
- Blocked / no device / device busy each show the right help box.
- No console errors, no sideways scroll on phone or desktop, JSON-LD on every page, contact email in the trust pages, 26 ad/affiliate markers.
- Help links: Chrome, Apple microphone and Windows microphone pages open fine. The other 7 were not opened.
- Not tested: real voice, Safari, iPhone, output switching with 2 devices. Do those on your own phone and laptop once it's live.

## Your clicks (not AI Studio)
1. Rename the repo so the addresses in the site match: GitHub > michek > Settings > General > Repository name > `call-ready-check` > Rename. (Every canonical link, the sitemap and robots.txt already point to /call-ready-check/.)
2. Settings > Pages > Source: Deploy from a branch > main > /docs > Save.

## Paste into AI Studio (same chat)

```
Small fixes only. Do not change layout, scripts or any other text.

1. The one-line subheads under the tools read like stuffed keywords ("test my microphone" written in the reader's voice). Replace them with these, exactly:
- mic-test.html: Works as a quick mic check before any call. Find out if your mic is working, which input your browser is using, and how loud you sound.
- webcam-test.html: A quick camera check before a meeting or class. See your framing and lighting, and the real resolution your webcam sends.
- speaker-test.html: A quick sound test for your speakers. Play a tone, pick the output, and find out why audio is silent.
- headphone-test.html: A left right headphone test for calls and games. Find out if your earcups are swapped or one earbud is silent.

2. Remove every em dash (—) from visible text and from the JS strings shown to users, in all pages and assets. Use a period, comma or colon instead. Example: "Heard you — mic passed" becomes "Heard you. Mic passed."

3. Do not touch the canonical URLs, sitemap or robots.txt. They stay on https://welles-carbert.github.io/call-ready-check/.

Output only the files you changed, each one in full.
```

## Optional cleanup
The repo root holds AI Studio leftovers (package.json, src/, vite.config.ts, .env.example, metadata.json, root index.html, public/). GitHub Pages only serves /docs, so they don't break anything. Delete them on GitHub when convenient, or tell Claude to do it in a PR.
