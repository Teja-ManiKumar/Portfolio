const identityMath = (() => {
  const numericalIdentity = [[20,12,20,3],[4,19,9,23],[10,22,5,18],[21,2,21,11]];
  const cell = (row,col) => row * 4 + col;
  const indices = [0,1,2,3];
  const groups = [
    ...indices.map(row => ['Row ' + (row+1),indices.map(col => cell(row,col))]),
    ...indices.map(col => ['Column ' + (col+1),indices.map(row => cell(row,col))]),
    ['Main diagonal', [0,5,10,15]], ['Opposite diagonal', [3,6,9,12]],
    ['Four corners', [0,3,12,15]], ['Central square', [5,6,9,10]],
    ['Top-left quadrant',[0,1,4,5]], ['Top-right quadrant',[2,3,6,7]],
    ['Bottom-left quadrant',[8,9,12,13]], ['Bottom-right quadrant',[10,11,14,15]],
    ['Outer horizontal pairs',[1,2,13,14]], ['Outer vertical pairs',[4,7,8,11]]
  ];
  const format = value => String(value).padStart(2,'0');
  function evaluate(index) {
    const cells = groups[index][1].map(i => numericalIdentity[i >> 2][i % 4]);
    return {cells, sum:cells.reduce((a,b) => a+b,0)};
  }
  function duals(phi) {
    const vertices = [];
    for (let zero=0;zero<3;zero++) for (const a of [-1,1]) for (const b of [-phi,phi]) {
      const vector = [0,0,0];
      vector[(zero+1)%3] = a; vector[(zero+2)%3] = b;
      vertices.push(vector);
    }
    const edges = [], faces = [];
    const adjacent = (a,b) => Math.abs(vertices[a].reduce((d,v,i)=>d+(v-vertices[b][i])**2,0) - 4) < 1e-8;
    for (let a=0;a<12;a++) for (let b=a+1;b<12;b++) {
      if (!adjacent(a,b)) continue;
      edges.push([a,b]);
      for (let c=b+1;c<12;c++) if (adjacent(a,c) && adjacent(b,c)) faces.push([a,b,c]);
    }
    const centers=faces.map(face=>[0,1,2].map(axis=>face.reduce((total,i)=>total+vertices[i][axis],0)/3));
    const dualEdges=edges.map(edge=>faces.flatMap((face,i)=>edge.every(v=>face.includes(v))?[i]:[]));
    const dualFaces=vertices.map((_,i)=>faces.flatMap((face,f)=>face.includes(i)?[f]:[]));
    return [{vertices,edges,faces},{vertices:centers,edges:dualEdges,faces:dualFaces}];
  }
  return {numericalIdentity,groups,format,evaluate,duals};
})();
if (typeof module === 'object') module.exports = identityMath;
else (() => {
  const area=document.getElementById('numerical-identity');
  if (!area) return;
  const controls = area.querySelector('.identity-controls');
  const pattern = controls.querySelector('.identity-pattern');
  const equation = controls.querySelector('.identity-equation');
  const cells = [...area.querySelectorAll('td')];
  const count = identityMath.groups.length;
  let selected = -1;
  function move(step) {
    selected = selected < 0 ? (step > 0 ? 0 : count - 1) : (selected + step + count) % count;
    const [label, indices] = identityMath.groups[selected];
    for (const [index,cell] of cells.entries()) cell.classList.toggle('active-cell', indices.includes(index));
    const {cells:values, sum} = identityMath.evaluate(selected);
    pattern.textContent = label;
    equation.textContent = values.map(identityMath.format).join(' + ') + ' = ' + sum;
  }
  controls.querySelector('#identity-prev').addEventListener('click', () => move(-1));
  controls.querySelector('#identity-next').addEventListener('click', () => move(1));
  controls.hidden=false;
  const canvas=area.querySelector('canvas');
  const pen=canvas.getContext('2d');
  if (!pen) return;
  const solids=identityMath.duals(visualMath.phi);
  area.dataset.duals=solids.map(shape=>[shape.vertices.length,shape.edges.length,shape.faces.length].join('/')).join(' · ');
  for (const [index,shape] of solids.entries()) {
    const radius=Math.max(...shape.vertices.map(v=>Math.hypot(...v)));
    const points=shape.vertices.map(([x,y,z])=>[(x*.88-z*.475)/radius,(y*.91+x*.198+z*.365)/radius]);
    pen.strokeStyle='#aaa';
    pen.beginPath();
    for (const [a,b] of shape.edges) {
      pen.moveTo(29+index*57+points[a][0]*21,25+points[a][1]*21);
      pen.lineTo(29+index*57+points[b][0]*21,25+points[b][1]*21);
    }
    pen.stroke();
  }
})();
