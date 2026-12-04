import * as THREE from 'three';
import { GLTFLoader } from 'GLTFLoader';

export function cargarModelo3D(scene, photoPlane) {
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.load('./white_mesh.glb', (gltf) => {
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
      console.log('Modelo 3D cargado exitosamente');
      resolve(model);
    }, undefined, (error) => {
      console.error('Error cargando modelo 3D:', error);
      reject(error);
    });
  });
}
