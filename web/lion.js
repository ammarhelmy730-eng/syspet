// Simba the lion — 2D SVG avatar. Sharp vector face.
// Mood changes swap the mouth, scale the eyes, tilt the brows and
// ears, tint the face, and drive an idle transform animation.
(function () {
  const container = document.getElementById('lion-canvas');
  if (!container) return;
  container.innerHTML = '';

  const NS = 'http://www.w3.org/2000/svg';
  const el = (n, a = {}) => {
    const e = document.createElementNS(NS, n);
    for (const k in a) e.setAttribute(k, a[k]);
    return e;
  };
  const wavy = (R, amp, freq, phase = 0, N = 240) => {
    let d = '';
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * Math.PI * 2;
      const r = R + amp * Math.sin(freq * t + phase);
      const x = (Math.cos(t) * r).toFixed(1);
      const y = (Math.sin(t) * r).toFixed(1);
      d += (i === 0 ? 'M' : ' L') + x + ',' + y;
    }
    return d + ' Z';
  };

  const svg = el('svg', {
    viewBox: '-120 -120 240 240',
    width: '320', height: '320',
    style: 'display:block;margin:0 auto;max-width:100%;height:auto'
  });
  container.appendChild(svg);

  const defs = el('defs');
  defs.innerHTML = `
    <radialGradient id="maneGrad" cx="50%" cy="45%" r="55%">
      <stop offset="40%" stop-color="#8a4518"/>
      <stop offset="100%" stop-color="#4a2208"/>
    </radialGradient>
    <radialGradient id="faceGrad" cx="50%" cy="35%" r="60%">
      <stop offset="0%" stop-color="#fbd38a"/>
      <stop offset="100%" stop-color="#d89040"/>
    </radialGradient>
    <radialGradient id="snoutGrad" cx="50%" cy="30%" r="65%">
      <stop offset="0%" stop-color="#fef3d4"/>
      <stop offset="100%" stop-color="#f3dcae"/>
    </radialGradient>
    <radialGradient id="irisGrad" cx="50%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#e09028"/>
      <stop offset="100%" stop-color="#5a2a08"/>
    </radialGradient>
  `;
  svg.appendChild(defs);

  const root = el('g', { id: 'lion-root' });
  svg.appendChild(root);

  // Mane — two wavy layers
  root.appendChild(el('path', { d: wavy(100, 12, 14),        fill: 'url(#maneGrad)' }));
  root.appendChild(el('path', { d: wavy(82,  7, 16, 0.4),    fill: '#9a5520' }));

  // Ears (behind face)
  function addEar(sign) {
    const g = el('g');
    g.appendChild(el('path', {
      d: 'M -15,10 L 15,10 L 0,-26 Z',
      fill: '#c88040',
      stroke: '#6a3a0c', 'stroke-width': 2, 'stroke-linejoin': 'round'
    }));
    g.appendChild(el('path', {
      d: 'M -9,6 L 9,6 L 0,-18 Z',
      fill: '#ff8ab0'
    }));
    return g;
  }
  const leftEar = addEar(-1), rightEar = addEar(1);
  root.appendChild(leftEar); root.appendChild(rightEar);

  // Face
  root.appendChild(el('circle', {
    cx: 0, cy: 0, r: 60, fill: 'url(#faceGrad)',
    stroke: '#6a3a08', 'stroke-width': 1.5, 'stroke-opacity': 0.25
  }));

  // Fever tint overlay (hidden except when feverish)
  const tint = el('circle', { cx: 0, cy: 0, r: 60, fill: '#ff5020', opacity: 0 });
  root.appendChild(tint);

  // Forehead marking
  root.appendChild(el('ellipse', {
    cx: 0, cy: -34, rx: 26, ry: 9, fill: '#b06028', opacity: 0.35
  }));
  // Cheek spots for warmth
  root.appendChild(el('circle', { cx: -34, cy: 12, r: 10, fill: '#e58a30', opacity: 0.25 }));
  root.appendChild(el('circle', { cx:  34, cy: 12, r: 10, fill: '#e58a30', opacity: 0.25 }));

  // Snout cream patch — rounded shape
  root.appendChild(el('path', {
    d: 'M -32,10 Q -36,36 0,36 Q 36,36 32,10 Q 20,-4 0,-4 Q -20,-4 -32,10 Z',
    fill: 'url(#snoutGrad)',
    stroke: '#8a4a00', 'stroke-width': 1, 'stroke-opacity': 0.2
  }));

  // Whiskers
  const wStyle = { stroke: '#3a1a0a', 'stroke-width': 1.2, 'stroke-linecap': 'round' };
  [[-22,14,-52,8], [-22,18,-55,20], [-22,22,-52,32],
   [ 22,14, 52,8], [ 22,18, 55,20], [ 22,22, 52,32]].forEach(([x1,y1,x2,y2]) =>
    root.appendChild(el('line', { x1, y1, x2, y2, ...wStyle })));

  // Whisker dots
  [[-14,10],[-20,14],[-16,19],[ 14,10],[ 20,14],[ 16,19]].forEach(([x,y]) =>
    root.appendChild(el('circle', { cx: x, cy: y, r: 1.4, fill: '#3a1a0a' })));

  // Nose — rounded triangle
  root.appendChild(el('path', {
    d: 'M -10,-2 Q 0,-5 10,-2 Q 9,9 0,13 Q -9,9 -10,-2 Z',
    fill: '#1a0808',
    stroke: '#0a0404', 'stroke-width': 0.8
  }));
  // Nose highlight
  root.appendChild(el('ellipse', { cx: -3, cy: 1, rx: 2.5, ry: 1.5, fill: '#4a2820' }));

  // Philtrum
  root.appendChild(el('line', {
    x1: 0, y1: 13, x2: 0, y2: 24,
    stroke: '#1a0808', 'stroke-width': 2, 'stroke-linecap': 'round'
  }));

  // Mouth (swapped per mood) + a decoration layer (tongue / drool)
  const mouth = el('path', {
    id: 'mouth', d: 'M -18,24 Q 0,38 18,24',
    stroke: '#1a0808', 'stroke-width': 3.2,
    fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
  });
  root.appendChild(mouth);
  const mouthFx = el('g');            // tongue / drool, cleared each mood
  root.appendChild(mouthFx);

  // Eyes
  function makeEye(sign) {
    const outer = el('g');
    const inner = el('g');
    inner.appendChild(el('ellipse', { cx: 0, cy: 0, rx: 13, ry: 11, fill: '#b06028', opacity: 0.25 }));
    inner.appendChild(el('circle',  { cx: 0, cy: 0, r: 10, fill: '#ffffff', stroke: '#1a0808', 'stroke-width': 1 }));
    inner.appendChild(el('circle',  { cx: 0, cy: 0, r: 6.5, fill: 'url(#irisGrad)' }));
    inner.appendChild(el('circle',  { cx: 0, cy: 0, r: 3.3, fill: '#000' }));
    inner.appendChild(el('circle',  { cx: -1.8, cy: -2, r: 1.5, fill: '#fff' }));
    outer.appendChild(inner);
    return { outer, inner };
  }
  const L = makeEye(-1), R = makeEye(1);
  root.appendChild(L.outer); root.appendChild(R.outer);

  // Brows
  function makeBrow(sign) {
    const g = el('g');
    g.appendChild(el('rect', {
      x: -14, y: -3, width: 28, height: 6, rx: 3, ry: 3, fill: '#4a2208'
    }));
    return g;
  }
  const lbrow = makeBrow(-1), rbrow = makeBrow(1);
  root.appendChild(lbrow); root.appendChild(rbrow);

  // Mood → shape definitions
  const MOUTHS = {
    smile:     'M -20,22 Q 0,40 20,22',
    line:      'M -16,26 L 16,26',
    frown:     'M -16,34 Q 0,22 16,34',
    zigzag:    'M -18,24 L -12,20 L -6,26 L 0,20 L 6,26 L 12,20 L 18,24',
    open:      'M -17,22 Q 0,44 17,22 Q 0,34 -17,22 Z',
    smallOpen: 'M -6,24 Q 0,32 6,24 Q 0,28 -6,24 Z'
  };

  function setMouth(shape) {
    while (mouthFx.firstChild) mouthFx.removeChild(mouthFx.firstChild);
    const key = (shape === 'lick' || shape === 'scream') ? 'open' : shape;
    mouth.setAttribute('d', MOUTHS[key]);
    mouth.setAttribute('fill', (key === 'open' || key === 'smallOpen') ? '#c01030' : 'none');
    if (shape === 'lick') {
      // hungry: a big open mouth with a tongue licking out, and a drool drop
      mouth.setAttribute('d', 'M -18,20 Q 0,48 18,20 Q 0,33 -18,20 Z');
      mouth.setAttribute('fill', '#b01028');
      mouthFx.appendChild(el('path', {            // tongue
        d: 'M -9,33 Q 0,50 9,33 Q 0,40 -9,33 Z', fill: '#ff6a82'
      }));
      mouthFx.appendChild(el('ellipse', {         // drool drop
        cx: 15, cy: 30, rx: 2.4, ry: 4, fill: '#7fd4ff', opacity: 0.85
      }));
    } else if (shape === 'scream') {
      // scared: a tall gaping mouth + a sweat bead by the temple
      mouth.setAttribute('d', 'M 0,15 Q 13,19 13,29 Q 13,43 0,47 Q -13,43 -13,29 Q -13,19 0,15 Z');
      mouth.setAttribute('fill', '#8a0820');
      mouth.setAttribute('stroke', '#1a0808');
      mouthFx.appendChild(el('ellipse', {         // lower-lip / chin shadow
        cx: 0, cy: 40, rx: 7, ry: 3, fill: '#c01030'
      }));
      mouthFx.appendChild(el('path', {            // sweat bead near right brow
        d: 'M 44,-30 Q 49,-20 44,-14 Q 39,-20 44,-30 Z',
        fill: '#7fb0ff', stroke: '#4a90d0', 'stroke-width': 0.6
      }));
    }
  }

  const MOODS = {
    happy:    { mouth:'smile',     eyeY:1,    browY:-30, browRot:  0,  earRot:  0, tilt: 0, tint:0,    anim:'bob'    },
    tired:    { mouth:'line',      eyeY:0.2,  browY:-26, browRot:  0,  earRot: 30, tilt: 4, tint:0,    anim:'droop'  },
    hungry:   { mouth:'lick',      eyeY:1.1,  browY:-33, browRot:  8,  earRot:  0, tilt: 0, tint:0,    anim:'look'   },
    feverish: { mouth:'zigzag',    eyeY:0.8,  browY:-26, browRot: 25,  earRot: 10, tilt: 0, tint:0.3,  anim:'wobble' },
    scared:   { mouth:'scream',    eyeY:1.5,  browY:-42, browRot:  6,  earRot:-22, tilt:-2, tint:0.2, tintColor:'#8fb8ff', anim:'shake'  },
    worried:  { mouth:'frown',     eyeY:0.9,  browY:-28, browRot:-30,  earRot: 15, tilt: 2, tint:0,    anim:'bob'    },
    sleeping: { mouth:'smallOpen', eyeY:0.05, browY:-24, browRot:  0,  earRot: 25, tilt: 6, tint:0,    anim:'sleep'  }
  };

  function placeBrow(g, sign, d) {
    g.setAttribute('transform',
      `translate(${sign * 24} ${d.browY}) rotate(${sign * d.browRot})`);
  }
  function placeEye(pair, sign, d) {
    pair.outer.setAttribute('transform', `translate(${sign * 24} -10)`);
    pair.inner.setAttribute('transform', `scale(1, ${d.eyeY})`);
  }
  function placeEar(g, sign, d) {
    const baseRot = sign * 15;
    const extra = sign * d.earRot;
    g.setAttribute('transform',
      `translate(${sign * 46} -56) rotate(${baseRot + extra})`);
  }

  let current = 'happy';
  window.lionSetMood = function (m) {
    if (!MOODS[m]) m = 'happy';
    current = m;
    const d = MOODS[m];
    setMouth(d.mouth);
    placeEye(L, -1, d); placeEye(R, 1, d);
    placeBrow(lbrow, -1, d); placeBrow(rbrow, 1, d);
    placeEar(leftEar, -1, d); placeEar(rightEar, 1, d);
    tint.setAttribute('fill', d.tintColor || '#ff5020');
    tint.setAttribute('opacity', d.tint);
  };

  // Idle animation via root transform
  let t = 0;
  function animate() {
    t += 0.016;
    const d = MOODS[current];
    let tx = 0, ty = 0, rot = d.tilt;
    switch (d.anim) {
      case 'bob':    rot += Math.sin(t)       * 3;   ty = Math.sin(t*2)  * 1.5; break;
      case 'droop':  rot += Math.sin(t*0.5)   * 1.5; ty = 2 + Math.sin(t*0.5);  break;
      case 'look':   rot += Math.sin(t*1.4)   * 8;                               break;
      case 'wobble': rot += Math.sin(t*6)     * 3;   tx = Math.sin(t*4)  * 1.5; break;
      case 'shake':  tx = Math.sin(t*34) * 4.5;      ty = Math.sin(t*41) * 2; rot += Math.sin(t*12) * 2.5; break;
      case 'sleep':  rot += Math.sin(t*0.3)   * 1.5; ty = 3 + Math.sin(t*0.5);  break;
    }
    root.setAttribute('transform',
      `translate(${tx.toFixed(1)} ${ty.toFixed(1)}) rotate(${rot.toFixed(1)})`);
    requestAnimationFrame(animate);
  }
  window.lionSetMood('happy');
  animate();
})();
