# Portfolio release verification

The recoverable baseline is the supplied Portfolio-Polish release, SHA-256 `8aa191f5833b7ce5e022314a4b4a96308e6dead12de8e20289cc01477b5119c9`. The release was served locally under the GitHub Pages project path `/Portfolio/`.

## Resonance

The original files played while Edge reported one running `AudioContext`, one `MediaElementAudioSourceNode` connected to the analyser, and an active Resonance job on the shared scheduler. The baseline read nonzero time-domain samples on 255 of 271 frames in the measurement run. Both the three FFT bands and the measured RMS changed. The weak visual response came from the old mapping, which produced a range of about one painted pixel per track at normal dock size.

Delaying the Resonance script also exposed a separate first-click race. The old explicit Play handler had no analyser to wake if the script was still downloading. The new handler requests Web Audio activation during that gesture and gives the same context to the analyser when it loads. With the script held back during the first Play, the native media clock advanced in both builds. The baseline created zero contexts during the gesture, and Edge later recovered when the script loaded. The release created one context immediately and attached one source when the script arrived.

The thirteen strands, resting butterfly, and dock layout and controls follow the approved design. With playback paused and reduced motion enabled, the full 1100 × 72 dock screenshot matched the baseline pixel for pixel. The artwork uses a bounded response to the measured bands. Bass widens the lobes, midrange changes curvature and phase, treble changes the fine strands, and RMS drives amplitude and luminance. The 52 ms attack and 210 ms release preserve transient movement and return the figure to rest. Canvas-space bounds keep the artwork in the original gutter. The background sky continues to use its own existing smoothing.

| Actual recording | Baseline sampled RMS | Baseline painted width | Release painted width |
| --- | ---: | ---: | ---: |
| Khaleja | 0.0593–0.1047 | 63–64 px | 82–92 px |
| Interstellar | 0.0103–0.0415 | 62–63 px | 68–75 px |

The table samples 14 positions per track in a 1100 × 790 Edge viewport at 1× density. Width counts canvas pixels above an alpha threshold of 13/255. Individual frames vary with seek and audio scheduling. The evidence archive contains the raw measurements and native-size images. The 27-second screen recording shows both originals playing, seek and track changes, pause and resume, then Contact, the full signature, and Back to top. The video stream is silent. The original recordings are distributed only in the separate private companion.

## Contact and the content viewport

Before the fix, the audio version left the overflowing body in the normal document flow. A native anchor could scroll the root even with root overflow hidden. The body viewport then moved with the root, while the fixed dock remained attached to the browser viewport. Fixing the body to the viewport edges above the measured dock creates a single scrollable content area. Fragment alignment follows browser history, and initial focus can reach the body scroll container for native keyboard scrolling.

| Edge at 1100 × 790 | Before Contact click | Baseline after click | Release after click |
| --- | ---: | ---: | ---: |
| `window.scrollY` and root `scrollTop` | 0 | 312 | 0 |
| Body `scrollTop` | 0 | 12,373 | 12,373 |
| Body viewport, top to bottom | 0–718 px | −312–406 px | 0–718 px |
| Root `scrollHeight` | 2,462 px | 2,462 px | 790 px |
| Dock rectangle, top to bottom | 718–790 px | 718–790 px | 718–790 px |
| Measured dock reservation | 72 px | 72 px | 72 px |
| Unintended gap above dock | 0 px | 312 px | 0 px |

Direct `#contact` reproduced the baseline defect. The release verified direct links, refresh, all five main-navigation anchors, browser back and forward, wheel, keyboard and mobile-menu touch activation, viewport resizing and landscape, and the public no-dock path. In short landscape viewports the footer remains reachable by scrolling within the content viewport. Real companion playback, Contact, direct links, Page Up, and the 667 × 375 layout maintained zero root displacement in Edge, Firefox and Playwright WebKit.

## Checks run

| Command or check | Result |
| --- | --- |
| `npm test` | 38 source, link, SEO, mathematical, and asset-budget checks passed. |
| `npm run test:browser` | 7 browser checks passed using Microsoft Edge, Firefox and Playwright WebKit. |
| `npm run test:refinement` | 5 existing focused UI checks passed. |
| `npm run test:visual` | 14 approved regions passed against the existing screenshots. |
| `npm run test:audio` | 5 checks passed with the actual overlay, including the new Contact and viewport regression. |
| `npm run test:resonance` | 4 checks passed, including delayed first Play, actual music canvas bounds, controlled frequencies and PCM silence, reduced motion, visual pause, and native fallback. |
| Browser captures and inspection | Reviewed the Contact defect and correction, the closing signature, and the original-size Resonance frames. |
| Public and private ZIPs | Checked ZIP integrity and extraction, measured source changes against the baseline, verified that the public manifest disables local tracks, and checked both original audio hashes. |

Testing used simulated sizes and touch on Windows. Native Safari, physical mobile hardware, and the live deployment were outside this run. Autoplay remains subject to browser policy. Playwright WebKit on Windows renders the pre-existing Contact telephone glyph as a colored system emoji in both the baseline and release.

## Changed files

- `js/soundtrack.js`, `js/resonance.js`, and `styles/portfolio.css` contain the two runtime corrections.
- `tests/models.test.mjs`, `tests/local-soundtrack.mjs`, and `tests/refinement.mjs` cover the corrected behavior.
- `README.md`, `docs/MATHEMATICS.md`, and `docs/VERIFICATION.md` document integration and evidence.

The public ZIP was prepared locally. No commits, pushes or publication were performed.
