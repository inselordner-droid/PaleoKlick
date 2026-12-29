// Rohmodelle (GLB) fürs iPad verkleinern: WebP-Texturen, Meshopt. Aufruf: node tools/optimieren.mjs <quelle> <ziel> [texturgröße] [namen…]
import {NodeIO} from '@gltf-transform/core'; import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup,textureCompress,meshopt} from '@gltf-transform/functions'; import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'fs'; import path from 'path';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const [q,z,g='1024',...n]=process.argv.slice(2), io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
for(const f of fs.readdirSync(q).filter(f=>f.endsWith('.glb')&&(!n.length||n.includes(f.slice(0,-4))))){
  const d=await io.read(path.join(q,f));
  await d.transform(dedup(),textureCompress({encoder:sharp,targetFormat:'webp',resize:[+g,+g],slots:/baseColor/,quality:80}),textureCompress({encoder:sharp,targetFormat:'webp',resize:[+g/2,+g/2],slots:/normal/,quality:72}),meshopt({encoder:MeshoptEncoder,level:'medium'}));
  await io.write(path.join(z,f),d); console.log(f,(fs.statSync(path.join(z,f)).size/1024|0)+' KB'); }
