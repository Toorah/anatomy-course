// Small schematic SVG diagrams with gentle CSS/SMIL animation.
// Each returns an SVG string. Schematic, not to scale.

const W = 400, H = 300;
const svg = (inner, label = '') =>
  `<svg viewBox="0 0 ${W} ${H}" class="dia" role="img" aria-label="${label}">${inner}</svg>`;
const txt = (x, y, s, cls = '') => `<text x="${x}" y="${y}" class="${cls}">${s}</text>`;
const on = (cond) => (cond ? 'hl' : 'dim');

function arrow(x1, y1, x2, y2, cls) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="arrow ${cls}" marker-end="url(#ah)" marker-start="url(#ah)"/>`;
}
const defs = `<defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>`;

function figure(x, y, s = 1) {
  // simple front-view body outline, centred at x, top at y
  return `<g transform="translate(${x},${y}) scale(${s})" class="body">
    <circle cx="0" cy="18" r="16"/>
    <path d="M-28 40 h56 l6 80 h-12 l-4 -60 v70 h-48 v-70 l-4 60 h-12z"/>
    <path d="M-24 130 h22 l-2 110 h-16z M2 130 h22 l-4 110 h-16z"/>
  </g>`;
}
function sideFigure(x, y) {
  return `<g transform="translate(${x},${y})" class="body">
    <circle cx="0" cy="18" r="16"/>
    <path d="M-14 40 h28 l2 90 h-32z"/>
    <path d="M-12 130 h22 l-2 110 h-16z"/>
    <path d="M10 236 h14 v6 h-14z"/>
  </g>`;
}

const D = {
  directions({ hl = 'none' }) {
    const a = hl === 'si-ap', b = hl === 'ml-pd', n = hl === 'none';
    return svg(`${defs}
      ${figure(120, 20)}
      ${sideFigure(300, 20)}
      <g class="${n || a ? 'hl' : 'dim'}">
        ${arrow(60, 40, 60, 250, '')}${txt(40, 32, 'Superior')}${txt(40, 270, 'Inferior')}
      </g>
      <g class="${n || a ? 'hl' : 'dim'}">
        ${arrow(250, 140, 350, 140, '')}${txt(330, 130, 'Ant.')}${txt(232, 130, 'Post.')}
      </g>
      <g class="${n || b ? 'hl' : 'dim'}">
        ${arrow(120, 285, 175, 285, '')}${txt(92, 298, 'Medial')}${txt(160, 298, 'Lateral')}
        <line x1="120" y1="20" x2="120" y2="280" class="midline"/>
        <circle cx="160" cy="70" r="5" class="dot"/><circle cx="165" cy="135" r="5" class="dot"/>
        ${txt(172, 72, 'proximal', 'small')}${txt(172, 140, 'distal', 'small')}
      </g>
      ${txt(100, 14, 'Front', 'cap')}${txt(285, 14, 'Side', 'cap')}`, 'Directional terms');
  },

  planes({ hl = 'all' }) {
    const s = p => (hl === 'all' || hl === p ? 'plane hl' : 'plane dim');
    return svg(`${figure(200, 25)}
      <path class="${s('sagittal')} sag" d="M200 10 L240 30 L240 290 L200 270z M200 10 L160 -10"/>
      <polygon class="${s('sagittal')} sag" points="180,0 230,25 230,290 180,265"/>
      <polygon class="${s('frontal')} fro" points="110,30 290,30 300,285 100,285"/>
      <polygon class="${s('transverse')} tra" points="120,125 280,125 310,160 90,160"/>
      ${txt(242, 60, 'Sagittal', hl === 'sagittal' || hl === 'all' ? 'lbl' : 'lbl dimt')}
      ${txt(300, 250, 'Frontal', hl === 'frontal' || hl === 'all' ? 'lbl' : 'lbl dimt')}
      ${txt(312, 150, 'Transverse', hl === 'transverse' || hl === 'all' ? 'lbl' : 'lbl dimt')}`, 'Body planes');
  },

  lever({ label1 = 'Flexion', label2 = 'Extension' }) {
    return svg(`
      <line x1="80" y1="60" x2="200" y2="170" class="bone"/>
      <circle cx="200" cy="170" r="9" class="joint"/>
      <g><line x1="200" y1="170" x2="340" y2="170" class="bone hl-bone"/>
        <animateTransform attributeName="transform" type="rotate" values="0 200 170; -110 200 170; 0 200 170" dur="4s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1; .45 0 .55 1"/></g>
      ${txt(250, 70, label1 + ' ↺', 'lbl')}${txt(250, 220, label2 + ' ↻', 'lbl')}
      ${txt(60, 50, 'fixed segment', 'small')}`, 'Joint lever');
  },

  longbone() {
    return svg(`
      <path class="bonefill" d="M60 150 q0-40 40-40 q20 0 30 15 h140 q10-15 30-15 q40 0 40 40 q0 40-40 40 q-20 0-30-15 h-140 q-10 15-30 15 q-40 0-40-40z"/>
      <rect x="130" y="138" width="140" height="24" class="marrow pulse"/>
      <circle cx="95" cy="150" r="24" class="spongy"/><circle cx="305" cy="150" r="24" class="spongy"/>
      ${txt(165, 100, 'Diaphysis (shaft)', 'lbl')}${txt(150, 200, 'Marrow cavity', 'small')}
      ${txt(40, 230, 'Epiphysis: spongy bone', 'small')}${txt(250, 230, 'Compact bone wall', 'small')}`, 'Long bone');
  },

  spine({ hl = 'all' }) {
    // side view, anterior to the right. Offsets give the four curves.
    const regions = [['cervical', 7, '#5aa9e6', 8, 26], ['thoracic', 12, '#7bd389', 9.5, 34], ['lumbar', 5, '#f6c85f', 13, 44],
      ['sacrum', 1, '#e07a5f', 32, 46], ['coccyx', 1, '#b07aa1', 10, 14]];
    const pts = [[10, 0], [38, 12], [66, 0], [123, -18], [180, 0], [213, 16], [245, 0], [262, -14], [290, -6]];
    const off = y => { for (let k = 1; k < pts.length; k++) if (y <= pts[k][0]) { const [y0, x0] = pts[k - 1], [y1, x1] = pts[k];
      const t = (1 - Math.cos(Math.PI * (y - y0) / (y1 - y0))) / 2; return x0 + (x1 - x0) * t; } return pts.at(-1)[1]; };
    let y = 10, out = '', i = 0;
    for (const [name, n, col, h, w] of regions) {
      const y0 = y;
      for (let k = 0; k < n; k++) {
        const x = 230 + off(y + h / 2);
        const active = ['all', 'curves', 'cord'].includes(hl) || (hl === name) || (hl === 'cervical' && name === 'cervical' && k < 2);
        out += `<rect x="${x - w / 2}" y="${y}" width="${w}" height="${h - 1.5}" rx="3" fill="${col}" class="${active ? 'seg' : 'seg dim'}" style="animation-delay:${i * 0.03}s"/>`;
        y += h; i++;
      }
      out += txt(300, (y0 + y) / 2 + 4, `${name}${n > 1 ? ' (' + n + ')' : ''}`, 'lbl');
    }
    if (hl === 'curves') {
      let d = ''; for (let yy = 10; yy <= 290; yy += 4) d += (yy === 10 ? 'M' : 'L') + (150 + off(yy) * 1.6) + ' ' + yy;
      out += `<path d="${d}" class="curve"/>` + txt(20, 42, 'lordosis', 'small') + txt(20, 127, 'kyphosis', 'small') + txt(20, 217, 'lordosis', 'small') + txt(20, 266, 'kyphosis', 'small') + txt(165, 300, 'front →', 'small');
    }
    if (hl === 'cord') out += `<path d="M${226 + off(10)} 4 ${[40, 80, 120, 160, 200].map(yy => 'L' + (226 + off(yy)) + ' ' + yy).join(' ')}" class="cord"/>` +
      [-5, 0, 5].map(dx => `<path d="M${226 + off(200)} 200 L${226 + off(260) + dx} 272" class="cauda"/>`).join('') +
      txt(20, 14, 'foramen magnum', 'small') + txt(20, 200, 'cord ends ~L1–L2', 'small') + txt(20, 250, 'cauda equina', 'small');
    if (hl === 'cervical') out += txt(20, 20, 'C1 atlas, C2 axis', 'small');
    return svg(out, 'Vertebral column');
  },

  vertebra({ hl = '' }) {
    const n = hl === 'nerve';
    return svg(`
      <ellipse cx="200" cy="210" rx="70" ry="45" class="bonefill"/>
      <path d="M150 180 q-30-80 50-100 q80 20 50 100" class="bonefill"/>
      <ellipse cx="200" cy="150" rx="26" ry="22" class="canal"/>
      <ellipse cx="200" cy="150" rx="16" ry="14" class="cordfill ${n ? '' : 'pulse'}"/>
      <path d="M200 70 v-40 M200 70 l-40 -40 M200 70 l40 -40" class="bone thin"/>
      <path d="M186 160 q-60 10 -140 50" class="nerve ${n ? 'flow' : 'dim'}"/>
      <path d="M214 160 q60 10 140 50" class="nerve ${n ? 'flow' : 'dim'}"/>
      ${txt(175, 220, 'Body', 'lbl')}${txt(232, 130, 'Canal + cord', 'small')}
      ${txt(200, 30, 'Arch / spinous process', 'small')}
      ${txt(10, 245, 'Spinal nerve exits via', 'small')}${txt(10, 260, 'intervertebral foramen', 'small')}`, 'Vertebra seen from above');
  },

  pronation() {
    return svg(`
      <line x1="200" y1="40" x2="200" y2="260" class="bone"/>
      ${txt(205, 280, 'Ulna (stays)', 'small')}
      <line x1="150" y1="40" x2="150" y2="260" class="bone hl-bone">
        <animate attributeName="x2" values="150;245;150" dur="4s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1; .45 0 .55 1"/></line>
      ${txt(60, 30, 'Radius (rolls over)', 'lbl')}
      ${txt(40, 290, 'Supination ⇄ Pronation', 'small')}`, 'Pronation');
  },

  joints() {
    const cell = (x, y, name, ex, shape) => `<g transform="translate(${x},${y})" class="jt">${shape}${txt(-40, 62, name, 'lbl')}${txt(-40, 78, ex, 'small')}</g>`;
    return svg(`
      ${cell(70, 40, 'Ball & socket', 'hip, shoulder', '<path d="M-30 30 a30 30 0 0 1 60 0" class="bone thin"/><circle r="20" cy="30" class="bonefill pulse"/>')}
      ${cell(200, 40, 'Hinge', 'elbow, knee', '<rect x="-30" y="0" width="60" height="16" class="bonefill"/><rect x="-6" y="18" width="12" height="30" class="bonefill pulse"/>')}
      ${cell(330, 40, 'Pivot', 'C1–C2, radius', '<circle r="12" cy="24" class="bonefill pulse"/><path d="M-22 24 a22 22 0 1 0 44 0" class="bone thin"/>')}
      ${cell(70, 170, 'Saddle', 'thumb base', '<path d="M-28 20 q28 -24 56 0 v14 h-56z" class="bonefill"/><path d="M-20 40 q20 20 40 0" class="bone thin pulse"/>')}
      ${cell(200, 170, 'Condyloid', 'wrist', '<ellipse rx="26" ry="12" cy="26" class="bonefill pulse"/><path d="M-32 30 q32 30 64 0" class="bone thin"/>')}
      ${cell(330, 170, 'Plane', 'carpals', '<rect x="-30" y="10" width="28" height="30" class="bonefill"/><rect x="2" y="10" width="28" height="30" class="bonefill pulse"/>')}`, 'Synovial joint types');
  },

  tendon({ hl = 'tendon' }) {
    return svg(`
      <rect x="20" y="40" width="360" height="28" rx="12" class="bonefill"/>${txt(30, 30, 'Bone', 'small')}
      <rect x="20" y="230" width="170" height="28" rx="12" class="bonefill"/><rect x="210" y="230" width="170" height="28" rx="12" class="bonefill"/>
      <path d="M80 70 q40 40 120 40 q80 0 100 -40" class="musclefill ${hl === 'tendon' ? '' : 'dim'}"/>
      <ellipse cx="200" cy="120" rx="110" ry="34" class="musclefill ${hl === 'tendon' ? '' : 'dim'}"/>
      <path d="M90 120 L40 120 L40 70 M310 120 L360 120 L360 70" class="tendonline ${on(hl === 'tendon')}"/>
      ${txt(150, 126, 'Muscle belly', 'lbl')}${txt(260, 160, 'Tendon: muscle → bone', hl === 'tendon' ? 'lbl' : 'small dimt')}
      <rect x="170" y="236" width="60" height="16" rx="4" class="ligfill ${on(hl === 'ligament')}"/>
      ${txt(120, 290, 'Ligament: bone → bone', hl === 'ligament' ? 'lbl' : 'small dimt')}`, 'Tendon and ligament');
  },

  antagonist({ a = 'Agonist', b = 'Antagonist' }) {
    // upper segment fixed; forearm rotates; muscle A on top shortens while B lengthens
    const dur = '4s', ks = '.45 0 .55 1; .45 0 .55 1';
    return svg(`
      <line x1="60" y1="150" x2="220" y2="150" class="bone"/>
      <circle cx="220" cy="150" r="9" class="joint"/>
      <g><line x1="220" y1="150" x2="360" y2="150" class="bone"/>
        <animateTransform attributeName="transform" type="rotate" values="0 220 150; -95 220 150; 0 220 150" dur="${dur}" repeatCount="indefinite" calcMode="spline" keySplines="${ks}"/></g>
      <ellipse cx="140" cy="128" rx="70" ry="14" class="musA">
        <animate attributeName="ry" values="12;24;12" dur="${dur}" repeatCount="indefinite" calcMode="spline" keySplines="${ks}"/>
        <animate attributeName="opacity" values=".55;1;.55" dur="${dur}" repeatCount="indefinite"/></ellipse>
      <ellipse cx="140" cy="172" rx="72" ry="12" class="musB">
        <animate attributeName="ry" values="16;8;16" dur="${dur}" repeatCount="indefinite" calcMode="spline" keySplines="${ks}"/>
        <animate attributeName="opacity" values="1;.55;1" dur="${dur}" repeatCount="indefinite"/></ellipse>
      ${txt(60, 100, a + ': shortens and pulls', 'lbl la')}${txt(60, 210, b + ': lengthens and controls', 'lbl lb')}
      ${txt(60, 280, 'Reverse the movement and the roles swap.', 'small')}`, `${a} and ${b}`);
  },

  chain() {
    const steps = ['Ground', 'Legs', 'Hips', 'Trunk', 'Shoulders', 'Arms', 'Sword'];
    return svg(steps.map((s, i) => {
      const x = 20 + (i % 4) * 95, y = i < 4 ? 60 : 180;
      return `<g class="chainstep" style="animation-delay:${i * 0.5}s"><rect x="${x}" y="${y}" width="80" height="44" rx="10"/>${txt(x + 8, y + 28, s, 'lbl')}</g>` +
        (i < steps.length - 1 && i !== 3 ? txt(x + 80, y + 28, '→', 'lbl') : '');
    }).join('') + txt(320, 140, '↙', 'lbl') + txt(20, 270, 'Force builds from large to small segments.', 'small'), 'Kinetic chain');
  },

  reflex() {
    return svg(`
      <rect x="170" y="40" width="60" height="220" rx="28" class="cordfill"/>${txt(176, 30, 'Spinal cord', 'small')}
      <path d="M30 220 q80 0 140 -90" class="nerve flow sens"/>${txt(20, 240, 'Sensory: in', 'lbl')}
      <path d="M230 130 q80 90 150 90" class="nerve flow mot"/>${txt(280, 250, 'Motor: out', 'lbl')}
      <rect x="350" y="200" width="40" height="40" rx="8" class="musclefill"/>${txt(345, 195, 'Muscle', 'small')}`, 'Sensory and motor');
  },

  plexus({ hl = '' }) {
    const roots = ['C5', 'C6', 'C7', 'C8', 'T1'];
    const nerves = [['Musculocutaneous', 'mc-ax'], ['Axillary', 'mc-ax'], ['Radial', 'radial'], ['Median', 'median'], ['Ulnar', 'ulnar']];
    let o = '';
    roots.forEach((r, i) => { o += txt(20, 50 + i * 50, r, 'lbl'); });
    nerves.forEach(([n, k], j) => {
      const y2 = 50 + j * 50, act = !hl || hl === k;
      roots.forEach((r, i) => {
        o += `<path d="M60 ${45 + i * 50} C 160 ${45 + i * 50}, 200 ${y2 - 5}, 270 ${y2 - 5}" class="nerve ${act && hl ? 'flow' : ''} ${act ? '' : 'dim'}"/>`;
      });
      o += txt(275, y2, n, act ? 'lbl' : 'lbl dimt');
    });
    return svg(o + txt(130, 290, 'Schematic, not the exact wiring', 'small'), 'Brachial plexus');
  },

  circulation() {
    return svg(`
      <path d="M200 120 C 120 120, 120 30, 200 30 C 280 30, 280 120, 200 120" class="vessel blue flow"/>
      <path d="M200 160 C 100 160, 90 280, 200 280 C 310 280, 300 160, 200 160" class="vessel red flow"/>
      <rect x="160" y="110" width="80" height="60" rx="20" class="heartfill pulse"/>${txt(181, 146, 'Heart', 'lbl')}
      ${txt(175, 25, 'Lungs', 'lbl')}${txt(185, 296, 'Body', 'lbl')}
      ${txt(20, 80, 'Pulmonary loop', 'small')}${txt(20, 220, 'Systemic loop', 'small')}
      ${txt(300, 140, 'right ← → left', 'small')}`, 'Circulation');
  },

  capillary() {
    return svg(`
      <path d="M20 150 H120" class="vessel red flow"/>${txt(20, 135, 'Artery', 'lbl')}
      <path d="M120 150 C150 90, 250 90, 280 150 M120 150 C150 210, 250 210, 280 150 M120 150 H280" class="vessel capv flow"/>
      <path d="M280 150 H380" class="vessel blue flow"/>${txt(330, 135, 'Vein', 'lbl')}
      ${txt(150, 240, 'Capillaries: exchange', 'lbl')}`, 'Capillary bed');
  },

  lymphflow({ hl = '' }) {
    return svg(`
      <path d="M20 90 H380" class="vessel red flow"/>${txt(20, 75, 'Blood capillary', 'small')}
      ${[80, 160, 240, 320].map(x => `<path d="M${x} 95 v50" class="leak flow"/>`).join('')}
      ${txt(30, 130, 'fluid leaks out', 'small')}
      <path d="M60 200 Q200 160 380 200" class="vessel lymphv flow"/>${txt(250, 240, 'Lymph vessel → node → vein', 'lbl')}
      <ellipse cx="330" cy="192" rx="18" ry="11" class="nodefill pulse"/>
      ${hl === 'pump' ? `<rect x="120" y="220" width="120" height="40" rx="16" class="musclefill pulse"/>${txt(130, 285, 'muscle squeezes →', 'lbl')}` : ''}`, 'Lymph formation');
  },

  lymphducts() {
    return svg(`${figure(200, 20, 1.05)}
      <rect x="140" y="20" width="60" height="140" class="quad pulse"/>
      ${txt(20, 60, 'Right lymphatic duct', 'lbl')}${txt(20, 76, 'drains this quarter', 'small')}
      ${txt(260, 200, 'Thoracic duct', 'lbl')}${txt(260, 216, 'drains the rest', 'small')}
      <path d="M210 230 V80 L228 60" class="vessel lymphv flow"/>`, 'Lymph drainage');
  },
};

export function renderDiagram(spec) {
  const f = D[spec?.id];
  return f ? f(spec) : '';
}
