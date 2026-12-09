import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, type Object3D } from 'three';
import type { V3 } from '../../core/entities';

/**
 * Simple procedural props for the prologue: the clay figure, Eden's fruit trees,
 * animals and the garden gate. Built from primitives like the rest of the world.
 */

const smooth = (a: number, b: number, t: number): number => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

function mat(color: number, roughness = 0.9): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness });
}

/** Frees every geometry and material under `root`. */
export function disposeTree(root: Object3D): void {
  root.traverse((o) => {
    const m = o as Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      const material = m.material;
      if (Array.isArray(material)) material.forEach((x) => x.dispose());
      else material.dispose();
    }
  });
}

/**
 * A lump of clay that becomes a man as `progress` goes 0 -> 1: the lump shrinks
 * while a torso rises, then the head, then arms and legs draw out.
 */
export class ClayFigure {
  readonly root = new Group();
  private readonly lump: Mesh;
  private readonly torso: Mesh;
  private readonly head: Mesh;
  private readonly limbs: Mesh[] = [];

  constructor(at: V3) {
    const clay = mat(0x9c5a32, 0.95);
    this.root.position.set(at.x, at.y, at.z);
    this.lump = new Mesh(new SphereGeometry(0.9, 24, 16), clay);
    this.torso = new Mesh(new BoxGeometry(0.55, 0.75, 0.3), clay);
    this.head = new Mesh(new SphereGeometry(0.2, 18, 12), clay);
    const arm = new BoxGeometry(0.14, 0.7, 0.14);
    const leg = new BoxGeometry(0.18, 0.85, 0.18);
    for (const [g, x, y] of [
      [arm, -0.37, 1.25],
      [arm, 0.37, 1.25],
      [leg, -0.14, 0.43],
      [leg, 0.14, 0.43],
    ] as const) {
      const m = new Mesh(g, clay);
      m.position.set(x, y, 0);
      this.limbs.push(m);
    }
    this.root.add(this.lump, this.torso, this.head, ...this.limbs);
    this.set(0);
  }

  /** 0 = shapeless lump, 1 = a finished man standing on the potter's ground. */
  set(progress: number): void {
    const p = Math.min(1, Math.max(0, progress));
    const lumpScale = 1 - 0.85 * smooth(0.1, 0.8, p);
    this.lump.scale.set(lumpScale, lumpScale * (1 - 0.4 * p), lumpScale);
    this.lump.position.y = 0.5 * lumpScale * (1 - 0.4 * p);
    this.lump.visible = lumpScale > 0.16;

    const t = smooth(0.15, 0.45, p);
    const l = smooth(0.6, 0.95, p);
    // The torso grows out of the lump, then the legs lift it to full height.
    const hip = 0.45 * lumpScale + 0.86 * l;
    this.torso.scale.set(Math.max(0.01, t), Math.max(0.01, t), Math.max(0.01, t));
    this.torso.position.y = hip + 0.375 * t;
    this.torso.visible = t > 0.01;

    const h = smooth(0.4, 0.65, p);
    this.head.scale.setScalar(Math.max(0.01, h));
    this.head.position.y = hip + 0.75 * t + 0.2 * h;
    this.head.visible = h > 0.01;

    for (const m of this.limbs) {
      m.scale.set(Math.max(0.01, l), Math.max(0.01, l), Math.max(0.01, l));
      m.visible = l > 0.01;
    }
    // Arms hang from the shoulders wherever the torso is.
    this.limbs[0].position.y = this.limbs[1].position.y = hip + 0.75 * t - 0.35 * l;
  }

  /** Small squash while the player is working the clay. */
  wobble(amount: number, time: number): void {
    const s = 1 + amount * 0.06 * Math.sin(time * 18);
    this.root.scale.set(s, 1 / s, s);
  }
}

export interface FruitDef {
  id: string;
  name: string;
  fruit: number;
  leaves: number;
}

export const FRUITS: readonly FruitDef[] = [
  { id: 'fig', name: 'Fig tree', fruit: 0x5b2a4a, leaves: 0x3f7a2a },
  { id: 'pomegranate', name: 'Pomegranate tree', fruit: 0xc0242c, leaves: 0x2f6a2a },
  { id: 'olive', name: 'Olive tree', fruit: 0x55602a, leaves: 0x7a8a5a },
  { id: 'date', name: 'Date palm', fruit: 0xb5651d, leaves: 0x4f8a3a },
  { id: 'apple', name: 'Apple tree', fruit: 0xd62e2e, leaves: 0x3a8a2f },
];

export interface AnimalDef {
  id: string;
  name: string;
  color: number;
  /** Body length, height (metres). */
  size: [number, number];
}

