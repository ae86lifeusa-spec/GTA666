import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import type { Collider } from '@dimforge/rapier3d-compat';
import { Config } from '../core/Config';
import type { Game } from '../core/Game';
import { Groups } from '../physics/Physics';

/** The Red Sea crossing runs east across the bay from Goshen (mainland) to the Shore (island). */
export const RED_SEA = {
  /** Corridor centre line (world z). Clear of the causeway (z 0) and South Point Bridge (z 600). */
  z: -600,
  /** Corridor ends: a little onto each shore so the path meets dry land. */
  x0: Config.world.mainland.x1 - 10,
  x1: Config.world.island.x0 + 10,
  /** Half width of the dry path. */
  halfWidth: 9,
  /** Height of the walls of water above the sea surface. */
  wallHeight: 14,
};

/**
 * The parted sea: a dry sand path across the bay with a wall of water on each side.
 * Built when Moses raises the staff, torn down when the water closes. The path is a
 * static collider at ground height so riders and chariots cross on it; once removed,
 * anything still on it drops to the seabed.
 */
export class PartedSea {
  private readonly root = new Group();
  private floor: Collider | null = null;
  private readonly materials: MeshStandardMaterial[] = [];

  constructor(private readonly game: Game) {}

  open(): void {
    if (this.floor) return;
    const s = RED_SEA;
    const length = s.x1 - s.x0;
    const cx = (s.x0 + s.x1) / 2;
    const seabed = Config.world.seabedDepth;

    const sand = new MeshStandardMaterial({ color: 0xc9b48a, roughness: 1 });
    const water = new MeshStandardMaterial({ color: 0x1f6a8a, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.82 });
    this.materials.push(sand, water);

    // Dry path: from the seabed up to ground level, so it covers the water surface.
    const pathHeight = -seabed;
    const path = new Mesh(new BoxGeometry(length, pathHeight, s.halfWidth * 2), sand);
    path.position.set(cx, seabed / 2 - 0.02, s.z);
    path.receiveShadow = true;
    this.root.add(path);

    // Walls of water on both sides.
    const wallH = s.wallHeight - seabed;
    for (const side of [-1, 1]) {
      const wall = new Mesh(new BoxGeometry(length - 20, wallH, 6), water);
      wall.position.set(cx, seabed + wallH / 2, s.z + side * (s.halfWidth + 3));
      this.root.add(wall);
    }
    this.game.scene.add(this.root);

    this.floor = this.game.physics.addStaticCuboid(
      { x: cx, y: -0.5, z: s.z },
      { x: length / 2, y: 0.5, z: s.halfWidth },
      { groups: Groups.STATIC },
    );
  }

  close(): void {
    if (this.floor) {
      this.game.physics.removeCollider(this.floor);
      this.floor = null;
    }
    this.game.scene.remove(this.root);
    for (const child of this.root.children) (child as Mesh).geometry.dispose();
    this.root.clear();
    for (const m of this.materials) m.dispose();
    this.materials.length = 0;
  }

  get isOpen(): boolean {
    return this.floor !== null;
  }
}
