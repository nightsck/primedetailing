import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup } from '@gltf-transform/functions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
const r = doc.getRoot();
// Marken/Logos entfernen: Nummernschild, Lenkrad-Emblem, Seitenpanel-Decals
const drop = (m) => ['License Plate','InteriorSteeringEmblem'].includes(m.getName()) ||
  m.listPrimitives().some(p => ['License','Panel Sides'].includes(p.getMaterial()?.getName()));
for (const node of r.listNodes()) { const m = node.getMesh(); if (m && drop(m)) { console.log('drop', m.getName()||'(unnamed)'); node.dispose(); } }
// Lack-Materialien werden im Browser ersetzt → Texturen unnötig
for (const mat of r.listMaterials()) if (/^Paint/.test(mat.getName())) {
  mat.setBaseColorTexture(null).setMetallicRoughnessTexture(null).setNormalTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
  for (const e of mat.listExtensions()) e.dispose();
}
// Material-Varianten entfernen
for (const ext of r.listExtensionsUsed()) if (ext.extensionName === 'KHR_materials_variants') ext.dispose();
await doc.transform(prune(), dedup());
await io.write(process.argv[3], doc);
