import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {statSync,readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('Restored soundtrack is playable using the original MP3',()=>{
  assert.ok(html.includes('<audio id="cosmic-audio" controls loop preload="none"'));
  assert.ok(html.includes('<source src="media/audio khaleja.mp3" type="audio/mpeg">'));
  assert.ok(html.includes('href="media/audio khaleja.mp3" download'));
  assert.doesNotMatch(html,/<audio\b[^>]*autoplay/);
  assert.ok(statSync(new URL('../media/audio khaleja.mp3',import.meta.url)).size>10000);
});
test('Original solar system is active without Three.js overlays',()=>{
  const renderer = html.match(/^    const heroCanvas = document\.getElementById\('hero-cosmos'\);[\s\S]*?^    animateHeroCosmos\(\);/m)?.[0];
  assert.ok(renderer, 'original renderer and entry point');
  assert.equal(createHash('sha256').update(renderer).digest('hex'), '7a12030b3ef8a66dffa212a981d6e8fc30915f46cf8a7cae4d6a03e77dd11cff');
  assert.match(html,/function animateHeroCosmos\(\)/);
  assert.match(html,/requestAnimationFrame\(animateHeroCosmos\)/);
  assert.match(html,/id="hero-cosmos"/);
  assert.doesNotMatch(html,/hero-cosmos-3d|js\/cosmic-three\.mjs|three-ready/);
});

test('Every terminal model has a project entry with a real destination and description', () => {
  const buttons = [...html.matchAll(/data-feature="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(buttons, ['aero', 'meg', 'notes']);
  for (const id of buttons) {
    const card = html.match(new RegExp('<article[^>]+id="project-' + id + '"[\\s\\S]*?</article>'))?.[0];
    assert.ok(card, id);
    assert.match(card, /class="source-link" href="https:\/\/(github\.com|play\.google\.com)\//);
    assert.match(card, /data-summary="[^"]+"/);
  }
});
