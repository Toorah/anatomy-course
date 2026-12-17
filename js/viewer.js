// 3D anatomy viewer: orbit/zoom, layers, highlight with gentle pulse, fade/hide others.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const LAYER_COLORS = {
  skeleton: 0xe9e2d0, joints: 0x9fc6d9, muscles: 0xc0504d, nerves: 0xf2d541, organs: 0xd98c8c,
  vessels: 0xa8324a, lymph: 0x6cc4a1,
};
export const LAYER_NAMES = {
  skeleton: 'Bones', joints: 'Ligaments', muscles: 'Muscles', nerves: 'Nerves', vessels: 'Vessels', lymph: 'Lymph', organs: 'Organs',
};
// Lesson terms -> model part names (Z-Anatomy naming)
const ALIASES = {
  skull: ['frontal bone', 'parietal bone', 'occipital bone', 'temporal bone', 'sphenoid bone', 'ethmoid bone', 'maxilla', 'mandible', 'zygomatic bone', 'nasal bone', 'vomer', 'palatine bone', 'lacrimal bone'],
  cranium: ['frontal bone', 'parietal bone', 'occipital bone', 'temporal bone', 'sphenoid bone', 'ethmoid bone'],
  'erector spinae': ['iliocostalis', 'longissimus', 'spinalis capitis', 'spinalis colli', 'spinalis thoracis'],
  'external oblique': ['external abdominal oblique'], 'internal oblique': ['internal abdominal oblique'],
  quadriceps: ['rectus femoris', 'vastus'], scalene: ['scalenus'],
  'brain stem': ['medulla oblongata', 'pons', 'midbrain'],
  cerebrum: ['gyrus', 'lobule', 'cuneus', 'pole', 'white matter of telencephalon', 'corpus callosum'],
  cerebellum: ['vermis', 'semilunar lobule', 'quadrangular lobule', 'biventral', 'flocculus', 'tonsil of cerebellum', 'culmen', 'declive', 'central lobule', 'gracile lobule', 'lingula of cerebellum', 'cerebellar'],
  brain: ['gyrus', 'lobule', 'white matter of telencephalon', 'corpus callosum', 'thalamus', 'midbrain', 'pons', 'medulla oblongata', 'vermis'],
  'lumbar plexus': ['femoral nerve', 'obturator nerve', 'genitofemoral nerve', 'ilio-inguinal nerve', 'iliohypogastric nerve', 'lateral femoral cutaneous nerve'],
  'sacral plexus': ['sciatic nerve', 'superior gluteal nerve', 'pudendal nerve', 'posterior femoral cutaneous nerve', 'nerve to piriformis'],
  'brachial plexus': ['brachial plexus'], 'peroneal nerve': ['common fibular nerve'],
  intestine: ['duodenum', 'jejunum', 'colon', 'vermiform appendix'],
  adrenal: ['suprarenal gland'], 'lymph node': ['nodes', ' node'],
  heart: ['left atrium', 'right atrium', 'left ventricle', 'right ventricle', 'valve', 'papillary muscle', 'aortic arch', 'ascending aorta'],
  tonsil: ['palatine tonsil'], 'transverse abdominal': [], 'transversus abdominis': [],
  'first cervical': ['atlas (c1'], 'second cervical': ['axis (c2'], atlas: ['atlas (c1'], axis: ['axis (c2'],
  ilium: ['hip bone'], ischium: ['hip bone'], pubis: ['hip bone'], coxal: ['hip bone'],
  vertebra: ['vertebra ', 'atlas (c1', 'axis (c2'], phrenic: ['phrenic nerve'],
};
const expand = ps => [...new Set(ps.flatMap(p => ALIASES[p] ?? [p]))];
const HL_COLOR = new THREE.Color(0x4fc3f7);

