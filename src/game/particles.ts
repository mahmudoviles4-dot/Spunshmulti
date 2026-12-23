import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale0: number;
  gravity: number;
  spinX: number;
  spinY: number;
  active: boolean;
}

const POOL_SIZE = 140;

export class ParticleSystem {
  public readonly group = new THREE.Group();
  private pool: Particle[] = [];
  private cursor = 0;

  constructor() {
    const geo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    for (let i = 0; i < POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.pool.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale0: 1,
        gravity: 12,
        spinX: 0,
        spinY: 0,
        active: false,
      });
    }
  }

  public burst(
    x: number,
    y: number,
    z: number,
    color: string,
    count = 14,
    speed = 7,
    gravity = 14,
    scale = 1,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.pool[this.cursor];
      this.cursor = (this.cursor + 1) % POOL_SIZE;
      const a = Math.random() * Math.PI * 2;
      const elev = Math.random() * 0.9 + 0.2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      p.active = true;
      p.life = 0.45 + Math.random() * 0.45;
      p.maxLife = p.life;
      p.scale0 = scale * (0.6 + Math.random() * 0.8);
      p.gravity = gravity;
      p.vx = Math.cos(a) * spd;
      p.vy = elev * spd * 1.15;
      p.vz = Math.sin(a) * spd;
      p.spinX = (Math.random() - 0.5) * 10;
      p.spinY = (Math.random() - 0.5) * 10;
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(p.scale0);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.set(color);
      mat.opacity = 1;
      p.mesh.visible = true;
    }
  }

  public confetti(x: number, y: number, z: number, count = 36): void {
    const colors = ['#FF5A5F', '#FFB703', '#00B4D8', '#2EC4B6', '#A855F7', '#FDE047'];
    for (let i = 0; i < count; i++) {
      this.burst(x, y, z, colors[i % colors.length], 1, 9.5, 6.5, 0.95);
    }
  }

  public update(dt: number): void {
    for (let i = 0; i < POOL_SIZE; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.spinX * dt;
      p.mesh.rotation.y += p.spinY * dt;
      const ratio = p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scale0 * ratio);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, ratio * 1.4);
    }
  }

  public dispose(): void {
    const geo = this.pool[0]?.mesh.geometry;
    geo?.dispose();
    for (const p of this.pool) {
      (p.mesh.material as THREE.Material).dispose();
    }
    this.pool = [];
  }
}
