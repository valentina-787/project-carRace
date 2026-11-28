import * as THREE from "three";
import { makeValeriaStatue } from "./valeria-statue.js";

const SEED = 4391;
let SCALE = 1;
let GRASS_Y = 0.5;

const SIZES = {
  tree: [0.5, 0.8],
  rock: [0.35, 0.8],
  hay: 0.45,
  sign: 0.6,
  windmill: 0.8,
  lighthouse: 0.6,
};
const pickSize = (range, random) => range[0] + random() * (range[1] - range[0]);

const TREES = [
  "Prop_Decorative_Tree_Elm_1",
  "Prop_Decorative_Tree_Elm_2",
  "Prop_Decorative_Tree_Elm_3",
  "Prop_Decorative_Tree_Elm_4",
  "Prop_Decorative_Tree_Elm_5",
  "Prop_Decorative_Tree_Elm_6",
  "Prop_Decorative_Tree_Elm_7",
  "Prop_Decorative_Tree_Cedar_1",
  "Prop_Decorative_Tree_Cedar_2",
  "Prop_Decorative_Tree_Cedar_3",
];
const ROCKS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `Prop_Decorative_Rock_${n}`);
const HAY = [
  "Prop_Decorative_Hay_Bale_Barrel",
  "Prop_Decorative_Hay_Bale_Box",
  "Prop_Decorative_Hay_Pile",
  "Prop_Decorative_Hay_Pile_Pitchfork",
  "Prop_Decorative_Hay_Pitchfork",
];

export const SCENERY_MODELS = [
  ...TREES,
  ...ROCKS,
  ...HAY,
  "Prop_Decorative_Fence_Post",
  "Prop_Decorative_Fence_Railing",
  "Prop_Decorative_Fence_Gate_1",
  "Prop_Decorative_Windmill_Building_1",
  "Prop_Decorative_Windmill_Building_2",
  "Prop_Decorative_Windmill",
  "Prop_Decorative_Lighthouse",
  "Terrain_Water_Flat_Circle",
  "Prop_Track_Sign_On_Curve",
  "Prop_Track_Sign_Upcoming_Curve_90",
  "Prop_Track_Sign_Upcoming_Esse",
];

export function buildScenery(models, layout, ground) {
  SCALE = ground.scale;
  GRASS_Y = 0.5 * SCALE;
  const random = makeRandom(SEED);
  const free = new Set(ground.freeCells.map((c) => `${c.x},${c.z}`));
  const taken = new Set();
  const spots = {};
  const spinners = [];
  const group = new THREE.Group();
  group.name = "scenery";

  const isFree = (x, z) => free.has(`${x},${z}`) && !taken.has(`${x},${z}`);
  const take = (x, z, size = 1) => {
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) taken.add(`${x + i},${z + j}`);
    }
  };
  const areaFree = (x, z, size) => {
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) if (!isFree(x + i, z + j)) return false;
    }
    return true;
  };
  const add = (model, x, z, angle = 0, scale = 1, mirror = false, lift = 0) => {
    if (!spots[model]) spots[model] = [];
    spots[model].push({ x, z, angle, scale, mirror, lift });
  };

  const distanceToTrack = (x, z) => {
    let best = Infinity;
    for (const p of layout.centerline) {
      best = Math.min(best, Math.hypot(p.x - x * SCALE, p.z - z * SCALE));
    }
    return best / SCALE;
  };

  addCurveDressing(layout, isFree, take, add, random);
  addFence(ground.bounds, add);
  addLandmarks(
    models,
    ground,
    areaFree,
    take,
    distanceToTrack,
    group,
    spinners,
    add,
    random,
  );
  addValeriaStatue(take, group);
  addNature(ground, isFree, take, distanceToTrack, add, random);

  group.add(makeInstances(models, spots));

  const update = (deltaTime) => {
    spinners.forEach((blades) => {
      blades.rotation.x += deltaTime * 0.8;
    });
  };

  return { group, update };
}

