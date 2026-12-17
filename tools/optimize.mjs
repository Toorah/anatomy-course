// Weld, quantize and meshopt-compress the exported GLBs; strip Blender ".001" suffixes from names.
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { weld, quantize, reorder, dedup, prune } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import fs from 'fs'; import path from 'path';
const [inDir, outDir] = process.argv.slice(2);
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
fs.mkdirSync(outDir, { recursive: true });
const layers = {}; const names = {};
for (const f of fs.readdirSync(inDir).filter(f => f.endsWith('.glb'))) {
  const doc = await io.read(path.join(inDir, f));
  for (const n of doc.getRoot().listNodes()) {
    n.setName(n.getName().replace(/\.\d+$/, ''));
    // drop wrapping layers that would hide the muscles: fascia, bursae, tendon sheaths
    if (/\bfascia\b|bursa|tendon sheath|retinacul/i.test(n.getName())) n.dispose();
  }
  await doc.transform(dedup(), weld(), prune(), reorder({ encoder: MeshoptEncoder }), quantize());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(path.join(outDir, f), doc);
  const layer = f.replace('.glb', ''); layers[layer] = f;
  names[layer] = doc.getRoot().listNodes().filter(n => n.getMesh()).map(n => n.getName());
  console.log(f, (fs.statSync(path.join(outDir, f)).size / 1e6).toFixed(2), 'MB');
}
const order = ['skeleton', 'joints', 'muscles', 'nerves', 'vessels', 'lymph', 'organs'];
const sorted = Object.fromEntries(order.filter(k => layers[k]).map(k => [k, layers[k]]));
fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify({
  source: 'Z-Anatomy (https://www.z-anatomy.com), derived from BodyParts3D. CC BY-SA 4.0', layers: sorted }, null, 1));
fs.writeFileSync('/home/claude/partnames.json', JSON.stringify(names));
