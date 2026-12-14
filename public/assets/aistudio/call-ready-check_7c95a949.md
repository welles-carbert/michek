# New site: Call-ready check (mic, webcam, speaker, headphone test)

**Who would search for it:** Someone 2 minutes before a call, interview or class, or a gamer setting up a headset, typing "mic test", "test my microphone", "webcam test", "speaker test" or "left right headphone test". They want a yes or no right away, then they leave.

Volumes (US, DataForSEO, 2026-12-14, from research/one-page-tools-2026-12.md): mic test 135k, webcam test 90.5k, sound test 40.5k, headphone test 8.1k.

*Written 14 Dec 2026. Welles picked idea 1 from the one-page tools list.*

## How to start it (one paste)
1. Open a new chat in Google AI Studio. Use the **Chat** screen, not **Build** (Build makes a React app).
2. Attach `site-kit/site-kit.zip`.
3. Paste the block from `site-kit/master-prompt.md` into **System instructions**.
4. Paste the block below into the chat.
5. It replies with a plan. Change anything, or type `go`. If a reply gets cut off, type `continue`.
6. Make a new public GitHub repo (suggested name: `call-ready-check`), push the files, then Settings > Pages > main /docs. Tell Claude and it reviews.

```
IDEA: A free one-page check that tells you if your mic, camera, speakers and headphones work before a call. You open it, tap Start, and in under a minute you get a clear pass/fail card for each device. Everything runs in your browser: nothing is recorded to a server, uploaded or saved. People find it on Google, get their answer, and leave.

PAGES (one page per device, each a full working tool on its own, plus the all-in-one check):
1. index.html — "Call-ready check": runs the 4 tests in order (mic, camera, speakers, headphones), one step at a time with Next / Skip, then shows the result card.
2. mic-test.html — H1 "Mic test: check your microphone online". Live level meter, record 5 seconds and play it back, input device picker.
3. webcam-test.html — H1 "Webcam test: check your camera online". Live preview, mirror toggle, shows the real resolution and frame rate the browser reports, camera picker.
4. speaker-test.html — H1 "Speaker test: check your sound". Play a short tone and a short spoken-style chime, volume slider, output device picker where the browser supports it.
5. headphone-test.html — H1 "Left right headphone test". Plays sound in the left ear only, then the right only, then both, with a big L / R / Both display so you can tell if they're swapped.
Plus the four trust pages from the kit.

HOW EACH TEST WORKS (plain browser APIs only)
- Mic: navigator.mediaDevices.getUserMedia({audio:true}), Web Audio AnalyserNode for a big horizontal level bar that moves as you talk. "Heard you" turns green once the level passes a small threshold for about half a second. Record 5 seconds with MediaRecorder, keep it only in memory as a blob URL, play it back, then throw it away. Device picker from enumerateDevices (labels only show after permission; say so).
- Camera: getUserMedia({video:true}) into a <video> element. Read width, height and frameRate from track.getSettings() and show them. Mirror toggle (CSS transform only). Camera picker. A Stop button that stops every track so the camera light goes off. Stop all tracks when the user leaves the step or the page.
- Speakers: Web Audio OscillatorNode tone (about 440 Hz, 1.5 seconds, soft fade in and out so it doesn't click) and a two-note chime. Volume slider. Output picker using HTMLMediaElement.setSinkId only if the browser has it; hide the picker otherwise. Then ask "Did you hear it?" Yes / No.
- Headphones: StereoPannerNode with pan -1 (left), +1 (right), 0 (both). Big L and R circles that light up while each side plays. Then ask "Was it on the correct side?" Yes / Swapped / Only one side.
- Never start audio or ask for permission on page load. Audio starts only after a tap (browsers block it otherwise).

RESULT CARD (index page)
- One row per device: Pass, Problem, or Skipped, in words plus a simple mark (no emoji). Device name shown where known.
- Every Problem row has a "Fix it" link that jumps to the matching help section on that device's page.
- A "Copy result" button that copies plain text like "Call-ready check: Mic pass, Camera pass, Speakers pass, Headphones skipped". No image generation, no accounts.

WHEN IT FAILS (this is the help people need most)
- If permission is denied (NotAllowedError), show a clear box: "Your browser blocked the mic/camera" with short steps for Chrome, Edge, Safari and Firefox, and for Windows and macOS privacy settings. Link to official help pages only.
- If no device is found (NotFoundError), say so and list the usual causes.
- If the device is busy (NotReadableError), say "Another app is using it" and suggest closing Zoom, Teams, Discord or OBS and trying again.
- Name these apps in plain text only, no logos, and never imply this site is connected to them.

SEARCH TERMS, DONE THE ALLOWED WAY
- No hidden text, no keyword lists, no white-on-white, no doorway pages. Every phrase people search must be in visible, useful text.
- Each device page: the tool first, at the top, working with one tap. Under it: a one-line subhead that uses the other ways people say it naturally ("test my microphone", "is my mic working", "online mic check"), then 400 to 600 words of explainer: how this test works, what a good result looks like, the fix-it section for each error above, and a FAQ of 5 to 7 real questions people ask (for example "why is my mic so quiet", "why is my webcam blurry", "how do I know if my headphones are left and right", "is this test private"). FAQ uses <details>/<summary>.
- Each page links to the other three device tests and the all-in-one check in a short "Test something else" row.
- Each page gets its own title, meta description, canonical, Open Graph tags, and JSON-LD: WebApplication (free, browser-based) plus FAQPage matching the visible FAQ word for word.

MONEY
- Ads: one AD SPOT between the tool and the explainer, one between explainer sections, one after the FAQ. Never inside the tool, never next to Start, Record, Play or Copy buttons. The index page has one AD SPOT under the result card section, with the 150px gap, and one after the FAQ.
- Affiliate: only on device pages, in a short "If yours keeps failing" section after the fix-it help: free fixes first (check the cable, the right input selected, restart), then affiliate spots: USB headset with mic and a budget USB mic on the mic page; a 1080p webcam and a clip-on ring light on the webcam page; a USB headset on the speaker and headphone pages. "Check current price" buttons, no prices, no ratings, no "best". Disclosure box above the first affiliate link on each page.

PRIVACY (say it plainly, and make it true)
- One line under every tool: "Runs on your device. Nothing is recorded, uploaded or saved."
- privacy.html adds a section saying the camera and mic are only used while the page is open and the test is running, nothing is sent anywhere, and the recording playback lives only in your browser's memory until you leave.
- No analytics scripts, no cookies set by this site. (Ads come later and the privacy page will be updated then; add that to NOTES-before-launch.md.)

DESIGN
- White, minimal, the kit's style.css. One accent color. The tool is the hero: big Start button, big level bar, big camera preview, big L/R circles. Large, calm status text ("We can hear you", "No sound detected yet"). Works on a phone: camera preview fills the width, buttons at least 44px.
- Top menu, max 5 links: Full check, Mic, Webcam, Speakers, Headphones. Trust pages in the footer.

BUILD RULES FOR THIS SITE: plain HTML, CSS and JavaScript only, in docs/ for GitHub Pages. No React, no Vite, no npm, no build step, no web fonts, no outside libraries, no server, no paid API. Put the device code in docs/assets/devices.js (shared functions: getMic, getCamera, stopAll, playTone, playPanned, listDevices) and one small script per page. Use the tool-hub template as the base. Fill {{CONTACT_EMAIL}} with straight.up.biz@outlook.com. Do not copy any existing test site's design, wording or layout.

At the end, add to NOTES-before-launch.md: the browsers you expect each feature to work in (especially setSinkId and MediaRecorder on Safari), and list every help-page URL you linked so Claude can check them.
```

## Idea check (Claude, 14 Dec 2026)

| # | Check | Answer | Pass? |
|---|---|---|---|
| 1 | Who searches for it? | "mic test", "webcam test", "speaker test", "left right headphone test" | Yes |
| 2 | Does the page give the answer itself? | Yes, pass/fail in under a minute | Yes |
| 3 | How does it earn? | Ads on every page; headset, mic, webcam affiliate on device pages | Yes |
| 4 | Static only? | Yes. getUserMedia needs HTTPS, which GitHub Pages has | Yes |
| 5 | Small first version? | 5 tool pages + trust pages | Yes |

**Notes for review:**
- Hidden phrases swapped for visible subheads + FAQ per page (Google spam policy bans hidden text). One page per device, not one per phrasing: near-duplicate pages for "mic test" vs "test my microphone" would count as doorway pages.
- Keyboard tester (74k) fits as a later 6th page if Welles wants it. Not in this prompt.
- Competitors (onlinemictest ~80k est. organic) are strong on the head terms; the all-in-one pass/fail card and the fix-it help are the difference. Unverified how fast a new domain ranks.
