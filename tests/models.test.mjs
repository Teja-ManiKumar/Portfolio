
import test from 'node:test';
import assert from 'node:assert/strict';
import orbitMath from '../js/orbits.js';
import models from '../js/lab-models.js';
import wingFlow from '../js/wing-flow.js';
import experiments from '../js/experiments-math.js';
import waves from '../js/waves.js';
import visualMath from '../js/visual-math.js';
import identityMath from '../js/numerical-identity.js';
import resonance from '../js/resonance.js';
import {readFileSync} from 'node:fs';

const approx = (actual, expected, tolerance = 1e-10) => {
  assert.ok(Math.abs(actual - expected) < tolerance, actual + ' is not close to ' + expected);
};

test('Kepler iteration recovers mean anomaly for the displayed range', () => {
  for (const eccentricity of [0, .017, .056, .206, .85, .999]) {
    for (let step = -24; step <= 24; step++) {
      const mean = step * Math.PI / 6;
      const anomaly = orbitMath.eccentricAnomaly(mean, eccentricity);
      approx(anomaly - eccentricity * Math.sin(anomaly), mean % orbitMath.turn);
    }
  }
});

test('Ellipses use the solar focus and move faster near perihelion', () => {
  const a = .63, e = .206;
  const atPerihelion = orbitMath.orbitalPosition(a, e, 0);
  const atAphelion = orbitMath.orbitalPosition(a, e, Math.PI);
  approx(atPerihelion[0], a * (1 - e));
  approx(atAphelion[0], -a * (1 + e));
  const near = orbitMath.orbitalPosition(a, e, .001);
  const far = orbitMath.orbitalPosition(a, e, Math.PI + .001);
  assert.ok(Math.abs(near[1]) > Math.abs(far[1]));
});

test('Procedural sky samples repeat for the same seed', () => {
  const left = orbitMath.seededRandom(100);
  const right = orbitMath.seededRandom(100);
  for (let index = 0; index < 12; index++) {
    const sample = left();
    assert.equal(sample, right());
    assert.ok(sample >= 0 && sample < 1);
  }
});

test('Thin-wing coefficient is zero at zero incidence and signed on either side', () => {
  approx(models.thinWingLift(0), 0);
  approx(models.thinWingLift(10), 1.096622711232151);
  approx(models.thinWingLift(-10), -models.thinWingLift(10));
});

test('RC charging starts at zero and reaches 63.2% after a time constant', () => {
  const supply = 5, capacitance = .0001, ohms = 10000;
  approx(models.capacitorVoltage(0, ohms, capacitance, supply), 0);
  approx(models.capacitorVoltage(1, ohms, capacitance, supply), supply * (1 - Math.exp(-1)));
  assert.ok(models.capacitorVoltage(1, ohms * 2, capacitance, supply) < models.capacitorVoltage(1, ohms, capacitance, supply));
});

test('Golden proportions and Fibonacci spacing match the design tokens', () => {
  const {phi, golden, fibonacci} = visualMath;
  approx(golden, phi - 1);
  approx(golden * golden + golden, 1);
  const css = readFileSync(new URL('../styles/portfolio.css', import.meta.url), 'utf8');
  const ratio = Number(css.match(/--type-ratio:\s*([\d.]+);/)[1]);
  approx(ratio, Math.sqrt(phi), 1e-7);
  for (const [index, value] of fibonacci.entries()) {
    if (index > 1) assert.equal(value, fibonacci[index - 1] + fibonacci[index - 2]);
    const token = new RegExp('--space-' + value + ':\\s*([\\d.]+)rem;');
    approx(Number(css.match(token)[1]) * 16, value);
  }
});

test('A critically damped spring gives equal motion for coarse and fine sampling', () => {
  const {spring} = visualMath;
  const combined = spring(.5, 0, 1, 4.5, .35);
  const first = spring(.5, 0, 1, 4.5, .10);
  const divided = spring(first.position, first.velocity, 1, 4.5, .25);
  approx(combined.position, divided.position);
  approx(combined.velocity, divided.velocity);
  const settled = spring(.5, 0, 1, 4.5, 4);
  assert.ok(combined.position > .5 && combined.position < settled.position && settled.position < 1);
});