// warning signs before each corner
function addCurveDressing(layout, isFree, take, add, random) {
  layout.placements.forEach((piece) => {
    const { from, to } = piece;
    const isEsse = piece.model.includes("Esse");
    if (!piece.turn && !isEsse) return;

    const forward = directionOf(from.dir);
    const right = directionOf((from.dir + 1) % 4);
    const halfWidth = from.width === 2 ? 2 : 1.5;

    const signX = Math.round(from.x - forward.x * 2 + right.x * halfWidth);
    const signZ = Math.round(from.z - forward.z * 2 + right.z * halfWidth);
    if (isFree(signX, signZ)) {
      take(signX, signZ);
      const model = isEsse
        ? "Prop_Track_Sign_Upcoming_Esse"
        : "Prop_Track_Sign_Upcoming_Curve_90";
      add(
        model,
        signX,
        signZ,
        angleFacing(-forward.x, -forward.z),
        SIZES.sign,
        piece.turn === "right",
      );
    }

    if (!piece.turn) return;

    // where the entry and exit lines would cross, then out past the road
    const exit = directionOf(to.dir);
    const reach = (to.x - from.x) * forward.x + (to.z - from.z) * forward.z;
    const corner = {
      x: from.x + forward.x * reach,
      z: from.z + forward.z * reach,
    };
    const out = halfWidth + 0.5;
    const base = {
      x: corner.x + (forward.x - exit.x) * out,
      z: corner.z + (forward.z - exit.z) * out,
    };

    [0, 1, -1].forEach((offset, i) => {
      const x = Math.round(base.x + (forward.x + exit.x) * offset * 0.7);
      const z = Math.round(base.z + (forward.z + exit.z) * offset * 0.7);
      if (!isFree(x, z)) return;

      take(x, z);
      const facing = angleFacing(corner.x - x, corner.z - z);
      if (i === 0) {
        add("Prop_Track_Sign_On_Curve", x, z, facing, SIZES.sign);
      } else {
        add(
          HAY[Math.floor(random() * 2)],
          x,
          z,
          facing + random() * 0.6,
          SIZES.hay,
        );
      }
    });
  });
}

// wooden fence all the way around the edge of the grass
function addFence(bounds, add) {
  const left = bounds.minX - 0.5;
  const right = bounds.maxX + 0.5;
  const top = bounds.minZ - 0.5;
  const bottom = bounds.maxZ + 0.5;
  const sides = [
    { x: left, z: top, dx: 1, dz: 0, length: right - left },
    { x: right, z: top, dx: 0, dz: 1, length: bottom - top },
    { x: right, z: bottom, dx: -1, dz: 0, length: right - left },
    { x: left, z: bottom, dx: 0, dz: -1, length: bottom - top },
  ];

  sides.forEach(({ x, z, dx, dz, length }, side) => {
    const angle = angleFacing(dx, dz);

    for (let i = 0; i < length; i++) {
      const cx = x + dx * (i + 0.5);
      const cz = z + dz * (i + 0.5);
      const isGate = side === 2 && i === Math.floor(length / 2);

      add("Prop_Decorative_Fence_Post", cx, cz, angle);
      add(
        isGate
          ? "Prop_Decorative_Fence_Gate_1"
          : "Prop_Decorative_Fence_Railing",
        cx,
        cz,
        angle,
      );
    }
  });
}

