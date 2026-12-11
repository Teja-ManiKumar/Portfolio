
const labModels = (() => {
  function thinWingLift(angleInDegrees) {
    return 2 * Math.PI * angleInDegrees * Math.PI / 180;
  }

  function thinWingForce(angleInDegrees, airspeed, density = 1.225, chord = 1) {
    return airspeed === 0 ? 0 : .5 * density * airspeed ** 2 * chord * thinWingLift(angleInDegrees);
  }

  function capacitorVoltage(seconds, ohms, farads, supply) {
    return -supply * Math.expm1(-seconds / (ohms * farads));
  }

  return {thinWingLift, thinWingForce, capacitorVoltage};
})();

if (typeof module === 'object') module.exports = labModels;