test('Horizon geometry and scattering behave at the center, limb, and scale height', () => {
  const {horizonOffset, atmosphere} = visualMath;
  approx(horizonOffset(0, 180), 0);
  approx(horizonOffset(1, 180), 180);
  approx(horizonOffset(-.65, 180), horizonOffset(.65, 180));
  approx(atmosphere(0, 6), 1);
  approx(atmosphere(6, 6), Math.exp(-1));
  assert.ok(atmosphere(12, 6) < atmosphere(6, 6));
});

test('Neutral gray interpolation honors endpoints and the perceptual midpoint', () => {
  const {perceptualGray} = visualMath;
  assert.equal(perceptualGray(0, 255, 0), 0);
  assert.equal(perceptualGray(0, 255, 1), 255);
  assert.equal(perceptualGray(0, 255, .5), 99);
  assert.equal(perceptualGray(220, 20, .37), perceptualGray(20, 220, .63));
});

test('Gallery ratios respond to aspect ratios while retaining a focal preference', () => {
  const {galleryShare} = visualMath;
  assert.ok(galleryShare(1.5, 1.5, true) > .5);
  assert.ok(galleryShare(1.5, 1.5, false) < .5);
  assert.ok(galleryShare(2.2, 1, true) > galleryShare(1.3, 1, true));
  assert.ok(galleryShare(13, .08, true) <= .72);
});

test('Cylinder velocity has zero normal component on the surface and rotates with the stream', () => {
  for (let i = 0; i < 16; i++) {
    const angle = i / 16 * Math.PI * 2;
    const x = Math.cos(angle), y = Math.sin(angle);
    const [u, v] = experiments.cylinderFlow(x, y, .42);
    approx(x * u + y * v, 0);
  }
  const [u, v] = experiments.cylinderFlow(1e5, 0, .47);
  approx(u, Math.cos(.47), 2e-10);
  approx(v, Math.sin(.47), 2e-10);
  const points = experiments.streamline(experiments.cylinderFlow, [-7, .3], .04, 370, (x, y) => Math.hypot(x, y) < 1);
  assert.ok(points.at(-1)[0] > 3);
  assert.ok(points.every(([x, y]) => Math.hypot(x, y) > 1));
});

test('Dipole parity, finite softened field, and field-line termination', () => {
  const {dipoleField, streamline} = experiments;
  const a = dipoleField(.4, .8, 2);
  const b = dipoleField(-.4, .8, 2);
  approx(a[0], b[0]);
  approx(a[1], -b[1]);
  assert.ok(dipoleField(-1, 0, 2).every(Number.isFinite));
  const line = streamline((x, y) => dipoleField(x, y, 2), [-.9, 0], .035, 100, x => x > .93);
  assert.ok(line.at(-1)[0] > .88 && line.at(-1)[0] < 1);
});

test('Lorenz RK4 converges against finer steps over two model seconds', () => {
  function evolve(dt) {
    let point = [1, 1, 1];
    for (let i = 0; i < Math.round(2 / dt); i++) point = experiments.lorenzStep(point, dt);
    return point;
  }
  const reference = evolve(.00125);
  const gap = point => Math.hypot(...point.map((value, i) => value - reference[i]));
  assert.ok(gap(evolve(.01)) < .0005);
  assert.ok(gap(evolve(.005)) < gap(evolve(.01)) / 10);
});

test('Crossed wave contributions superpose, attenuate with depth, and report the actual slope', () => {
  const {oceanSample} = waves;
  const sample = oceanSample(.33, .21, 1.2, .72);
  const offset = 1e-5;
  const slope = (oceanSample(.33 + offset, .21, 1.2, .72).height -
    oceanSample(.33 - offset, .21, 1.2, .72).height) / (2 * offset);
  approx(slope, sample.dx, 1e-7);
  assert.notEqual(oceanSample(.33, .21, 1.2, .72, 0, 0).height, sample.height);
  for (const key of ['height', 'ux', 'uy']) assert.ok(Math.abs(oceanSample(.33, .21, 1.2, .72, 2)[key]) < .001);
});

