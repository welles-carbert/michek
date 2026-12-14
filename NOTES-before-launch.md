# NOTES before launch — Call-ready check

## 1. Expected browser compatibility by feature

All microphone and camera checks (`navigator.mediaDevices.getUserMedia`) require **HTTPS** (which GitHub Pages provides by default) or `localhost`.

| Feature | Chrome / Edge (Desktop & Android) | Firefox (Desktop & Android) | Safari (macOS & iOS) | Notes |
|---|---|---|---|---|
| **Mic live level meter (`getUserMedia` + `AnalyserNode`)** | Works | Works | Works (macOS Safari 14.1+, iOS Safari 14.3+) | AudioContext is created/resumed only inside a user click handler so Safari does not block it. |
| **Mic 5-second recording playback (`MediaRecorder`)** | Works (`audio/webm;codecs=opus` or `audio/webm`) | Works (`audio/ogg;codecs=opus` or `audio/webm`) | Works on modern Safari (`audio/mp4`), though older Safari versions may lack `MediaRecorder` | `devices.js` checks `MediaRecorder.isTypeSupported` in priority order (`webm/opus`, `webm`, `mp4`, `ogg`) and disables the Record button cleanly if `MediaRecorder` is missing. Test on a real iPhone/Mac Safari before launch. |
| **Camera preview & `track.getSettings()`** | Works (reports `width`, `height`, `frameRate`) | Works (`frameRate` may be omitted on some cameras) | Works (some iOS/macOS versions omit `frameRate`) | Falls back to `video.videoWidth` / `video.videoHeight` on `loadedmetadata`, and shows "Not reported" cleanly if `frameRate` is absent. |
| **Speaker tone & chime (`OscillatorNode` + `GainNode`)** | Works | Works | Works | Soft gain ramps prevent clicks/pops. Starts only after user tap. |
| **Speaker output picker (`HTMLMediaElement.setSinkId`)** | Works on Desktop Chrome & Edge (after permission / available sinks) | Behind flag or unsupported in standard builds | **Not supported** | Output picker is completely hidden unless `'setSinkId' in HTMLMediaElement.prototype` is true AND at least one `audiooutput` device is returned. |
| **Headphone L/R stereo test (`StereoPannerNode`)** | Works | Works | Works (Safari 14.1+) | Uses pan `-1` (left), `+1` (right), `0` (both). Note: OS-level Mono Audio or Bluetooth HFP (hands-free call profile) collapses stereo to mono regardless of browser. |
| **Clipboard Copy result (`navigator.clipboard.writeText`)** | Works | Works | Works | Falls back to hidden `<textarea>` + `execCommand('copy')`, and always displays the summary text on screen. |

---

## 2. Official help-page URLs linked (for Claude / human link check)

Every external help URL linked in `docs/assets/app.js`, `docs/mic-test.html`, `docs/webcam-test.html`, `docs/speaker-test.html`, and `docs/headphone-test.html`:

1. Chrome camera and microphone permissions:
   `https://support.google.com/chrome/answer/2693767`
2. Edge / Windows camera, microphone, and privacy:
   `https://support.microsoft.com/en-us/microsoft-edge/windows-camera-microphone-and-privacy-a83257bc-e990-d54a-d212-b5e41fbcdc85`
3. Safari (macOS) Websites settings (Camera / Microphone):
   `https://support.apple.com/guide/safari/websites-ibrwe2159f50/mac`
4. Firefox camera and microphone permissions:
   `https://support.mozilla.org/en-US/kb/how-manage-your-camera-and-microphone-permissions`
5. Windows microphone privacy settings:
   `https://support.microsoft.com/en-us/windows/turn-on-app-permissions-for-your-microphone-in-windows-10-94991183-f69d-b4cf-4679-c98ca45f577a`
6. Windows camera privacy settings:
   `https://support.microsoft.com/en-us/windows/manage-app-permissions-for-your-camera-in-windows-87ebc757-1f87-7bbf-84b5-0686afb6ca6b`
7. Windows fix sound or audio problems:
   `https://support.microsoft.com/en-us/windows/fix-sound-or-audio-problems-in-windows-73025246-b61c-40fb-671a-2535c5cd56c5`
8. macOS microphone privacy settings:
   `https://support.apple.com/guide/mac-help/control-access-to-the-microphone-on-mac-mchla1b1e1fe/mac`
9. macOS camera privacy settings:
   `https://support.apple.com/guide/mac-help/control-access-to-the-camera-on-mac-mchlf6d108da/mac`
10. macOS sound output settings:
    `https://support.apple.com/guide/mac-help/change-the-sound-output-settings-mchlp2256/mac`

---

## 3. Unverified items & pre-launch checklist

- **Canonical / Sitemap base URL**: Set to `https://welles-carbert.github.io/call-ready-check/`. Update across all 9 HTML pages, `docs/sitemap.xml`, and `docs/robots.txt` if the final GitHub repository name or custom domain differs.
- **Privacy page update when ads are added**: Currently `docs/privacy.html` truthfully states that no analytics scripts or cookies are set by this site. Before pasting ad network tags into `AD SPOT 1–4`, update `docs/privacy.html` to cover advertising cookies, third-party ad networks, and user opt-out/consent choices.
- **Affiliate link URLs**: All affiliate buttons currently use `href="#"` with `rel="sponsored noopener"` and `<!-- AFFILIATE LINK: ... -->` comments. Replace `#` with real affiliate URLs before launch:
  - `docs/mic-test.html`: USB headset with mic, Budget USB mic
  - `docs/webcam-test.html`: 1080p webcam, Clip-on ring light
  - `docs/speaker-test.html`: USB headset
  - `docs/headphone-test.html`: USB headset
- **Browser & OS menu paths**: Exact menu wording in Chrome (tune/lock icon), Edge, Safari (`Safari > Settings > Websites`), Firefox, Windows (`Settings > Privacy & security`), and macOS (`System Settings > Privacy & Security`) can shift slightly across OS/browser updates; double-check each linked official support URL above returns HTTP 200.
- **Real-device testing**: Test `MediaRecorder` playback on iOS Safari and macOS Safari, and `setSinkId` output switching on desktop Chrome/Edge with two audio outputs connected.
