
const visualMath = (() => {
  const phi = (1 + Math.sqrt(5)) / 2;
  const golden = 1 / phi;
  const inverseSquare = golden * golden;
  const goldenAngle = 2 * Math.PI * inverseSquare;
  const fibonacci = [5, 8, 13, 21, 34, 55, 89, 144, 233];
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function spring(position, velocity, target, frequency, seconds) {
    const offset = position - target;
    const impulse = velocity + frequency * offset;
    const decay = Math.exp(-frequency * seconds);
    return {
      position: target + (offset + impulse * seconds) * decay,
      velocity: (velocity - frequency * impulse * seconds) * decay,
    };
  }

  function perceptualGray(from, to, fraction) {
    function lightness(byte) {
      const value = byte / 255;
      const luminance = value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
      return Math.cbrt(luminance);
    }
    const start = lightness(from);
    const luminance = (start + (lightness(to) - start) * fraction) ** 3;
    const gamma = luminance <= .0031308 ? 12.92 * luminance : 1.055 * luminance ** (1 / 2.4) - .055;
    return Math.round(gamma * 255);
  }

  function horizonOffset(fraction, radius) {
    return radius * (1 - Math.sqrt(Math.max(0, 1 - fraction ** 2)));
  }

  function atmosphere(height, scaleHeight) {
    return Math.exp(-height / scaleHeight);
  }

  function galleryShare(leftAspect, rightAspect, leftLeads) {
    const preferred = leftLeads ? golden : 1 - golden;
    const balanced = leftAspect / (leftAspect + rightAspect);
    return clamp(preferred * .56 + balanced * .44, .32, .72);
  }

  return {phi, golden, inverseSquare, goldenAngle, fibonacci, clamp, spring, perceptualGray, horizonOffset, atmosphere, galleryShare};
})();

if (typeof module === 'object') module.exports = visualMath;
