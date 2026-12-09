import { AnimationMixer, Box3, Group, LoopOnce, Vector3, type AnimationAction, type AnimationClip, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * Rideable animals drawn with real animated models instead of car boxes.
 * Models: Quaternius "Ultimate Animated Animals" (CC0), trimmed to Idle/Walk/Gallop/Death.
 * Stored as single-file glTF named .json (buffer embedded) so static hosts that refuse .glb still serve them.
 * See public/models/animals/LICENSE-Quaternius.txt.
 */
export type AnimalKind = 'horse' | 'donkey';

export const ANIMAL_KINDS: readonly AnimalKind[] = ['horse', 'donkey'];

export function isAnimalKind(id: string): id is AnimalKind {
  return id === 'horse' || id === 'donkey';
}

interface Template {
  scene: Object3D;
  clips: AnimationClip[];
  /** Model-space length along +Z, min Y, and Z centre, measured once in the bind pose. */
  length: number;
  minY: number;
  centerZ: number;
}

export type AnimalClip = 'Idle' | 'Walk' | 'Gallop' | 'Death';

/** One animal on screen: a cloned skinned model plus its mixer. */
export class AnimalInstance {
  readonly root: Group;
  readonly mixer: AnimationMixer;
  private readonly actions = new Map<AnimalClip, AnimationAction>();
  private current: AnimalClip | null = null;

  constructor(root: Group, inner: Object3D, clips: AnimationClip[]) {
    this.root = root;
    this.mixer = new AnimationMixer(inner);
    for (const clip of clips) {
      const action = this.mixer.clipAction(clip);
      if (clip.name === 'Death') {
        action.setLoop(LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      this.actions.set(clip.name as AnimalClip, action);
    }
  }

  play(name: AnimalClip, timeScale = 1): void {
    const next = this.actions.get(name);
    if (!next) return;
    next.timeScale = timeScale;
    if (this.current === name) return;
    const prev = this.current ? this.actions.get(this.current) : undefined;
    next.reset().play();
    if (prev) next.crossFadeFrom(prev, name === 'Death' ? 0.15 : 0.25, false);
    this.current = name;
  }
}

const templates = new Map<AnimalKind, Template>();
let loading: Promise<void> | null = null;

/** Starts loading both models once; safe to call repeatedly. Failures leave the box fallback. */
export function loadAnimalModels(): Promise<void> {
  if (loading) return loading;
  const base = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');
  const loader = new GLTFLoader();
  loading = Promise.all(
    ANIMAL_KINDS.map(async (kind) => {
      try {
        const gltf = await loader.loadAsync(`${base}models/animals/${kind}.json`);
        const scene = gltf.scene;
        scene.traverse((o) => {
          o.castShadow = true;
          o.receiveShadow = false;
          o.frustumCulled = false;
        });
        scene.updateMatrixWorld(true);
        const box = new Box3().setFromObject(scene);
        const size = box.getSize(new Vector3());
        templates.set(kind, {
          scene,
          clips: gltf.animations,
          length: size.z,
          minY: box.min.y,
          centerZ: (box.min.z + box.max.z) / 2,
        });
      } catch (err) {
        console.warn(`[animals] could not load ${kind} model, using boxes`, err);
      }
    }),
  ).then(() => undefined);
  return loading;
}

export function animalModelReady(kind: AnimalKind): boolean {
  return templates.has(kind);
}

/**
 * Builds a new animal sized so its body is `length` metres long, standing on y=0, facing +Z,
 * centred on the origin (the same local frame as a car).
 */
export function createAnimal(kind: AnimalKind, length: number): AnimalInstance | null {
  const t = templates.get(kind);
  if (!t) return null;
  const inner = cloneSkinned(t.scene);
  const s = length / t.length;
  inner.scale.setScalar(s);
  inner.position.set(0, -t.minY * s, -t.centerZ * s);
  const root = new Group();
  root.name = `animal:${kind}`;
  root.add(inner);
  return new AnimalInstance(root, inner, t.clips);
}
