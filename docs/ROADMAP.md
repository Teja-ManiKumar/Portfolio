# Design and engineering roadmap

## Composition

The homepage starts with the existing transparent solar system and planetary limb. Selected work alternates media and copy so the real project screenshots have room. The small archive uses the existing filter, search and disclosure design because visitors need to scan 13 projects. The ambition passage sits in open space above the terminal. Development activity links into three pinned source excerpts in the case studies and identifies the supplied recap as third-party. The inspirations use verified historical portraits. Three static previews lead to the dedicated Playground and its six hash-linked scenes. The full terminal loads when its homepage disclosure opens. Tap Speed opens through the project archive or its existing fragment. A visitor can change an input without leaving the scene, pause or reset the active scene, toggle global visuals separately, and open model notes when needed. The observatory uses its own large projection and a compact dock. Selecting any planet recalculates the camera pivot. Manual panning stops automatic follow. Reset clears selection and returns to the default view. Both routes keep static reading material for visitors without scripting.

The photography retains the colors and framing of the original shots. Paired widths reflect each image’s aspect ratio. The full-screen gallery has previous and next controls, arrow keys, touch swipes and focus restoration. The portrait overlay aligns the originals for comparison, while the lightbox shows each full image.

The numerical identity and its Platonic duals sit inside Everything is connected. The recovered 21-strand harmonic field connects the four discipline statements. A wave motif carries from Ambition through the descent into Freedom. The final signature uses the same limb mathematics as the opening, with a quieter starfield and a modest emphasis on its fifth line. The footer holds only contact and navigation. Site chrome is grayscale and evidence keeps its original color.

## Source map

| Area | Files |
| --- | --- |
| Homepage writing, archive, photos, finale | `index.html`, `styles/portfolio.css` |
| Project sources, releases, cases and evidence | `projects/`, `media/projects/` |
| Solar renderer and camera | `js/solar.js`, `js/orbits.js`, `demos/solar-system.html` |
| Shared rendering, literary canvases and motion | `js/visual-math.js`, `js/motion.js`, `js/sky.js`, `js/atmosphere.js`, `js/waves.js`, `js/chapters.js`, `js/numerical-identity.js` |
| Project interactions and terminal models | `js/portfolio.js`, `js/project-terminal.js` |
| Six animated scientific studies | `demos/playground.html`, `js/experiments-math.js`, `js/experiments.js`, `js/wing-flow.js` |
| Contact, audio configuration and artwork controls | `js/contact.js`, `js/site-config.js`, `js/soundtrack.js`, `js/resonance.js`, `js/gallery.js` |
| Geometry inspection and verification | `js/inspect.js`, `tests/`, [verification report](VERIFICATION.md) |

Terminal commands are `help`, `ls`, `view`, `find`, `source`, `clear`, `projects`, `open`, `about`, `resume`, `history`, `theme` and `pause`. Commands operate on the portfolio’s fixed models and links. Arrow Up and Arrow Down traverse local session history. Model rotation supports drag and arrow keys.

## Evidence and provenance

- **MEG.** The supplied mark and original workstation capture are retained. The case study identifies the legacy model-picker capture and links the available builds. [MEG releases](https://github.com/Teja-ManiKumar/MEG/releases)
- **Aerodynamics Lab.** The authentic native captures are from revision `63528f64229de71654313ff20c19726332d004a5`, including the morphing-wing pressure overlay and fixed-wing trainer. The case includes the upstream UIUC validation chart within its original scope. [Native source](https://github.com/Teja-ManiKumar/aerodynamics-lab/tree/63528f64229de71654313ff20c19726332d004a5/apps/native) · [Validation chart](https://github.com/Teja-ManiKumar/aerodynamics-lab/blob/63528f64229de71654313ff20c19726332d004a5/docs/audit/phase5_blind_uiuc.png)
- **Electrophysics Lab.** The board, logic view and silent clip come from the WebAssembly build at revision `449cd00582bb69ed0e8db77168444d7d8bc436e4`. The separate capacitor demo uses the analytic RC response. [Source revision](https://github.com/Teja-ManiKumar/electrophysics-lab/tree/449cd00582bb69ed0e8db77168444d7d8bc436e4)
- **Archive and photography.** The 13 destinations, available application icons, eight gallery photos, waterside portrait and both temple images are retained. Source images are published as optimized responsive WebP files. Font and project licenses remain beside their assets.

## Extending the site

1. Refresh each flagship by updating the case and its evidence together. Include a source revision or release when a new result is published.
2. For new gallery pairs, provide dimensions and alt text and retain the full image links. The balance calculation works from the supplied aspect ratios. For a new overlay, measure the shared landmarks and document the optical adjustment.
3. When changing a type scale or layout, inspect the real columns at phone, tablet and desktop sizes. Capture the layout and visual motion, then update only the affected regression references.
4. Optional quantum-interference and a Joukowski airfoil remain outside this release. Any later model needs a defined physical scope, numerical tests and a keyboard-operable way to change its inputs.
5. The soundtrack keeps the same controls on each route. The public soundtrack needs redistribution permission. Real-device and field-performance checks depend on a published release and available devices.
