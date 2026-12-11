
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, statSync} from 'node:fs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const home = read('index.html');
const study = read('demos/solar-system.html');

test('Solar artwork is available in both routes and without scripts', () => {
  for (const page of [home, study]) {
    assert.match(page, /data-solar-motion/);
    assert.match(page, /src="(?:\.\.\/)?js\/solar\.js"/);
    assert.match(page, /src="(?:\.\.\/)?media\/solar-still\.webp"/);
  }
  assert.match(study, /Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus and Neptune/);
  assert.match(read('js/motion.js'), /prefers-reduced-motion: reduce/);
});

test('The soundtrack is configurable and uses one audio element', () => {
  const player = read('js/soundtrack.js');
  assert.equal(player.split('<audio ').length - 1, 1);
  assert.ok(player.includes('await audio.play()'));
  assert.ok(player.includes('preferences.paused !== true'));
  assert.ok(player.includes("window.addEventListener('pagehide'"));
  assert.match(player, /audio%20khaleja\.mp3/);
  assert.match(player, /interstellar\.mpeg/);
  const config = read('js/site-config.js');
  const publicTracks = [...config.matchAll(/url:'(media\/audio\/[^']+)'/g)].map(match=>match[1]);
  assert.deepEqual(publicTracks, ['media/audio/khaleja.mp3','media/audio/interstellar.mp3','media/audio/oppenheimer.mp3']);
  for (const track of publicTracks) {
    assert.ok(statSync(new URL('../' + track, import.meta.url)).size > 1000, track);
  }
});

