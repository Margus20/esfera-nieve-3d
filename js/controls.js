import * as THREE from '../three.module.js';

console.log('[controls] Archivo cargado');

export class SimpleOrbitControls {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.enabled = true;
    this.enableDamping = true;
    this.dampingFactor = 0.05;
    this.enablePan = false;
    this.minDistance = 0;
    this.maxDistance = Infinity;
    this.maxPolarAngle = Math.PI;
    this.target = new THREE.Vector3();
    this._spherical = new THREE.Spherical();
    this._sphericalDelta = new THREE.Spherical();
    this._scale = 1;
    this._pointers = [];
    this._pointerPositions = {};
    this._prevPinchDist = 0;
    domElement.style.touchAction = 'none';
    domElement.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    domElement.addEventListener('pointermove', (e) => this._onPointerMove(e));
    domElement.addEventListener('pointerup', (e) => this._onPointerUp(e));
    domElement.addEventListener('pointercancel', (e) => this._onPointerUp(e));
    domElement.addEventListener('wheel', (e) => this._onWheel(e), { passive: false });
  }
  _onPointerDown(e) {
    if (!this.enabled) return;
    this._pointers.push(e.pointerId);
    this._pointerPositions[e.pointerId] = { x: e.clientX, y: e.clientY };
    this.domElement.setPointerCapture(e.pointerId);
    if (this._pointers.length === 2) this._prevPinchDist = this._getPinchDist();
  }
  _onPointerMove(e) {
    if (!this.enabled || !this._pointers.includes(e.pointerId)) return;
    const prev = this._pointerPositions[e.pointerId];
    const cur = { x: e.clientX, y: e.clientY };
    this._pointerPositions[e.pointerId] = cur;
    if (this._pointers.length === 1) {
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      this._sphericalDelta.theta -= 2 * Math.PI * dx / this.domElement.clientHeight;
      this._sphericalDelta.phi -= 2 * Math.PI * dy / this.domElement.clientHeight;
    } else if (this._pointers.length === 2) {
      const dist = this._getPinchDist();
      if (this._prevPinchDist > 0 && dist > 0) this._scale *= this._prevPinchDist / dist;
      this._prevPinchDist = dist;
    }
  }
  _onPointerUp(e) {
    const idx = this._pointers.indexOf(e.pointerId);
    if (idx !== -1) this._pointers.splice(idx, 1);
    delete this._pointerPositions[e.pointerId];
    if (this._pointers.length < 2) this._prevPinchDist = 0;
  }
  _onWheel(e) {
    if (!this.enabled) return;
    e.preventDefault();
    this._scale *= e.deltaY > 0 ? 1.05 : 0.95;
  }
  _getPinchDist() {
    if (this._pointers.length < 2) return 0;
    const p1 = this._pointerPositions[this._pointers[0]];
    const p2 = this._pointerPositions[this._pointers[1]];
    if (!p1 || !p2) return 0;
    return Math.hypot(p2.x - p1.x, p2.y - p1.y);
  }
  update() {
    const offset = new THREE.Vector3();
    offset.copy(this.camera.position).sub(this.target);
    this._spherical.setFromVector3(offset);
    if (this.enableDamping) {
      this._spherical.theta += this._sphericalDelta.theta * this.dampingFactor;
      this._spherical.phi += this._sphericalDelta.phi * this.dampingFactor;
    } else {
      this._spherical.theta += this._sphericalDelta.theta;
      this._spherical.phi += this._sphericalDelta.phi;
    }
    this._spherical.phi = Math.max(0.0001, Math.min(this.maxPolarAngle, this._spherical.phi));
    this._spherical.makeSafe();
    this._spherical.radius *= this._scale;
    this._spherical.radius = Math.max(this.minDistance, Math.min(this.maxDistance, this._spherical.radius));
    offset.setFromSpherical(this._spherical);
    this.camera.position.copy(this.target).add(offset);
    this.camera.lookAt(this.target);
    if (this.enableDamping) {
      this._sphericalDelta.theta *= (1 - this.dampingFactor);
      this._sphericalDelta.phi *= (1 - this.dampingFactor);
    } else {
      this._sphericalDelta.set(0, 0, 0);
    }
    this._scale = 1;
  }
}
