const wingFlow = (() => {
  // Joukowski map z = ζ + 1/ζ. The shifted circle passes through ζ = 1,
  // forming a sharp trailing edge, and encloses the second critical point ζ = −1.
  const offset = .11;
  const radius = 1 + offset;
  const left = -1 - 2 * offset;
  const mappedLeft = left + 1 / left;
  const chord = 2 - mappedLeft;
  const center = (2 + mappedLeft) / 2;
  const multiply = ([a,b],[c,d]) => [a*c - b*d, a*d + b*c];
  function divide([a,b],[c,d]) {
    const denominator = c*c + d*d;
    return [(a*c + b*d) / denominator, (b*c - a*d) / denominator];
  }
  function squareRoot([x,y]) {
    const r = Math.hypot(x,y);
    return x >= 0
      ? [Math.sqrt((r+x)/2), y === 0 ? 0 : y / Math.sqrt(2*(r+x))]
      : [Math.abs(y) / Math.sqrt(2*(r-x)), (y < 0 ? -1 : 1) * Math.sqrt((r-x)/2)];
  }

  function create(angle, speed) {
    const a = angle * Math.PI / 180;
    const toBody = [Math.cos(a), Math.sin(a)];
    const toWorld = [toBody[0], -toBody[1]];
    const base = [speed * toWorld[0], speed * toWorld[1]];
    const kutta = [radius * Math.cos(2*a), radius * Math.sin(2*a)];
    const map = ([x,y]) => {
      const [rx,ry] = divide([1,0],[x,y]);
      return multiply([(x+rx-center)/chord,(y+ry)/chord],toWorld);
    };
    function surface(theta) {
      return map([radius * Math.cos(theta) - offset, radius * Math.sin(theta)]);
    }
    function inverse(x,y) {
      const [bx,by] = multiply([x,y],toBody);
      const z = [bx * chord + center, by * chord];
      const discriminant = multiply(z,z);
      discriminant[0] -= 4;
      const [u,v] = squareRoot(discriminant);
      const plus = [(z[0]+u)/2,(z[1]+v)/2], minus = [(z[0]-u)/2,(z[1]-v)/2];
      return distance(plus) >= distance(minus) ? plus : minus;
    }
    const distance = ([x,y]) => Math.hypot(x+offset,y);
    const outside = (x,y,clearance = 0) => distance(inverse(x,y)) >= radius + clearance - 1e-10;

    function velocity(x,y) {
      const point = inverse(x,y);
      if (distance(point) < radius - 1e-9 || speed === 0) return [0,0];
      const [px,py] = point;
      const shifted = [px+offset,py];
      // Kutta circulation Γ = −4πRU sin(α). The numerator and map
      // derivative share (ζ−1), so the trailing-edge velocity stays finite.
      const numerator = multiply(multiply(base,[shifted[0]+kutta[0],shifted[1]+kutta[1]]), multiply(point,point));
      const denominator = multiply(multiply(shifted,shifted), [px+1,py]);
      const [u,negativeV] = divide(numerator,denominator);
      return multiply([u,-negativeV],toWorld);
    }

    function clearSegment(from,to,clearance) {
      for (const fraction of [.25,.5,.75,1]) {
        const x = from[0] + (to[0]-from[0])*fraction;
        const y = from[1] + (to[1]-from[1])*fraction;
        if (!outside(x,y,clearance)) return false;
      }
      return true;
    }
    function trace(start,dt) {
      const [u,v] = velocity(...start);
      const midpoint = [start[0] + .5*dt*u,start[1] + .5*dt*v];
      if (!outside(...midpoint,.017)) return null;
      const [um,vm] = velocity(...midpoint);
      const next = [start[0]+dt*um,start[1]+dt*vm];
      return clearSegment(start,next,.017) ? next : null;
    }

    return {surface, velocity, outside, clearSegment, trace, circulation: -4*Math.PI*radius*speed*Math.sin(a)};
  }

  return {create};
})();
if (typeof module === 'object') module.exports = wingFlow;