test('Orbital clock position agrees at 30, 60 and 120 samples per second', () => {
  const exact = orbitMath.orbitalPosition(.37, .017, 2.92 + 3 * .146);
  for (const frequency of [30, 60, 120]) {
    let time = 0;
    for (let i = 0; i < frequency * 3; i++) time += 1 / frequency;
    const point = orbitMath.orbitalPosition(.37, .017, 2.92 + time * .146);
    point.forEach((value, index) => approx(value, exact[index]));
  }
});

test('Cylinder circulation contributes the analytic tangential speed and no normal flow', () => {
  const [u,v] = experiments.cylinderFlow(1,0,0,2.3,Math.PI*2);
  approx(u,0);
  approx(v,1);
  const [a,b] = experiments.cylinderFlow(1e6,0,.42,2.3,3);
  approx(a,2.3*Math.cos(.42),1e-9);
  approx(b,2.3*Math.sin(.42),1e-6);
});

test('Time-integrated tracers remain outside the cylinder and agree across refresh rates', () => {
  const field = (x,y) => experiments.cylinderFlow(x,y,.33,2.3,3);
  function timePath(rate) {
    let point = [-3.9,.61];
    const step = experiments.fixedStepper(1/120,dt => {
      const next = experiments.tracerStep(point,dt,field);
      assert.ok(next && Math.hypot(...next)>=1.018);
      point = next;
    });
    for(let frame=0;frame<rate*4;frame++) step(1/rate);
    return point;
  }
  const expected=timePath(120);
  for (const rate of [30,60]) timePath(rate).forEach((value,index)=>approx(value,expected[index]));
  assert.equal(experiments.tracerStep([-2,0],1,()=>[4,0]),null);
});

test('Discharge is continuous across a switch and RC exponential agrees across refresh rates', () => {
  const charged=experiments.rcVoltage(0,5,1,1);
  approx(charged,5*(1-Math.exp(-1)));
  approx(experiments.rcVoltage(charged,0,1,0),charged);
  approx(experiments.rcVoltage(charged,0,1,1),charged*Math.exp(-1));
  for(const rate of [30,60,120]){
    let v=0;
    for(let i=0;i<rate;i++) v=experiments.rcVoltage(v,5,1,1/rate);
    for(let i=0;i<rate;i++) v=experiments.rcVoltage(v,0,1,1/rate);
    approx(v,charged*Math.exp(-1));
  }
});

test('Movable softened charges superpose and wave phase reverses the second component', () => {
  const charges=[[-2,.7,1],[1.3,-.6,-1.65]];
  const sum=experiments.chargeField(.2,.8,charges);
  const [a,b]=charges.map(charge=>experiments.chargeField(.2,.8,[charge]));
  sum.forEach((value,index)=>approx(value,a[index]+b[index]));
  const args=[.35,.37,1.1,.63,0];
  const pure=waves.oceanSample(...args,0).height;
  const crest=waves.oceanSample(...args,.83,1.51,.17,1.2).height;
  const trough=waves.oceanSample(...args,.83,1.51,.67,1.2).height;
  approx((crest+trough)/2,pure);
});

test('The numerical identity, all eighteen groups, and Platonic duals are exact', () => {
  const math = identityMath;
  const visual = visualMath;
  assert.deepEqual(math.numericalIdentity, [[20,12,20,3],[4,19,9,23],[10,22,5,18],[21,2,21,11]]);
  assert.equal(math.format(3), '03');
  assert.equal(math.groups.length, 18);
  assert.equal(new Set(math.groups.map(([, cells]) => cells.join(','))).size, 18);
  for (let i = 0; i < math.groups.length; i++) {
    assert.equal(new Set(math.groups[i][1]).size, 4);
    assert.equal(math.evaluate(i).sum, 55, math.groups[i][0]);
  }
  const [icosahedron,dodecahedron] = math.duals(visual.phi);
  assert.deepEqual([icosahedron,dodecahedron].map(shape=>[shape.vertices.length,shape.edges.length,shape.faces.length]),[[12,30,20],[20,30,12]]);
  assert.ok(dodecahedron.faces.every(face=>face.length===5));
  assert.ok(dodecahedron.edges.every(edge=>edge.length===2));
  assert.ok(Math.abs(visual.goldenAngle * 180/Math.PI - 137.507764) < .000001);
  assert.equal(visual.fibonacci.at(-1), 233);
});

