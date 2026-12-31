// Verlet cloth. A flag is a grid of points joined by threads: each step the points keep
// their speed, feel gravity and gusts, and then every thread is pulled back to length.
import * as THREE from 'three';

export class Cloth {
  constructor(w, h, nx = 14, ny = 8, seed = 0) {
    Object.assign(this, { nx, ny, seed, dx: w / nx, dy: h / ny, t: seed * 9, left: 0 });
    this.geometry = new THREE.PlaneGeometry(w, h, nx, ny).translate(w / 2, 0, 0); // x = 0 is the pole
    this.p = this.geometry.attributes.position.array; this.old = this.p.slice(); this.rest = this.p.slice();
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(w / 2, 0, 0), Math.hypot(w, h));
    for (let i = 0; i < 90; i++) this.step(1 / 60, 1);
    this.finish();
  }

  step(dt, wind) {
    const { p, old, rest, nx, ny, dx, dy } = this, W = nx + 1; this.t += dt;
    const t = this.t, gust = wind * (15 + 7 * Math.sin(t * 0.7 + this.seed) + 4 * Math.sin(t * 1.9 + this.seed * 2));
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const k = (j * W + i) * 3; if (i === 0) continue;
      const fx = gust, fy = -6, fz = Math.sin(t * 5.2 - i * 0.62 + j * 0.25 + this.seed) * 15 * wind + Math.sin(t * 2.3 + j * 0.5) * 6;
      for (let a = 0; a < 3; a++) { const v = (p[k + a] - old[k + a]) * 0.965; old[k + a] = p[k + a]; p[k + a] += v + (a === 0 ? fx : a === 1 ? fy : fz) * dt * dt; }
    }
    const tie = (a, b, len, fixed) => {
      const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.hypot(x, y, z) || 1e-6, f = (d - len) / d;
      if (fixed) { p[b] -= x * f; p[b + 1] -= y * f; p[b + 2] -= z * f; return; }
      p[a] += x * f * 0.5; p[a + 1] += y * f * 0.5; p[a + 2] += z * f * 0.5; p[b] -= x * f * 0.5; p[b + 1] -= y * f * 0.5; p[b + 2] -= z * f * 0.5;
    };
    for (let n = 0; n < 4; n++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const k = (j * W + i) * 3;
      if (i < nx) tie(k, k + 3, dx, i === 0);
      if (j < ny && i > 0) tie(k, k + W * 3, dy, false);
    }
    for (let j = 0; j <= ny; j++) { const k = j * W * 3; p[k] = rest[k]; p[k + 1] = rest[k + 1]; p[k + 2] = rest[k + 2]; }
  }

  finish() { this.geometry.attributes.position.needsUpdate = true; this.geometry.computeVertexNormals(); }

  update(dt, wind) { // fixed steps, so the cloth behaves the same at any frame rate
    this.left = Math.min(this.left + dt, 0.05); let ran = false;
    while (this.left >= 1 / 60) { this.step(1 / 60, wind); this.left -= 1 / 60; ran = true; }
    if (ran) this.finish();
  }
}