export const ANIMALS: readonly AnimalDef[] = [
  { id: 'lamb', name: 'Lamb', color: 0xf2efe6, size: [0.9, 0.6] },
  { id: 'lion', name: 'Lion', color: 0xc89a4a, size: [1.6, 0.9] },
  { id: 'ox', name: 'Ox', color: 0x6b4a2f, size: [2.0, 1.2] },
  { id: 'deer', name: 'Deer', color: 0x9a6a3a, size: [1.3, 1.0] },
  { id: 'dove', name: 'Doves', color: 0xffffff, size: [0.3, 0.25] },
];

/** A fruit tree; its fruit meshes can be picked one at a time. */
export class FruitTree {
  readonly root = new Group();
  private readonly fruits: Mesh[] = [];

  constructor(
    readonly def: FruitDef,
    readonly at: V3,
  ) {
    this.root.position.set(at.x, at.y, at.z);
    const trunk = new Mesh(new CylinderGeometry(0.14, 0.22, 2.2, 8), mat(0x6b4a2f));
    trunk.position.y = 1.1;
    const crown = new Mesh(new SphereGeometry(1.4, 14, 10), mat(def.leaves));
    crown.position.y = 2.8;
    crown.scale.y = 0.8;
    this.root.add(trunk, crown);
    const fruitGeo = new SphereGeometry(0.13, 10, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const f = new Mesh(fruitGeo, mat(def.fruit, 0.5));
      f.position.set(Math.sin(a) * 1.25, 2.3 + (i % 3) * 0.35, Math.cos(a) * 1.25);
      this.fruits.push(f);
      this.root.add(f);
    }
  }

  /** Removes one fruit; false when the tree is bare. */
  pick(): boolean {
    const f = this.fruits.pop();
    if (!f) return false;
    this.root.remove(f);
    return true;
  }
}

/** A box-built animal that ambles in a small circle around its home spot. */
export class Animal {
  readonly root = new Group();
  private t = Math.random() * 10;

  constructor(
    readonly def: AnimalDef,
    private readonly home: V3,
  ) {
    const [len, h] = def.size;
    const m = mat(def.color);
    const body = new Mesh(new BoxGeometry(len * 0.35, h * 0.45, len), m);
    body.position.y = h * 0.6;
    const head = new Mesh(new BoxGeometry(len * 0.28, h * 0.32, len * 0.3), m);
    head.position.set(0, h * 0.85, len * 0.55);
    this.root.add(body, head);
    if (def.id === 'lion') {
      const mane = new Mesh(new SphereGeometry(h * 0.33, 10, 8), mat(0x7a4a1a));
      mane.position.copy(head.position);
      mane.position.z -= 0.05;
      this.root.add(mane);
    }
    if (def.id === 'ox' || def.id === 'deer') {
      const horn = new ConeGeometry(0.05, 0.35, 6);
      for (const x of [-0.15, 0.15]) {
        const c = new Mesh(horn, mat(0xe8e0d0));
        c.position.set(x, h * 1.1, len * 0.55);
        this.root.add(c);
      }
    }
    const legGeo = new BoxGeometry(len * 0.08, h * 0.45, len * 0.08);
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const leg = new Mesh(legGeo, m);
      leg.position.set(x * len * 0.12, h * 0.22, z * len * 0.35);
      this.root.add(leg);
    }
    if (def.id === 'dove') this.root.position.y = 3;
    this.update(0);
  }

  update(dt: number): void {
    this.t += dt * 0.25;
    const r = this.def.id === 'dove' ? 5 : 3;
    const x = this.home.x + Math.sin(this.t) * r;
    const z = this.home.z + Math.cos(this.t) * r;
    this.root.position.set(x, this.def.id === 'dove' ? this.home.y + 3 + Math.sin(this.t * 6) * 0.3 : this.home.y, z);
    this.root.rotation.y = this.t + Math.PI / 2;
  }
}

/** The garden gate: two posts and a door that swings open. */
export class GardenGate {
  readonly root = new Group();
  private readonly hinge = new Group();
  private open = 0;
  opening = false;

  constructor(
    readonly at: V3,
    heading: number,
  ) {
    const wood = mat(0x8a6a3a);
    const stone = mat(0xd8cca8);
    this.root.position.set(at.x, at.y, at.z);
    this.root.rotation.y = heading;
    for (const x of [-1.6, 1.6]) {
      const post = new Mesh(new BoxGeometry(0.5, 3, 0.5), stone);
      post.position.set(x, 1.5, 0);
      this.root.add(post);
    }
    const lintel = new Mesh(new BoxGeometry(3.8, 0.4, 0.6), stone);
    lintel.position.y = 3.1;
    const door = new Mesh(new BoxGeometry(2.7, 2.6, 0.15), wood);
    door.position.set(1.35, 1.3, 0);
    this.hinge.position.set(-1.35, 0, 0);
    this.hinge.add(door);
    this.root.add(lintel, this.hinge);
  }

  update(dt: number): void {
    if (!this.opening) return;
    this.open = Math.min(1, this.open + dt * 0.8);
    this.hinge.rotation.y = -this.open * (Math.PI / 2);
  }

  get isOpen(): boolean {
    return this.open >= 1;
  }
}
