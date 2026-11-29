import { Box3, Group } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { shareGeo, shareMat } from '../engine/kit';
import type { Mesh } from 'three';

let library: Promise<Group> | undefined;
export async function addRiverbank(station: Group) {
  library ??= new GLTFLoader().loadAsync(new URL('../assets/mirador-nature.glb', import.meta.url).href)
    .then(({ scene }) => {
      scene.traverse(obj => {
        const mesh = obj as Mesh;
        if (!mesh.isMesh) return;
        shareGeo(mesh.geometry);
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) shareMat(material);
      });
      return scene;
    }).catch(error => { library = undefined; throw error; });
  const scene = await library;
  if (!station.parent) return;
  const bank = new Group();
  bank.name = 'Orilla de Quaternius';
  const plant = (name: string, x: number, z: number, height: number, yaw: number) => {
    const prop = scene.getObjectByName(name)!.clone();
    const bounds = new Box3().setFromObject(prop);
    const scale = height / (bounds.max.y - bounds.min.y);
    prop.scale.multiplyScalar(scale);
    prop.position.set(x, -1.1 - bounds.min.y * scale, z);
    prop.rotation.y += yaw;
    bank.add(prop);
  };
  for (const [x, z, h] of [[-91,-32,8],[-79,-32,6],[-72,-30,7],[-65,-22,6],[-57,-5,5]]) {
    plant('PalmTree_1', x, z, h, x);
  }
  for (const [x, z, h] of [[-74,-29,1.4],[-90,-30,1],[-64,2,0.9],[-56,1,1.2]]) {
    plant('Rock_Moss_1', x, z, h, z);
  }
  station.add(bank);
}
