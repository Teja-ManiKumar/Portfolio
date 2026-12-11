
(() => {
  const {golden, horizonOffset, atmosphere, perceptualGray} = visualMath;

  function surface(canvas, paint) {
    const pen = canvas.getContext('2d');
    if (!pen) return null;
    let width = 0, height = 0;
    function draw() {
      if (!width || !height) return;
      pen.clearRect(0, 0, width, height);
      paint(pen, width, height);
    }
    function resize([{contentRect}]) {
      if (width === contentRect.width && height === contentRect.height) return;
      width = contentRect.width;
      height = contentRect.height;
      if (!width || !height) return;
      const density = portfolioMotion.quality().density;
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      pen.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
      draw();
      canvas.parentElement.classList.add('is-rendering');
    }
    new ResizeObserver(resize).observe(canvas);
    return draw;
  }

  const horizon = document.querySelector('.planet-horizon canvas');
  if (horizon) surface(horizon, (pen, width, height) => {
    const mobile = width < 671;
    const apex = height * (mobile ? .64 : .54);
    const center = width * .51;
    horizon.dataset.apexX = center / width;
    horizon.dataset.apexY = apex / height;
    const radius = width * (mobile ? .92 : .72);
    const curve = x => apex + horizonOffset((x - center) / radius, height * (mobile ? .69 : .84));
    const points = Array.from({length: 100}, (_, index) => {
      const x = width * index / 99;
      return [x, curve(x)];
    });

    function trace(offset) {
      pen.beginPath();
      for (const [index, [x, y]] of points.entries()) {
        if (index === 0) pen.moveTo(x, y + offset);
        else pen.lineTo(x, y + offset);
      }
    }

    trace(0);
    pen.lineTo(width, height);
    pen.lineTo(0, height);
    pen.closePath();
    const body = pen.createLinearGradient(0, apex, 0, height);
    body.addColorStop(0, '#151515');
    body.addColorStop(.24, '#0b0b0bf4');
    body.addColorStop(1, '#05050512');
    pen.fillStyle = body;
    pen.fill();

    // Density falls exponentially away from the limb. The highlight is displaced toward the Sun.
    const heightScale = mobile ? 3.15 : 4.6;
    for (let altitude = -18; altitude <= 7; altitude++) {
      const strength = atmosphere(Math.abs(altitude), altitude <= 0 ? heightScale : heightScale * .68);
      const tone = perceptualGray(104, 235, strength);
      const light = pen.createLinearGradient(0, 0, width, 0);
      const alpha = (mobile ? .43 : .66) * strength;
      light.addColorStop(0, 'rgba(' + tone + ',' + tone + ',' + tone + ',' + alpha * .11 + ')');
      light.addColorStop(.28, 'rgba(' + tone + ',' + tone + ',' + tone + ',' + alpha * .48 + ')');
      light.addColorStop(golden, 'rgba(' + tone + ',' + tone + ',' + tone + ',' + alpha + ')');
      light.addColorStop(1, 'rgba(' + tone + ',' + tone + ',' + tone + ',' + alpha * .17 + ')');
      pen.strokeStyle = light;
      pen.lineWidth = altitude === 0 ? 1.35 : 1.45;
      trace(altitude);
      pen.stroke();
    }
  });

})();