test('Thin-wing force is zero at rest, signed at positive speed, and proportional to airspeed squared', () => {
  const {thinWingForce} = models;
  assert.equal(thinWingForce(-5,0),0);
  assert.equal(thinWingForce(0,20),0);
  assert.ok(thinWingForce(-5,20)<0);
  assert.equal(thinWingForce(5,20),4*thinWingForce(5,10));
});

test('Resonance normalizes PCM RMS and linear spectral power and has sample-independent envelope decay', () => {
  const {rms, binHz, bandPower, ease, point} = resonance;
  const period = Float32Array.from({length:2048}, (_,i)=>Math.sin(i * Math.PI*2/32));
  assert.ok(Math.abs(rms(period) - Math.SQRT1_2) < 1e-7);
  assert.equal(rms(new Float32Array(2048)),0);
  const bins=new Float32Array(1024).fill(-Infinity);
  bins[4]=-20;
  bins[85]=-30;
  bins[320]=-10;
  assert.equal(binHz(320,48000,2048),7500);
  assert.ok(Math.abs(bandPower(bins,48000,2048,[35,180])-.01/6)<1e-10);
  assert.ok(bandPower(bins,48000,2048,[180,2500])>0);
  assert.ok(bandPower(bins,44100,2048,[2500,10000])>0);
  assert.equal(bandPower(bins,48000,2048,[10000,16000]),0);
  for (const timeConstant of [.052,.21,.38]) {
    let value=1;
    for (let i=0;i<60;i++) value=ease(value,0,1/60,timeConstant);
    assert.ok(Math.abs(ease(1,0,1,timeConstant)-value)<1e-12);
  }
  const still=point(1,4,[0,0,0,0],0);
  assert.deepEqual(point(1,4,[0,0,0,0],2),still);
  const moving=point(1,4,[1,1,1,1],2);
  assert.ok(moving.every(Number.isFinite));
  assert.ok(Math.abs(moving[0])>Math.abs(still[0]));
});


test('Joukowski flow is tangent to the displayed surface and finite at the Kutta edge', () => {
  for (const angle of [-10,-5,0,5,10]) {
    const field = wingFlow.create(angle,20);
    for (let i=1;i<180;i++) {
      const theta=i*Math.PI/90;
      const [x,y]=field.surface(theta);
      const [x0,y0]=field.surface(theta-1e-5), [x1,y1]=field.surface(theta+1e-5);
      const [u,v]=field.velocity(x,y);
      const normalSpeed=(u*(y1-y0)-v*(x1-x0))/Math.hypot(x1-x0,y1-y0);
      assert.ok(Math.abs(normalSpeed)<1e-5, 'normal speed '+normalSpeed+' at '+angle+'°');
    }
    const tip = field.surface(0);
    assert.ok(field.velocity(...tip).every(Number.isFinite));
    assert.ok(Math.hypot(...field.velocity(...tip))<35);
    const free=field.velocity(140,65);
    assert.ok(Math.abs(free[0]-20)<.07 && Math.abs(free[1])<.07);
    assert.ok(!field.outside(0,0));
    assert.equal(Math.sign(field.circulation),angle === 0 ? -0 : -Math.sign(angle));
  }
});

test('Wing tracers remain outside the display geometry at supported speeds and angles', () => {
  for (const angle of [-10,0,10]) {
    const flow = wingFlow.create(angle,35);
    const rest = wingFlow.create(angle,0);
    assert.deepEqual(rest.velocity(-1.5,.35),[0,0]);
    for (let row=-8;row<=8;row++) {
      let point=[-1.5,row*.078+.025];
      for (let i=0;i<140 && point[0]<1.5;i++) {
        const next = flow.trace(point,1/240);
        if (!next) break;
        for (let j=0;j<=20;j++) {
          const u=j/20;
          assert.ok(flow.outside(point[0]+u*(next[0]-point[0]),point[1]+u*(next[1]-point[1])));
        }
        point=next;
      }
    }
  }
});
