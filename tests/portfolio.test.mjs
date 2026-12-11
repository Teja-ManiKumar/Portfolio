
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, statSync} from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const homepage = read('index.html');
const pages = ['index.html', 'demos/solar-system.html', 'demos/playground.html', 'projects/meg.html',
  'projects/aerodynamics-lab.html', 'projects/electrophysics-lab.html'];
const publicBase = 'https://teja-manikumar.github.io/Portfolio/';
const filesBase = new URL('../', import.meta.url);

test('Identity and updated résumé appear on the homepage', () => {
  assert.match(homepage, /<title>Teja ManiKumar/);
  assert.doesNotMatch(homepage, /github\.com\/TejaAlla|your-email@example\.com|Teja Alla/);
  const resume = 'media/teja-resume.pdf';
  assert.equal(homepage.split(resume).length - 1, 4);
  assert.match(homepage, /<span id="contact-phone">xxxxxxxxxx<\/span>/);
  assert.doesNotMatch(homepage, /href="tel:|data-copy="contact-phone"/);
});

test('The catalog retains all thirteen upstream destinations', () => {
  const cards = [...homepage.matchAll(/<article class="project-card"[^>]+>[\s\S]+?<\/article>/g)];
  assert.equal(cards.length, 13);
  const destinations = cards.map(([card]) => card.match(/class="source-link" href="([^"]+)"/)[1]);
  const android = ['com.ffsensiai.app', 'com.aimforge.aimforge_ai', 'com.god88.snapnotes', 'com.god88.tap_slice', 'com.god88.numbernest'];
  const repos = ['Teja-ManiKumar/MEG', 'Teja-ManiKumar/aerodynamics-lab', 'Teja-ManiKumar/electrophysics-lab',
    'Teja-ManiKumar/where-is-my-bus', 'Teja-ManiKumar/universal-decoder', 'saikumar1982/CrowdSync', 'saikumar1982/store', 'saikumar1982/Level-Up'];
  assert.deepEqual(destinations.sort(), [
    ...android.map(id => 'https://play.google.com/store/apps/details?id=' + id),
    ...repos.map(name => 'https://github.com/' + name)
  ].sort());
});

test('Every local link, asset, and fragment resolves under the repository subpath', () => {
  for (const path of pages) {
    const html = read(path);
    const source = new URL(path, publicBase);
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, path + ' has duplicate IDs');
    const references = [...html.matchAll(/\b(?:href|src|poster|data-track|data-screenshot)="([^"]+)"/g)].map(match => match[1]);
    for (const [, candidates] of html.matchAll(/\bsrcset="([^"]+)"/g)) {
      references.push(...candidates.split(',').map(candidate => candidate.trim().split(' ')[0]));
    }
    for (const reference of references) {
      if (/^(https?:|mailto:|tel:)/.test(reference)) continue;
      const target = new URL(reference, source);
      assert.ok(target.href.startsWith(publicBase), reference + ' escaped the repository subpath');
      const targetPath = target.pathname.slice(new URL(publicBase).pathname.length) || 'index.html';
      assert.ok(statSync(new URL(targetPath, filesBase)).isFile(), targetPath);
      if (target.hash) assert.ok(read(targetPath).includes('id="' + target.hash.slice(1) + '"'), reference);
    }
  }
});

test('Canonical URLs, sitemap, and a social preview cover the public pages', () => {
  const sitemap = read('sitemap.xml');
  for (const path of pages) {
    const canonical = publicBase + (path === 'index.html' ? '' : path);
    assert.ok(read(path).includes('rel="canonical" href="' + canonical + '"'), path);
    assert.ok(sitemap.includes('<loc>' + canonical + '</loc>'), path);
  }
  assert.match(homepage, /property="og:image" content="https:\/\/[^"]+\/media\/social-preview.jpg"/);
  assert.ok(statSync(new URL('media/social-preview.jpg', filesBase)).size > 1000);
});

test('Critical first-render assets stay below 245 KiB uncompressed', () => {
  const files = ['index.html', 'styles/portfolio.css', 'styles/editorial.css', 'js/portfolio.js',
    'js/solar.js', 'js/orbits.js', 'js/sky.js', 'js/motion.js', 'js/visual-math.js',
    'js/atmosphere.js', 'js/waves.js', 'js/site-config.js', 'js/contact.js', 'js/gallery.js', 'js/soundtrack.js',
    'media/solar-still.webp', 'media/fonts/inter.woff2',
    'media/fonts/InstrumentSerif-Regular.woff2', 'media/orbit.png'];
  const bytes = files.reduce((total, path) => total + statSync(new URL(path, filesBase)).size, 0);
  assert.ok(bytes <= 245 * 1024, bytes + ' bytes');
});
test('Each flagship displays a pinned source excerpt and repository provenance', () => {
  for(const [id,prefix] of [['meg','MEG'],['aero','aerodynamics-lab'],['electro','electrophysics-lab']]) {
    const page = read('projects/' + prefix.toLowerCase() + '.html');
    const excerpt = page.split('id="code-' + id + '"')[1].split('</article>')[0];
    assert.match(excerpt, /<pre tabindex="0"/);
    const links=[...excerpt.matchAll(/href="([^"]+)"/g)].map(match=>match[1]);
    assert.ok(links.some(url=>url.startsWith('https://github.com/Teja-ManiKumar/'+prefix+'/blob/') && /\/blob\/[a-f0-9]{40}\/.+#L\d+-L\d+$/.test(url)));
    assert.ok(links.some(url=>/\/blob\/[a-f0-9]{40}\/LICENSE$/.test(url)));
  }
  assert.match(homepage,/Git Wrapped 2026 · third-party recap/);
});