function addLandmarks(
  models,
  ground,
  areaFree,
  take,
  distanceToTrack,
  group,
  spinners,
  add,
  random,
) {
  const { minX, maxX, minZ, maxZ } = ground.bounds;

  const findSpot = (size, minDistance, maxDistance) => {
    for (let tries = 0; tries < 400; tries++) {
      const x = Math.floor(minX + 2 + random() * (maxX - minX - size - 4));
      const z = Math.floor(minZ + 2 + random() * (maxZ - minZ - size - 4));
      const distance = distanceToTrack(x + size / 2, z + size / 2);
      if (distance < minDistance || distance > maxDistance) continue;
      if (!areaFree(x, z, size)) continue;
      take(x, z, size);
      return { x: x + (size - 1) / 2, z: z + (size - 1) / 2 };
    }
    return null;
  };

  [
    "Prop_Decorative_Windmill_Building_1",
    "Prop_Decorative_Windmill_Building_2",
  ].forEach((name, i) => {
    const spot = findSpot(4, 5, 12);
    if (!spot || !models[name] || !models.Prop_Decorative_Windmill) return;

    const angle = random() * Math.PI * 2;
    add(name, spot.x, spot.z, angle, SIZES.windmill);

    const hubHeight = i === 0 ? 4.6 : 5.6;
    const holder = new THREE.Group();
    holder.position.set(spot.x * SCALE, GRASS_Y, spot.z * SCALE);
    holder.rotation.y = angle;
    holder.scale.setScalar(SCALE * SIZES.windmill);

    const blades = models.Prop_Decorative_Windmill.clone();
    blades.position.set(1.65, hubHeight, 0);
    holder.add(blades);
    group.add(holder);
    spinners.push(blades);

    for (let j = 0; j < 4; j++) {
      const hay = HAY[Math.floor(random() * HAY.length)];
      add(
        hay,
        spot.x + 2.2 * Math.cos(j * 1.7),
        spot.z + 2.2 * Math.sin(j * 1.7),
        random() * 6,
        SIZES.hay,
      );
    }
  });

  const pond = findSpot(8, 6, 20);
  if (pond) {
    add("Terrain_Water_Flat_Circle", pond.x, pond.z, 0, 0.25, false, 0.05);
    add(
      "Prop_Decorative_Lighthouse",
      pond.x + 4.5,
      pond.z - 3,
      random() * 6,
      SIZES.lighthouse,
    );
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const rock = ROCKS[Math.floor(random() * ROCKS.length)];
      add(
        rock,
        pond.x + Math.cos(angle) * 3.9,
        pond.z + Math.sin(angle) * 3.9,
        random() * 6,
        pickSize(SIZES.rock, random),
      );
    }
  }
}

// monument on the driver's right of the finish banner.
// cars climb the last hill heading +z, so the face points back at them.
function addValeriaStatue(take, group) {
  for (let x = -6; x <= -1; x++) {
    for (let z = -7; z <= -1; z++) take(x, z);
  }

  const statue = makeValeriaStatue();
  statue.position.set(-15, GRASS_Y, -16);
  statue.rotation.y = Math.PI - 0.45;
  statue.scale.setScalar(0.8);
  group.add(statue);
}

// trees and rocks everywhere else
function addNature(ground, isFree, take, distanceToTrack, add, random) {
  ground.freeCells.forEach(({ x, z }) => {
    if (!isFree(x, z)) return;

    const distance = distanceToTrack(x, z);
    if (distance < 3) return;

    const chance = Math.min(0.4, 0.015 + (distance - 3) * 0.03);
    const roll = random();

    if (roll < chance) {
      take(x, z);
      const tree = TREES[Math.floor(random() * TREES.length)];
      add(
        tree,
        x + (random() - 0.5) * 0.5,
        z + (random() - 0.5) * 0.5,
        random() * 6,
        pickSize(SIZES.tree, random),
      );
    } else if (roll < chance + 0.04) {
      take(x, z);
      const rock = ROCKS[Math.floor(random() * ROCKS.length)];
      add(
        rock,
        x + (random() - 0.5) * 0.6,
        z + (random() - 0.5) * 0.6,
        random() * 6,
        pickSize(SIZES.rock, random),
      );
    }
  });
}

function angleFacing(dirX, dirZ) {
  return Math.atan2(-dirZ, dirX);
}

function directionOf(dir) {
  return [
    { x: 0, z: -1 },
    { x: 1, z: 0 },
    { x: 0, z: 1 },
    { x: -1, z: 0 },
  ][dir];
}

function makeInstances(models, spots) {
  const group = new THREE.Group();
  const placement = new THREE.Matrix4();
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  Object.entries(spots).forEach(([name, list]) => {
    const model = models[name];
    if (!model) return;

    model.updateMatrixWorld(true);
    model.traverse((node) => {
      if (!node.isMesh) return;

      const instances = new THREE.InstancedMesh(
        node.geometry,
        node.material,
        list.length,
      );
      instances.castShadow = true;
      instances.receiveShadow = true;

      list.forEach((spot, i) => {
        position.set(spot.x * SCALE, GRASS_Y + spot.lift, spot.z * SCALE);
        rotation.setFromAxisAngle(up, spot.angle);
        const size = spot.scale * SCALE;
        scale.set(size, size, spot.mirror ? -size : size);
        placement.compose(position, rotation, scale);
        matrix.multiplyMatrices(placement, node.matrixWorld);
        instances.setMatrixAt(i, matrix);
      });

      instances.computeBoundingSphere();
      group.add(instances);
    });
  });

  return group;
}

function makeRandom(seed) {
  let state = seed;

  return function () {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
