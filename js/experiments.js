(() => {
  const {cylinderFlow, chargeField, tracerStep, fixedStepper, rcVoltage, streamline, lorenzStep} = experimentMath;
  const {oceanSample} = waveMath;
  const radians = degrees => degrees * Math.PI / 180;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const turn = Math.PI * 2;

  function line(pen, points, color, width = 1) {
    if (!points.length) return;
    pen.beginPath();
    pen.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) pen.lineTo(...points[i]);
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.stroke();
  }

  function dot(pen, x, y, size, color) {
    pen.beginPath();
    pen.arc(x, y, size, 0, turn);
    pen.fillStyle = color;
    pen.fill();
  }

  function fieldView(w, h) {
    const unit = Math.min(w / 11.7, h / 6.3);
    return {
      unit,
      project: ([x, y]) => [w / 2 + x * unit, h / 2 - y * unit],
      unproject: (x, y) => [(x - w / 2) / unit, (h / 2 - y) / unit],
    };
  }

  function flow() {
    let field, lines, heading, tracers = [], order = 0;
    function seed(index, scattered) {
      const x = scattered ? (index * visualMath.golden % 1) * 13 - 6.5 : -6.8;
      const y = ((index * .754877666 % 1) - .5) * 7.2;
      const point = [x * Math.cos(heading) - y * Math.sin(heading), x * Math.sin(heading) + y * Math.cos(heading)];
      return Math.hypot(...point) > 1.04 ? point : seed(index, false);
    }
    function update({heading:angle, speed, circulation}) {
      heading = radians(angle);
      field = (x, y) => cylinderFlow(x, y, heading, speed, circulation);
      lines = Array.from({length:23}, (_, i) => {
        const side = (i - 11) * .39 + .085;
        return streamline(field, [-7.2 * Math.cos(heading) - side * Math.sin(heading),
          -7.2 * Math.sin(heading) + side * Math.cos(heading)], .072, 240,
        (x, y) => Math.hypot(x, y) < 1.025 || Math.hypot(x, y) > 11);
      });
      if (!tracers.length) scatter();
      return 'Peak surface speed ' + (2 * speed + Math.abs(circulation) / turn).toFixed(2) + ' units/s.';
    }
    function scatter() {
      order = 0;
      tracers = Array.from({length:133}, () => seed(++order, true));
    }
    let integrate;
    function resetStep() {
      if (field) scatter();
      integrate = fixedStepper(1 / 120, dt => {
        for (let i = 0; i < tracers.length; i++) {
          const next = tracerStep(tracers[i], dt, field);
          tracers[i] = next && Math.hypot(...next) < 8.4 ? next : seed(++order, false);
        }
      });
    }
    resetStep();
    return {update, reset:resetStep, advance:dt => integrate(dt),
      draw(pen, w, h) {
        const {unit, project} = fieldView(w, h);
        for (const [index, points] of lines.entries()) line(pen, points.map(project), index % 4 ? '#8d8d8d52' : '#c8c8c88a');
        const gradient = pen.createLinearGradient(w / 2 - unit, 0, w / 2 + unit, h / 2);
        gradient.addColorStop(0, '#313131');
        gradient.addColorStop(1, '#0a0a0a');
        dot(pen, w / 2, h / 2, unit, gradient);
        pen.strokeStyle = '#a4a4a4';
        pen.stroke();
        for (const [index, tracer] of tracers.entries()) {
          const xy = project(tracer);
          const [u, v] = field(...tracer);
          const tail = project([tracer[0] - u * .05, tracer[1] - v * .05]);
          line(pen, [xy, tail], index % 5 ? '#d4d4d4ad' : '#ffffff', index % 5 ? 1 : 1.5);
          dot(pen, ...xy, index % 5 ? .9 : 1.55, '#ededed');
        }
      }
    };
  }

  function wing() {
    const surfaceSamples = 144;
    const tracerCount = 48;
    let angle = 0, speed = 20, field, outline, lines, integrate, particles = [], order = 0;
    function seed(index, scattered) {
      if (!scattered) return [-1.55, ((index * visualMath.golden) % 1 - .5) * 1.55];
      const path = lines[index % lines.length];
      return path[Math.floor((index * .754877666 % 1) * path.length)];
    }
    function reset() {
      order = 0;
      particles = lines.length ? Array.from({length:tracerCount}, () => seed(++order,true)) : [];
      integrate = fixedStepper(1/240, dt => {
        particles = particles.map(point => {
          const next = field.trace(point, dt);
          return next && next[0] < 1.56 && Math.abs(next[1]) < .86 ? next : seed(++order,false);
        });
      });
    }
    return {
      update(params) {
        const changedAngle = angle !== params.angle;
        ({angle,speed} = params);
        field = wingFlow.create(angle,speed);
        if (!outline || changedAngle) {
          outline = Array.from({length:surfaceSamples+1}, (_,index)=>field.surface(index*turn/surfaceSamples));
          const shape = wingFlow.create(angle,1);
          lines = Array.from({length:19}, (_,index) => {
            const path = streamline(shape.velocity, [-1.52,(index-9)*.084+.025],.012,310,
              (x,y)=>x>1.53||Math.abs(y)>.85||!shape.outside(x,y,.009));
            const firstCrossing = path.findIndex((point,i)=>i>0&&!shape.clearSegment(path[i-1],point,.009));
            return firstCrossing < 0 ? path : path.slice(0,firstCrossing);
          });
          reset();
        }
        const cl = labModels.thinWingLift(angle);
        const force = labModels.thinWingForce(angle,speed);
        return 'Cₗ ' + cl.toFixed(3) + ' · lift ' + force.toFixed(1) + ' N/m';
      },
      reset,
      advance(dt) { if (speed > 0) integrate(dt * .105); },
      draw(pen,w,h) {
        const cx=w*.5, cy=h*.325, chord=Math.min(w*.32,h*.47);
        const project=([x,y])=>[cx+x*chord,cy-y*chord];
        if (speed > 0) {
          pen.save();
          pen.beginPath(); pen.rect(w*.025,h*.025,w*.95,h*.61); pen.clip();
          for (const [index,path] of lines.entries()) {
            line(pen,path.map(project),index%3 ? '#b3b3b352' : '#dcdcdc8a');
          }
          for (const [index,point] of particles.entries()) {
            dot(pen,...project(point),index%4 ? .95 : 1.42,index%4 ? '#d8d8d8bd' : '#ffffff');
          }
          pen.restore();
        }
        line(pen,outline.map(project),'#ededed',1.55);
        pen.closePath();
        const shade=pen.createLinearGradient(cx,cy-chord*.14,cx,cy+chord*.14);
        shade.addColorStop(0,'#b1b1b1'); shade.addColorStop(1,'#343434');
        pen.fillStyle=shade; pen.fill(); pen.stroke();
        const force=labModels.thinWingForce(angle,speed);
        if (force) {
          const sign=Math.sign(force), origin=cy-sign*chord*.12;
          const head=origin-sign*Math.min(h*.20,Math.abs(force)/850*h*.20+9);
          line(pen,[[cx,origin],[cx,head],[cx-5,head+7*sign],[cx,head],[cx+5,head+7*sign]],'#f5f5f5',1.45);
        }
        line(pen,[[w*.12,h*.653],[w*.88,h*.653]],'#414141');
        const left=w*.18, width=w*.64, mid=h*.805, rise=h*.105;
        line(pen,[[left,mid],[left+width,mid]],'#737373');
        line(pen,[[w*.5,mid-rise],[w*.5,mid+rise]],'#737373');
        line(pen,[[left,mid+rise],[left+width,mid-rise]],'#aaa',1.5);
        dot(pen,left+(angle+10)*width/20,mid-angle*rise/10,3.2,'#fff');
        pen.font='13px monospace'; pen.fillStyle='#d7d7d7'; pen.textAlign='center';
        pen.fillText('−10°',left,mid+rise+16); pen.fillText('+10°',left+width,mid+rise+16);
        pen.fillText('Cₗ',w*.5+19,mid-rise+5);
      }
    };
  }

  function electric() {
    let charges, paths, time = 0, selected = -1;
    function update(v) {
      charges = [[v.px,v.py,1],[v.nx,v.ny,-v.strength]];
      const direction = (x,y) => chargeField(x,y,charges);
      const [[x,y],[nx,ny]] = charges;
      paths = Array.from({length:34}, (_, i) => {
        const angle = i * turn / 34;
        return streamline(direction, [x + .10*Math.cos(angle), y + .10*Math.sin(angle)], .045, 320,
          (x,y) => Math.hypot(x - nx,y - ny) < .074 || Math.hypot(x,y) > 9.5);
      });
      return 'Charge separation ' + Math.hypot(x - nx, y - ny).toFixed(2) + ' units.';
    }
    return {
      update, reset() { time = 0; },
      advance(dt) { time += dt; },
      hit(x, y, w, h) {
        const {project} = fieldView(w,h);
        selected = charges.findIndex(charge => {
          const point = project(charge);
          return Math.hypot(x - point[0], y - point[1]) < 26;
        });
        return selected !== -1;
      },
      drag(x,y,w,h, change) {
        const prefix = selected ? 'n' : 'p';
        const [worldX,worldY] = fieldView(w,h).unproject(x,y);
        change({[prefix+'x']:worldX,[prefix+'y']:worldY});
      },
      draw(pen,w,h) {
        const {project, unit} = fieldView(w,h);
        for (const [index, points] of paths.entries()) {
          line(pen, points.map(project), index % 4 ? '#a5a5a565' : '#e2e2e29a', index % 4 ? .8 : 1.25);
          if (points.length < 5) continue;
          const cursor = (time * 17 + index * 5.79) % (points.length - 1);
          const start = points[Math.floor(cursor)], end = points[Math.floor(cursor) + 1], mix = cursor % 1;
          const coord = [start[0] + mix * (end[0] - start[0]), start[1] + mix * (end[1] - start[1])];
          const [x,y] = project(coord);
          const angle = Math.atan2(start[1] - end[1], end[0] - start[0]);
          line(pen, [[x - 4 * Math.cos(angle - .65),y - 4 * Math.sin(angle - .65)],[x,y],
            [x - 4 * Math.cos(angle + .65),y - 4 * Math.sin(angle + .65)]], '#f5f5f5', 1.2);
        }
        for (const [index, charge] of charges.entries()) {
          const [x,y] = project(charge);
          const size = Math.max(11, unit * .23);
          dot(pen, x,y,size,index ? '#101010' : '#ddd');
          pen.strokeStyle = '#ccc';
          pen.stroke();
          pen.fillStyle = index ? '#eee' : '#111';
          pen.font = '16px monospace'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
          pen.fillText(index ? '−' : '+',x,y);
        }
      }
    };
  }

  function lorenz() {
    let traces, rememberedDelta, angle = 0, target = 0, elapsed = 0;
    let yaw = {position:0,velocity:0};
    function advanceStep(step) {
      for (const trail of traces) {
        trail.push(lorenzStep(trail.at(-1), step));
        if (trail.length > 1152) trail.shift();
      }
    }
    let stepper = fixedStepper(.01, advanceStep);
    function reset() {
      traces = [[[1,1,1]],[[1 + rememberedDelta,1,1]]];
      for (let i = 0; i < 1750; i++) advanceStep(.01);
      stepper = fixedStepper(.01, advanceStep);
      yaw = {position:target,velocity:0};
      elapsed = 0;
    }
    return {reset,
      update({delta,camera}) {
        target = radians(camera);
        if (delta !== rememberedDelta) { rememberedDelta = delta; reset(); }
        if (!portfolioMotion.enabled) yaw = {position:target,velocity:0};
        return 'Solid and dashed traces · initial gap ' + delta.toFixed(3) + '.';
      },
      advance(dt) {
        elapsed += dt;
        angle = target + Math.sin(elapsed * .14) * .20;
        yaw = visualMath.spring(yaw.position, yaw.velocity, angle, 6, dt);
        stepper(dt);
      },
      draw(pen,w,h) {
        const view = Math.min(w / 57, h / 58);
        const sine = Math.sin(yaw.position), cosine = Math.cos(yaw.position);
        const project = ([x,y,z]) => {
          const lateral = x*cosine - y*sine;
          const depth = x*sine + y*cosine;
          const perspective = 1 / (1 - depth * .007);
          return [w/2 + lateral * view * perspective, h*.54 - (z - 24 + depth*.18) * view * perspective, depth];
        };
        const strokes = [];
        const tips = [];
        for (const [index, trail] of traces.entries()) {
          const pixels = trail.map(project);
          for (let start = 0; start < pixels.length - 1; start += 34) {
            const points = pixels.slice(start,start + 35);
            const age = start / pixels.length;
            const depth = (points[0][2] + points.at(-1)[2]) / 2;
            const depthLight = clamp(.68 + depth * .014, .28, .98);
            strokes.push({points:points.map(point => point.slice(0,2)), age, depth, depthLight, index});
          }
          tips.push(pixels.at(-1));
        }
        strokes.sort((a,b) => a.depth - b.depth);
        for (const layer of strokes) {
          pen.setLineDash(layer.index ? [3,4] : []);
          const alpha = (.10 + .80 * layer.age ** .75) * layer.depthLight;
          const width = (layer.index ? 1.4 : .92) + layer.age*.7;
          line(pen,layer.points,'rgba(230,230,230,' + alpha + ')',width);
        }
        for (const [index,tip] of tips.entries()) dot(pen,...tip.slice(0,2),index ? 2.6 : 3.2,index ? '#b8b8b8' : '#fff');
        pen.setLineDash([]);
      }
    };
  }

  function waves() {
    let v, time = 0;
    const length = Math.hypot(-.48,.54,.69);
    const light = [-.48/length,.54/length,.69/length];
    const combined = [light[0],light[1]-.72,light[2]+.69];
    const half = combined.map(value => value / Math.hypot(...combined));
    return {
      update(params) { v = params; return ''; },
      reset() { time = 0; },
      advance(dt) { time += dt; },
      draw(pen,w,h) {
        const columns = w < 470 ? 52 : 82, rows = w < 470 ? 24 : 38;
        const phase = v.phase / 360, direction = radians(v.direction);
        const sky = pen.createLinearGradient(0,0,0,h);
        sky.addColorStop(0,'#080808'); sky.addColorStop(.34,'#181818'); sky.addColorStop(1,'#090909');
        pen.fillStyle = sky; pen.fillRect(0,0,w,h);
        const grid = Array.from({length:rows+1}, (_, row) => Array.from({length:columns+1}, (_, col) => {
          const z = row/rows, u = col/columns;
          const wave = oceanSample(u*4.2,z*4.2,time*.8,v.amplitude,0,v.crossing,direction,phase,v.frequency);
          const dx = wave.dx * .32, dy = wave.dy * .32;
          const normal = Math.hypot(dx,dy,1);
          const diffuse = Math.max(0, (-dx*light[0] - dy*light[1] + light[2])/normal);
          const highlight = Math.max(0, (-dx*half[0] - dy*half[1] + half[2])/normal) ** 20;
          const perspective = .32 + z*.97;
          return {point:[w*.5+(u-.5)*w*perspective, h*(.16+.69*z**1.45) - wave.height*h*(.011+z*.091)],
            light:diffuse, highlight};
        }));
        for (let row=0; row<rows; row++) {
          for (let col=0; col<columns; col++) {
            const a=grid[row][col], b=grid[row][col+1], c=grid[row+1][col+1], d=grid[row+1][col];
            const shine=(a.light+b.light+c.light+d.light)/4;
            const specular=(a.highlight+b.highlight+c.highlight+d.highlight)/4;
            const tone=Math.round(16 + (65*shine + 72*specular) * (.63+.37*row/rows));
            pen.fillStyle='rgb('+tone+' '+tone+' '+tone+')';
            pen.beginPath();
            pen.moveTo(...a.point); pen.lineTo(...b.point); pen.lineTo(...c.point); pen.lineTo(...d.point); pen.fill();
          }
        }
        for (const [index,row] of grid.entries()) {
          if (index%2) continue;
          line(pen,row.map(vertex=>vertex.point),index%6 ? '#c8c8c825' : '#c8c8c84e',.65);
        }
      }
    };
  }

  function circuit(host) {
    const mode = host.querySelector('#circuit-mode');
    let voltage, time, history, tau, target, charge = true, phase, nextReading, updateReadout;
    function reset() {
      voltage = 0; time = 0; phase = 0; history = [[0,0]]; nextReading = 0;
      charge = true; target = 5; mode.setAttribute('aria-pressed','true');
    }
    reset();
    mode.addEventListener('click', () => {
      charge = !charge;
      target = charge ? 5 : 0;
      mode.setAttribute('aria-pressed',String(charge));
      updateReadout();
    });
    const current = () => (target - voltage) / (tau * 10);
    const readout = () => voltage.toFixed(2) + ' V · ' + current().toFixed(2) + ' mA · τ ' + tau.toFixed(2) + ' s';
    return {reset,
      update({resistance}) { tau = resistance * .1; return readout(); },
      onMode(callback) { updateReadout = callback; },
      advance(dt) {
        voltage = rcVoltage(voltage,target,tau,dt);
        time += dt;
        phase -= (target - voltage) * dt / tau * .23;
        if (time >= nextReading) {
          history.push([time,voltage]);
          if (history.length > 250) history.shift();
          nextReading = time + .045;
        }
      },
      readout,
      draw(pen,w,h) {
        const left=w*.15, right=w*.85, upper=h*.15, lower=h*.40, mid=w*.5, wide=w*.17;
        line(pen,[[left,upper],[mid-wide,upper]],'#adadad');
        line(pen,[[mid+wide,upper],[right,upper],[right,(upper+lower)/2-7]],'#adadad');
        line(pen,[[right,(upper+lower)/2+7],[right, lower],[left,lower],[left,(upper+lower)/2+8]],'#adadad');
        line(pen,[[left,(upper+lower)/2-8],[left,upper]],'#adadad');
        const middle=(upper+lower)/2;
        if (charge) {
          line(pen,[[left-10,middle-7],[left+10,middle-7]],'#ddd',1.5);
          line(pen,[[left-6,middle+7],[left+6,middle+7]],'#ddd',1.5);
        } else {
          line(pen,[[left,middle-8],[left,middle+8]],'#ddd',1.5);
        }
        for (const y of [middle-7,middle+7]) line(pen,[[right-13,y],[right+13,y]],'#ddd',1.65);
        const resistor=Array.from({length:15},(_,i)=>[mid-wide + i*2*wide/14, upper+(i===0||i===14 ? 0 : (i%2 ? -6 : 6))]);
        line(pen,resistor,'#eee',1.45);
        pen.font = '13px monospace'; pen.textAlign='center'; pen.textBaseline='middle'; pen.fillStyle='#cecece';
        pen.fillText(charge ? '5 V supply' : 'Discharge loop',left,lower+20);
        pen.fillText(voltage.toFixed(2)+' V',right,lower+20);
        pen.fillText(current().toFixed(2)+' mA',mid,lower+20);
        if (Math.abs(target-voltage)>.015) {
          for (let i=0;i<7;i++) {
            const fraction=((phase+i/7)%1+1)%1;
            dot(pen,left+(right-left)*fraction,lower,1.65,'#eee');
          }
        }
        const bottom=h*.88, top=h*.57, start=Math.max(0,time-8);
        for (let i=0;i<=5;i++) {
          const y=bottom-(bottom-top)*i/5;
          line(pen,[[left,y],[right,y]],i ? '#353535' : '#969696');
        }
        pen.fillText('5 V',left-19,top);
        pen.fillText('0 V',left-19,bottom);
        pen.fillText(time.toFixed(1)+' s',right,bottom+21);
        const points=history.filter(([t])=>t>=start).map(([t,v])=>[left+(right-left)*(t-start)/8,bottom-(bottom-top)*v/5]);
        line(pen,points,'#f1f1f1',1.7);
        if (points.length) dot(pen,...points.at(-1),2.7,'#f1f1f1');
      }
    };
  }

  const factories = {flow,wing,dipole:electric,lorenz,ocean:waves,rc:circuit};
  const motion = document.getElementById('study-motion');
  const reset = document.getElementById('study-reset');
  const visuals = document.getElementById('study-visuals');
  const scenes = new Map();
  let active, inView = false, localPaused = false, globalPaused = false;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.target === active?.canvas) inView = entry.isIntersecting;
    sync();
  });

  const frame = portfolioMotion.register('Playground scene', portfolioMotion.quality().compact ? 24 : 30, elapsed => {
    active.study.advance(elapsed);
    active.draw();
    active.report();
  });

  function sync() {
    const running = portfolioMotion.enabled && !localPaused;
    motion.textContent = running ? 'Pause motion' : 'Resume motion';
    visuals.textContent = portfolioMotion.enabled ? 'Pause visuals' : 'Resume visuals';
    motion.disabled = globalPaused;
    frame.set(Boolean(active && running && inView));
  }

  for (const host of document.querySelectorAll('[data-experiment]')) {
    const id = host.dataset.experiment;
    const canvas = host.querySelector('canvas');
    const pen = canvas.getContext('2d');
    if (!pen) continue;
    const controls = host.querySelector('.experiment-controls');
    const readout = host.querySelector('.scene-readout');
    const inputs = [...controls.querySelectorAll('[data-param]')];
    const values = Object.fromEntries([...controls.querySelectorAll('[data-value]')].map(span => [span.dataset.value,span]));
    let width = 0, height = 0, dragged;
    let study;
    function draw() {
      if (!width || !height || host.hidden || !study) return;
      pen.clearRect(0,0,width,height);
      study.draw(pen,width,height);
    }
    function update() {
      const params = {};
      for (const input of inputs) {
        const name = input.dataset.param;
        params[name] = Number(input.value);
        values[name].textContent = String(params[name]) + input.dataset.unit;
      }
      readout.textContent = study.update(params) || '';
      draw();
    }
    const report = () => {
      if (!study?.readout) return;
      const next = study.readout();
      if (readout.textContent !== next) readout.textContent = next;
    };
    const scene = {host, canvas, draw, report, update,
      get study() { return study; },
      start() {
        if (study) { draw(); return; }
        study = factories[id](host);
        controls.hidden = false;
        study.onMode?.(update);
        update();
        new ResizeObserver(([{contentRect}]) => {
          width = contentRect.width; height = contentRect.height;
          if (!width || !height) return;
          const density = portfolioMotion.quality().density;
          canvas.width = Math.round(width*density);
          canvas.height = Math.round(height*density);
          pen.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
          draw();
        }).observe(canvas);
      },
      reset() {
        for (const input of inputs) input.value = input.defaultValue;
        // Apply the defaults before resetting models that value the previous input.
        update();
        study.reset?.();
        draw();
        report();
      }
    };
    for (const input of inputs) input.addEventListener('input', update);
    function coords(event) {
      const rect = canvas.getBoundingClientRect();
      return [event.clientX - rect.left,event.clientY - rect.top,width,height];
    }
    if (id === 'dipole') {
      canvas.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0 || !study.hit(...coords(event))) return;
        dragged = event.pointerId;
        canvas.setPointerCapture(dragged);
      });
      canvas.addEventListener('pointermove', event => {
        if (event.pointerId !== dragged) return;
        study.drag(...coords(event), params => {
          for (const input of inputs) {
            const value = params[input.dataset.param];
            if (value === undefined) continue;
            input.value = Math.round(value / Number(input.step)) * Number(input.step);
          }
          update();
        });
      });
      canvas.addEventListener('lostpointercapture', () => { dragged = undefined; });
    }
    scenes.set(id,scene);
  }

  if (!scenes.size) return;
  const nav = [...document.querySelectorAll('.experiment-nav a')];
  function select() {
    const id = location.hash.slice(1);
    const target = document.getElementById(id)?.closest('[data-experiment]');
    const next = scenes.get(target?.id || id) ?? scenes.values().next().value;
    if (active === next) return;
    if (active) observer.unobserve(active.canvas);
    for (const scene of scenes.values()) scene.host.hidden = scene !== next;
    for (const link of nav) {
      if (link.hash === '#' + next.host.id) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
    active = next;
    inView = false;
    active.start();
    observer.observe(active.canvas);
    sync();
  }
  for (const link of nav) link.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null,'',link.hash);
    select();
  });
  addEventListener('hashchange',select);
  motion.parentElement.hidden = false;
  motion.addEventListener('click', () => {
    if (!portfolioMotion.enabled) {
      localPaused = false;
      portfolioMotion.setVisuals(true);
    } else localPaused = !localPaused;
    sync();
  });
  visuals.addEventListener('click', () => {
    globalPaused = portfolioMotion.enabled;
    portfolioMotion.setVisuals(!globalPaused);
    sync();
  });
  reset.addEventListener('click', () => active.reset());
  document.addEventListener('portfolio:motion', () => {
    if (portfolioMotion.enabled) globalPaused = false;
    sync();
  });
  select();
  delete document.documentElement.dataset.openingScene;
})();
