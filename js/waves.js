const waveMath = (() => {
  const turn = Math.PI * 2;
  const primary = [1, .27], secondary = [.41, -.92];
  function oceanSample(x, y, time, steepness = .58, depth = 0, crossing = .58, direction = undefined, phase = .17, frequency = 1) {
    const a = turn * (.71 * (primary[0] * x + primary[1] * y) - .29 * time);
    const [bx, by] = direction === undefined ? secondary : [Math.cos(direction), Math.sin(direction)];
    const b = turn * (1.23 * (bx * x + by * y) - .42 * frequency * time + phase);
    const first = Math.exp(-turn * .71 * depth);
    const second = crossing * Math.exp(-turn * 1.23 * depth);
    return {
      height: steepness * (first * Math.cos(a) + second * Math.cos(b)),
      dx: steepness * (-.71 * primary[0] * first * Math.sin(a) - 1.23 * bx * second * Math.sin(b)) * turn,
      dy: steepness * (-.71 * primary[1] * first * Math.sin(a) - 1.23 * by * second * Math.sin(b)) * turn,
      ux: steepness * (primary[0] * first * Math.cos(a) + bx * second * Math.cos(b)),
      uy: steepness * (primary[1] * first * Math.cos(a) + by * second * Math.cos(b)),
    };
  }
  return {oceanSample};
})();

if (typeof module === 'object') module.exports = waveMath;