test('Every terminal model has a project with a real destination and description', () => {
  const buttons = [...home.matchAll(/data-feature="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(buttons, ['aero', 'meg', 'notes']);
  for (const id of buttons) {
    const card = home.match(new RegExp('<article[^>]+id="project-' + id + '"[\\s\\S]*?</article>'))?.[0];
    assert.ok(card, id);
    assert.match(card, /class="source-link" href="https:\/\/(github\.com|play\.google\.com)\//);
    assert.match(card, /data-summary="[^"]+"/);
  }
});

test('Eight original photos have full-size fallbacks and both portraits are available', () => {
  const photos = home.split('class="gallery-grid"')[1].split('</section>')[0];
  assert.equal([...photos.matchAll(/class="gallery-open"/g)].length, 8);
  for (const entry of photos.matchAll(/<a href="([^"]+)" class="gallery-open"[^>]*>(<img[^>]+>)/g)) {
    const [, file, image] = entry;
    assert.ok(statSync(new URL('../' + file, import.meta.url)).size > 1000);
    assert.match(image, /width="\d+" height="\d+" alt="[^"]+" loading="lazy"/);
  }
  assert.match(home, /teja-by-the-water/);
  assert.match(home, /temple-stairs-low-poly/);
});

test('Three chosen quotes and the five-line signature appear in order', () => {
  const quotes = [...home.matchAll(/<blockquote><p>“(.+?)”<\/p><\/blockquote>/g)].map(match => match[1]);
  assert.deepEqual(quotes, [
    'A ship is always safe at the shore, but that is not what it is built for.',
    "I'd rather be hated for who I'm than loved for who I'm not.",
    'Everything is impossible until someone makes it possible.'
  ]);
  const signature = home.slice(home.indexOf('class="signature"'), home.indexOf('id="contact"'));
  assert.deepEqual([...signature.matchAll(/<p>([^<]+)<\/p>/g)].map(match => match[1]), [
    'Art in its appearance.', 'Mathematics in its design.', 'Physics in its behavior.',
    'Curiosity in its soul.', 'Freedom in its spirit.'
  ]);
  assert.doesNotMatch(home, /Nothing can bring me down except me|class="eclipse"/i);
});

test('The homepage restores the horizon and keeps engineering evidence in its own case study', () => {
  assert.match(home, /class="planet-horizon"/);
  assert.doesNotMatch(home, /things that inspire me/i);
  assert.match(home, /aero-native-morphing\.webp/);
  assert.doesNotMatch(home, /aero-uiuc\.webp/);
  assert.match(read('projects/aerodynamics-lab.html'), /aero-uiuc\.webp/);
});

test('Approved purpose, ambition, principles and Freedom occur once in reading order', () => {
  const visible = home.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
  const passages = [
    'I build with the belief that mathematics, physics, and intelligent systems can help us uncover deeper truths about space, the ocean, and the unknown.',
    'What inspires me most is the pursuit of ideas that seem impossible today but may become possible tomorrow.',
    'Science — the pursuit of understanding.',
    'Mathematics — the language of patterns.',
    'Art — the expression of perspective.',
    'Philosophy — the search for meaning.',
    'To think. To question. To explore.',
    'To create. To choose who I become.',
    'To live beyond the boundaries of what is expected.'
  ];
  let last = -1;
  for (const passage of passages) {
    assert.equal(visible.split(passage).length, 2, passage);
    const position = visible.indexOf(passage);
    assert.ok(position > last, passage);
    last = position;
  }
});


test('The five inspiration entries keep the approved personal passages and source credits', () => {
  const entries=home.split('<section class="minds"')[1].split('</section>')[0].match(/<article[\s\S]*?<\/article>/g);
  assert.equal(entries.length,5);
  const expected=[
    ['Nikola Tesla','Energy and invention','Tesla’s understanding of electricity and energy is one reason I’m building Electrophysics Lab. I want the freedom to explore electronics, invent logic systems, design chips and investigate unconventional architectures, including quantum computing.','I want tools that let me ask what technology could become.','Nikola_Tesla_by_Sarony_c1893.jpg'],
    ['Albert Einstein','Space, gravity and time','Einstein’s exploration of gravity, space and time inspires my curiosity about the fundamental nature of the universe. I want to understand the laws that govern reality and question what remains unexplained.','Mathematics, physics and intelligent systems are how I hope to explore those mysteries.','Einstein_1921_portrait2.jpg'],
    ['Leonardo da Vinci','Engineering and imagination','Leonardo’s ability to unite art, mathematics and invention is one reason I’m building Aerodynamics Lab. I want to design and understand flying machines of many forms, from conventional aircraft to morphing wings and ornithopters inspired by nature.','I want imagination to be the starting point of engineering.','Francesco_Melzi'],
    ['A. P. J. Abdul Kalam','Flight, engineering and possibility',"Kalam's journey in aerospace engineering inspires me to look beyond existing limitations and turn ambitious ideas into reality. His curiosity and dedication remind me that imagination becomes powerful when combined with knowledge and action.",'Ideas should not remain confined to imagination.','A._P._J._Abdul_Kalam_in_2008.jpg'],
    ['Aryabhata','Mathematics and the cosmos',"Aryabhata's exploration of mathematics and astronomy inspires my curiosity about the hidden relationships that govern the universe. His work represents the power of mathematical thought to understand things far beyond our immediate reach.",'Mathematics allows us to explore what our eyes cannot see.','2064_aryabhata-crp.jpg'],
  ];
  for(const [index,[name,eyebrow,passage,closing,credit]] of expected.entries()){
    const entry=entries[index];
    assert.ok(entry.includes('<h3 class="literary">'+name+'</h3>'));
    assert.ok(entry.includes('<p class="eyebrow">'+eyebrow+'</p>'));
    assert.ok(entry.includes('<p>'+passage+'</p>'));
    assert.ok(entry.includes('<p>'+closing+'</p>'));
    assert.ok(entry.includes('https://commons.wikimedia.org/wiki/File:') && entry.includes(credit),name);
  }
  assert.ok(entries[3].includes('https://creativecommons.org/licenses/by-sa/3.0/'));
  assert.match(entries[4],/<img[^>]+alt="Sculpture depicting Aryabhata[^"]*"/);
});
