const experimentMath = (() => {
  const {sin, cos, atan2, hypot} = Math;
  function cylinderFlow(x, y, incidence = 0, speed = 1, circulation = 0) {
    const r = hypot(x, y);
    if (r < 1 - 1e-12) return [0, 0];
    const theta = atan2(y, x);
    const radial = speed * (1 - 1 / (r * r)) * cos(theta - incidence);
    const tangent = -speed * (1 + 1 / (r * r)) * sin(theta - incidence) + circulation / (2 * Math.PI * r);
    return [radial * cos(theta) - tangent * sin(theta), radial * sin(theta) + tangent * cos(theta)];
  }

  function chargeField(x, y, charges, softening = .055) {
    let ux = 0, uy = 0;
    for (const [cx, cy, strength] of charges) {
      const dx = x - cx, dy = y - cy;
      const denominator = (dx * dx + dy * dy + softening * softening) ** 1.5;
      ux += strength * dx / denominator;
      uy += strength * dy / denominator;
    }
    return [ux, uy];
  }

  function dipoleField(x, y, separation, softening = .055) {
    return chargeField(x, y, [[-separation / 2, 0, 1], [separation / 2, 0, -1]], softening);
  }

  function tracerStep([x, y], dt, field, radius = 1.018) {
    const [u, v] = field(x, y);
    const half = [x + u * dt / 2, y + v * dt / 2];
    if (hypot(...half) < radius) return null;
    const [um, vm] = field(...half);
    const dx = um * dt, dy = vm * dt;
    const length = dx * dx + dy * dy;
    const fraction = length ? Math.max(0, Math.min(1, -(x * dx + y * dy) / length)) : 0;
    if (hypot(x + dx * fraction, y + dy * fraction) < radius) return null;
    return [x + dx, y + dy];
  }

  function fixedStepper(step, advance) {
    let remainder = 0;
    return elapsed => {
      remainder += elapsed;
      while (remainder >= step - 1e-10) {
        advance(step);
        remainder -= step;
      }
    };
  }

  function rcVoltage(start, target, tau, elapsed) {
    return target + (start - target) * Math.exp(-elapsed / tau);
  }

  function streamline(field, seed, step, limit, outside) {
    let [x, y] = seed;
    const points = [[x, y]];
    for (let index = 0; index < limit; index++) {
      const [a, b] = field(x, y);
      const speed = hypot(a, b);
      if (speed < 1e-10 || !Number.isFinite(speed)) break;
      const [c, d] = field(x + .5 * step * a / speed, y + .5 * step * b / speed);
      const midSpeed = hypot(c, d);
      if (midSpeed < 1e-10 || !Number.isFinite(midSpeed)) break;
      x += step * c / midSpeed; y += step * d / midSpeed;
      if (outside(x, y)) break;
      points.push([x, y]);
    }
    return points;
  }

  function lorenzDerivative([x, y, z], rho) {
    return [10 * (y - x), x * (rho - z) - y, x * y - 8 / 3 * z];
  }

  function lorenzStep(state, dt, rho = 28) {
    const add = (point, slope, step) => point.map((value, index) => value + slope[index] * step);
    const first = lorenzDerivative(state, rho);
    const second = lorenzDerivative(add(state, first, dt / 2), rho);
    const third = lorenzDerivative(add(state, second, dt / 2), rho);
    const fourth = lorenzDerivative(add(state, third, dt), rho);
    return state.map((value, index) => value + dt * (first[index] + 2 * second[index] + 2 * third[index] + fourth[index]) / 6);
  }
  return {cylinderFlow, dipoleField, chargeField, tracerStep, fixedStepper, rcVoltage, streamline, lorenzStep};
})();
if (typeof module === 'object') module.exports = experimentMath;
