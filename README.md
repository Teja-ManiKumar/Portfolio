# Teja ManiKumar

My portfolio brings together five Android releases and eight public projects. The homepage pairs my original animated solar system with a small terminal for exploring three of those projects. [Visit the portfolio](https://teja-manikumar.github.io/Portfolio/) · [GitHub](https://github.com/Teja-ManiKumar) · [Google Play](https://play.google.com/store/apps/developer?id=GodDolphin)

## Explore

- Choose Aerodynamics Lab, MEG, or Snap Notes in the project terminal. Drag the character model or focus it and use the arrow keys to turn it. Rotation can be paused and starts paused when the visitor prefers reduced motion.
- Enter `help` for the command list, `view meg` to switch models, or `find offline` to search the full index. Each project links to its repository or Play listing.
- The ten-second tap challenge, standalone solar study, and original soundtrack are available on the page. Playback starts when the visitor presses Play.

## Run locally

Open `index.html` in a browser, or serve the repository directory with `python -m http.server`. Run `npm test` for the repository checks. The site uses plain HTML, CSS, and JavaScript and has no build step.

The project index in `index.html` supplies the text and destinations for the cards, detail dialogs, search, and featured terminal. The original 2D solar renderer and theme stylesheet are in the same file. The project terminal draws its own character models in `js/project-terminal.js`.
