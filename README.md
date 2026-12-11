# Teja ManiKumar · Portfolio

A static portfolio of engineering projects, original photography, and interactive studies. It uses HTML, CSS, and browser JavaScript. [Published portfolio](https://teja-manikumar.github.io/Portfolio/)

## Preview

In the repository root, the folder containing `index.html`, run:

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Open [the homepage](http://127.0.0.1:8000/) or [its geometry inspector](http://127.0.0.1:8000/?inspect=1). The development server is needed for the optional soundtrack and models are intended to run over HTTP.

The site links to the redacted public résumé at media/teja-resume.pdf.

### Soundtrack and Resonance

The public player ships with the supplied Khaleja, Interstellar and Oppenheimer recordings. Press **Play** if the browser requires a gesture. The Resonance artwork responds to playback and rests when paused or when reduced motion is enabled.

### Install the optional local soundtrack

Extract **Portfolio-Release-local-audio.zip** directly into that same **Portfolio** folder. Accept the replacement of `media/local-audio.json`. Then reload the loopback preview. The Resonance dock shows the track, previous and next controls, play, mute, real playback progress, and authorized downloads. Its artwork remains static with reduced motion or without Web Audio. The site attempts playback once when allowed by the browser. Use **Play** if the browser requires a gesture. A manual pause survives reloads.

```powershell
Expand-Archive -LiteralPath 'C:\path\Portfolio-Release-local-audio.zip' -DestinationPath (Get-Location).Path -Force
```

Keep this overlay in a separate preview copy. The two original files are at `media/local-audio/audio khaleja.mp3` and `media/local-audio/interstellar.mpeg`. The companion uses its own files and download controls. On loopback, installing it selects the companion copies of Khaleja and Interstellar and keeps Oppenheimer in the playlist. The hosted site uses `approvedTracks` from `js/site-config.js`.

Before publishing any recording, secure permission to redistribute it, retain the required attribution or license, place it under `media/` on the same origin, and add a record such as `{title: 'Track title', url: 'media/approved-track.mp3', download: false}` to `approvedTracks`. Set `download: true` only for an authorized download. Playback continues across sections of the same homepage. Each route mounts its own audio element. The selected track and explicit pause persist in this browser, while the playback position is saved per track in the current tab. A completed track stays selected and stopped. Press Play to replay it, or choose another track. Case studies and the two studies restore that position and attempt playback only when local pause and browser policy allow it. A document change can cause an audible gap or require Play again.

## Apply the update to the existing GitHub repository

The archive contains a complete static repository tree. Use a clean copy of your GitHub checkout. The archive carries forward the complete corrected portfolio. The same copy step applies to that version or an earlier public checkout. The upstream revision used for the baseline was `7e6e77bc1bb7525a45ecb224792767b8c551e912`. Review any changes made after that revision.

```powershell
git status --short
git switch main
git pull --ff-only origin main
git switch -c feat/portfolio-release

$ExtractedPortfolio = 'C:\path\to\extracted\Portfolio'
Get-ChildItem -LiteralPath $ExtractedPortfolio -Force |
  Copy-Item -Destination (Get-Location).Path -Force -Recurse

git rm --ignore-unmatch -- 'media/audio khaleja.mp3' 'media/space gifs.mp4' 'media/another space img.jpg' 'media/blackhole.jpg' 'media/fonts/outfit.woff2' 'media/fonts/outfit-LICENSE.txt' 'media/fonts/InstrumentSerif-Italic.woff2' 'tests/visual/creed.png' 'js/labs.js'
npm.cmd ci
npm.cmd test
git add -A
git diff --cached --check
git diff --cached --stat
git diff --cached --name-only
```

Check that the staging list contains no private recordings and that the tracked `media/local-audio.json` says `{"installed":false}`. The removal command retires obsolete published assets and the previous footer snapshot and the retired static circuit renderer. The earlier Git commits retain their history. Commit and push the feature branch only when ready to publish.

```powershell
git commit -m 'Refine the portfolio and scientific playground'
git push -u origin feat/portfolio-release
```

## Deploy on GitHub Pages

1. In **Teja-ManiKumar/Portfolio → Settings → Pages**, select **Deploy from a branch**, then **main** and **/(root)**.
2. Open and review a pull request from `feat/portfolio-release`. Merge it into `main` and watch the Pages deployment in **Actions**.
3. Open the [homepage](https://teja-manikumar.github.io/Portfolio/), [Playground](https://teja-manikumar.github.io/Portfolio/demos/playground.html), and [solar study](https://teja-manikumar.github.io/Portfolio/demos/solar-system.html). Check the case studies, Contact and résumé from the public page.

Assets are relative and the browser tests serve the site under `/Portfolio/`. The archive includes `.nojekyll`, canonical URLs, a sitemap, social metadata, and `robots.txt`. Crawlers read directives from the origin’s root `/robots.txt`. On a GitHub Pages project subpath, use the [portfolio sitemap](https://teja-manikumar.github.io/Portfolio/sitemap.xml) for submission, or configure root robots directives on a domain you control. Update canonical, social and structured data URLs, `sitemap.xml` and `robots.txt` when changing the public address. [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Verify and maintain

Node 22.12 or newer works with the repository checks. The hosted site has no npm dependencies.

```powershell
npm.cmd ci
npm.cmd test
npx.cmd playwright install chromium firefox webkit
$env:PORTFOLIO_BROWSERS = 'chromium,firefox,webkit'
npm.cmd run test:browser
npm.cmd run test:visual
npm.cmd run test:refinement
```

With the soundtrack overlay installed, run `npm.cmd run test:audio` and `npm.cmd run test:resonance`. Set `PORTFOLIO_CHROMIUM_CHANNEL=msedge` in the shell to use installed Edge. To approve intentional visual edits, run `test:visual` once with `PORTFOLIO_UPDATE_VISUAL=1` and compare again with the variable removed. Linux and macOS users can use `npm` and `npx` and export the same variables in their shell.

Read the [design and engineering roadmap](docs/ROADMAP.md), [mathematical implementation](docs/MATHEMATICS.md), and [verification report](docs/VERIFICATION.md), and [source and portrait provenance](docs/EVIDENCE.md).