export class Viewer {
  constructor(container) {
    this.el = container;
    this.parts = [];              // { mesh, layer, name, key }
    this.layers = {};             // layer -> { group, visible }
    this.focusSet = new Set();
    this.mode = 'fade';           // 'fade' | 'hide' | 'off'
    this.ready = false;
    this.onPick = null;

    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    container.appendChild(r.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.01, 50);
    this.camera.position.set(0, 1.0, 3.2);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.target.set(0, 0.95, 0);
    this.controls.minDistance = 0.08;
    this.controls.maxDistance = 6;

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.6));
    const d = new THREE.DirectionalLight(0xffffff, 1.4); d.position.set(1, 2, 3); this.scene.add(d);
    const d2 = new THREE.DirectionalLight(0xffffff, 0.6); d2.position.set(-2, 1, -2); this.scene.add(d2);

    this.clock = new THREE.Clock();
    this.tween = null;
    new ResizeObserver(() => this.resize()).observe(container);
    this._bindPick();
    r.setAnimationLoop(() => this._tick());
  }

  // Reads the manifest and loads the skeleton; other layers load the first time they are shown.
  async load(base = 'models/') {
    let manifest;
    try { manifest = await (await fetch(base + 'manifest.json')).json(); } catch { return false; }
    this.base = base; this.manifest = manifest;
    this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    for (const layer of Object.keys(manifest.layers)) this.layers[layer] = { group: null, loading: null, want: false };
    await this.ensure('skeleton');
    const box = new THREE.Box3().setFromObject(this.layers.skeleton.group);
    this.home = { tgt: box.getCenter(new THREE.Vector3()), pos: null };
    const h = box.max.y - box.min.y;
    this.home.pos = this.home.tgt.clone().add(new THREE.Vector3(0, 0.05 * h, 1.9 * h));
    this.controls.target.copy(this.home.tgt); this.camera.position.copy(this.home.pos);
    this.controls.maxDistance = 4 * h; this.controls.minDistance = 0.02 * h;
    this.camera.near = 0.002 * h; this.camera.far = 20 * h; this.camera.updateProjectionMatrix();
    this.ready = true;
    return true;
  }

  ensure(layer) {
    const L = this.layers[layer];
    if (!L) return Promise.resolve();
    if (L.group) return Promise.resolve();
    if (L.loading) return L.loading;
    this.onLoading?.(layer, true);
    return L.loading = this.loader.loadAsync(this.base + this.manifest.layers[layer]).then(gltf => {
      const group = gltf.scene;
      group.visible = L.want;
      L.group = group;
      group.traverse(o => {
        if (!o.isMesh) return;
        const name = (o.name || o.parent?.name || '').replace(/_/g, ' ').replace(/\.\d+$/, '');
        o.material = new THREE.MeshStandardMaterial({
          color: LAYER_COLORS[layer] ?? 0xcccccc, roughness: 0.65, metalness: 0,
          transparent: true, opacity: 1, emissive: HL_COLOR, emissiveIntensity: 0,
        });
        o.userData.part = { layer, name, key: name.toLowerCase(), opacity: 1, target: 1 };
        o.userData.base = o.material.color.clone();
        o.userData.hl = o.material.color.clone().lerp(HL_COLOR, 0.6);
        this.parts.push(o);
      });
      this.scene.add(group);
      this.onLoading?.(layer, false);
      if (this.pendingFocus) this.setFocus(this.pendingFocus.p, this.pendingFocus.o);
      else this._applyTargets();
    });
  }

  availableLayers() { return Object.keys(this.layers); }

  setLayers(list) {
    for (const [k, l] of Object.entries(this.layers)) {
      l.want = list.includes(k);
      if (l.group) l.group.visible = l.want;
      else if (l.want) this.ensure(k);
    }
    this._applyTargets();
  }
  visibleLayers() { return Object.entries(this.layers).filter(([, l]) => l.want).map(([k]) => k); }
  _isShown(m) { return this.layers[m.userData.part.layer].want; }

  setMode(mode) { this.mode = mode; this._applyTargets(); }

  // patterns: array of lowercase substrings. Returns number of matched parts.
  // Matches in the shown layers first; if nothing matches there, any loaded layer (which is then shown).
  setFocus(patterns = [], opts = { frame: true }) {
    const { frame = true } = opts;
    this.pendingFocus = Object.values(this.layers).some(l => l.loading && !l.group) ? { p: patterns, o: opts } : null;
    this.focusSet.clear();
    const ps = expand(patterns.map(p => p.toLowerCase()));
    if (ps.length) {
      const hit = m => ps.some(p => m.userData.part.key.includes(p));
      let found = this.parts.filter(m => this._isShown(m) && hit(m));
      if (!found.length) found = this.parts.filter(hit);
      if (!found.length && Object.values(this.layers).some(l => !l.group)) {
        this.loadAll().then(() => this.setFocus(patterns, opts));
        this.onFocus?.(-1); return -1;
      }
      for (const m of found) { this.focusSet.add(m); if (!this._isShown(m)) this.setLayers([...this.visibleLayers(), m.userData.part.layer]); }
    }
    this._applyTargets();
    if (frame) this.frame();
    const loading = Object.values(this.layers).some(l => l.want && !l.group);
    this.onFocus?.(loading ? -1 : this.focusSet.size, ps.length);
    return this.focusSet.size;
  }

  find(query) {
    const ps = expand([query.toLowerCase()]);
    return this.parts.filter(m => ps.some(p => m.userData.part.key.includes(p)));
  }
  // load every layer (for Explore search)
  loadAll() { return Promise.all(Object.keys(this.layers).map(k => this.ensure(k))); }

  _applyTargets() {
    const hasFocus = this.focusSet.size > 0;
    for (const m of this.parts) {
      const p = m.userData.part, f = this.focusSet.has(m);
      if (!hasFocus || this.mode === 'off') p.target = 1;
      else p.target = f ? 1 : (this.mode === 'hide' ? 0 : 0.07);
    }
  }

  frame() {
    const box = new THREE.Box3();
    let list = this.focusSet.size ? [...this.focusSet] : this.parts.filter(m => this._isShown(m));
    // paired left/right structures: frame the body's right side only, so the camera gets close enough
    const hasL = list.some(m => m.userData.part.key.endsWith('(left)')), hasR = list.some(m => m.userData.part.key.endsWith('(right)'));
    if (this.focusSet.size && hasL && hasR) list = list.filter(m => !m.userData.part.key.endsWith('(left)'));
    if (!list.length) return;
    for (const m of list) box.expandByObject(m);
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    const fov = THREE.MathUtils.degToRad(this.camera.fov / 2), aspectFov = Math.min(fov, Math.atan(Math.tan(fov) * this.camera.aspect));
    const dist = Math.max(sphere.radius / Math.sin(aspectFov) * 1.25, this.controls.minDistance * 15);
    this.tween = {
      t: 0, fromPos: this.camera.position.clone(), fromTgt: this.controls.target.clone(),
      toTgt: sphere.center.clone(), toPos: sphere.center.clone().add(dir.multiplyScalar(dist)),
    };
  }

  resetView() {
    this.focusSet.clear(); this._applyTargets();
    this.tween = { t: 0, fromPos: this.camera.position.clone(), fromTgt: this.controls.target.clone(),
      toTgt: this.home.tgt.clone(), toPos: this.home.pos.clone() };
  }

  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  _tick() {
    if (!this.el.isConnected || this.el.offsetParent === null) return;
    const dt = Math.min(this.clock.getDelta(), 0.1), t = this.clock.elapsedTime;
    if (this.tween) {
      const tw = this.tween; tw.t = Math.min(1, tw.t + dt / 0.9);
      const e = tw.t < 0.5 ? 2 * tw.t * tw.t : 1 - Math.pow(-2 * tw.t + 2, 2) / 2;
      this.camera.position.lerpVectors(tw.fromPos, tw.toPos, e);
      this.controls.target.lerpVectors(tw.fromTgt, tw.toTgt, e);
      if (tw.t >= 1) this.tween = null;
    }
    const pulse = 0.4 + 0.25 * Math.sin(t * 2.4);
    for (const m of this.parts) {
      const p = m.userData.part;
      p.opacity += (p.target - p.opacity) * Math.min(1, dt * 5);
      m.material.opacity = p.opacity;
      m.material.depthWrite = p.opacity > 0.9;
      m.visible = p.opacity > 0.01;
      const f = this.focusSet.has(m);
      m.material.color.lerp(f ? m.userData.hl : m.userData.base, Math.min(1, dt * 4));
      m.material.emissiveIntensity = f ? pulse : (m === this.picked ? 0.25 : 0);
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  _bindPick() {
    const el = this.renderer.domElement, ray = new THREE.Raycaster(), v = new THREE.Vector2();
    let down = null;
    el.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    el.addEventListener('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      const r = el.getBoundingClientRect();
      v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(v, this.camera);
      const hits = ray.intersectObjects(this.parts.filter(m => m.visible && m.userData.part.opacity > 0.5 && this._isShown(m)), false);
      this.picked = hits[0]?.object || null;
      this.onPick?.(this.picked ? this.picked.userData.part : null);
    });
  }
}
