
const orbitMath = (() => {
  const turn = Math.PI * 2;
  const {goldenAngle} = typeof module === 'object' ? require('./visual-math.js') : visualMath;

  function eccentricAnomaly(mean, eccentricity) {
    const angle = mean % turn;
    let eccentric = angle;
    for (let i = 0; i < 6; i++) {
      const error = eccentric - eccentricity * Math.sin(eccentric) - angle;
      if (Math.abs(error) < 1e-12) return eccentric;
      eccentric -= error / (1 - eccentricity * Math.cos(eccentric));
    }
    if (Math.abs(eccentric - eccentricity * Math.sin(eccentric) - angle) < 1e-12) return eccentric;
    let low = angle - eccentricity, high = angle + eccentricity;
    for (let i = 0; i < 48; i++) {
      eccentric = (low + high) / 2;
      if (eccentric - eccentricity * Math.sin(eccentric) < angle) low = eccentric;
      else high = eccentric;
    }
    return eccentric;
  }

  function orbitalPosition(distance, eccentricity, mean) {
    const eccentric = eccentricAnomaly(mean, eccentricity);
    return [
      distance * (Math.cos(eccentric) - eccentricity),
      distance * Math.sqrt(1 - eccentricity ** 2) * Math.sin(eccentric),
    ];
  }

  function seededRandom(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  return {turn, goldenAngle, eccentricAnomaly, orbitalPosition, seededRandom};
})();

if (typeof module === 'object') module.exports = orbitMath;
