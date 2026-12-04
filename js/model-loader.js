import * as THREE from '../three.module.js';
import { GLTFLoader } from '../GLTFLoader.js';

console.log('[model-loader] Archivo cargado');

export function cargarModelo3D(scene, photoPlane) {
  console.log('[model-loader] cargarModelo3D() llamado');
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    console.log('[model-loader] GLTFLoader instanciado, cargando ./white_mesh.glb...');
    loader.load('./white_mesh.glb', (gltf) => {
      console.log('[model-loader] Modelo cargado exitosamente');
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      const scale = 2.5 / maxDim;
      model.scale.setScalar(scale);
      box.setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      const newSize = box.getSize(new THREE.Vector3());
      model.position.x = -center.x;
      model.position.z = -center.z;
      model.position.y = -2.5 + (newSize.y / 2);
      scene.add(model);
      if (photoPlane) photoPlane.visible = false;
      console.log('[model-loader] Modelo agregado a la escena, posición Y:', model.position.y);
      resolve(model);
    }, undefined, (error) => {
      console.error('[model-loader] Error cargando modelo 3D:', error);
      reject(error);
    });
  });
}
