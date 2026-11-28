import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { buildScenery, SCENERY_MODELS } from "./scenery.js";

export const TRACK_SCALE = 5;

const GRASS_MODEL = "Terrain_Grass_Flat_1x1";
export const GRASS_Y = 0.5;
const GROUND_MARGIN = 14;
const BASE_Y = -0.4;

// 0 = north (-z), 1 = east (+x), 2 = south (+z), 3 = west (-x)
export const DIRECTIONS = [
  { x: 0, z: -1 },
  { x: 1, z: 0 },
  { x: 0, z: 1 },
  { x: -1, z: 0 },
];
const [N, E, S, W] = [0, 1, 2, 3];

const START = { x: 0, z: -3.5, dir: S, level: 0, width: 2 };

const lane = (width) => (width === 2 ? 0.5 : 0);
const port = (x, z, dir, level, width) => ({ x, z, dir, level, width });

const straight = (width) => [
  port(0.5, lane(width), E, 0, width),
  port(-0.5, lane(width), W, 0, width),
];
const incline = (width, length, height) => [
  port(0.5, lane(width), E, 0, width),
  port(0.5 - length, lane(width), W, height, width),
];
const curveSingle = (size, height = 0) => [
  port(0.5, 0, E, 0, 1),
  port(2 - size, 1.5 - size, N, height, 1),
];
const curveDouble = (size, height = 0) => [
  port(0.5, 0.5, E, 0, 2),
  port(2.5 - size, 2.5 - size, N, height, 2),
];
const curveWidening = (size) => [
  port(0.5, 0, E, 0, 1),
  port(1.5 - size, 1.5 - size, N, 0, 2),
];

const PIECES = {};
for (const style of ["Standard", "Striped"]) {
  PIECES[`Track_${style}_Straight_Single`] = straight(1);
  PIECES[`Track_${style}_Straight_Double`] = straight(2);
  PIECES[`Track_${style}_Finish_Line_Single_Checkered`] = straight(1);
  PIECES[`Track_${style}_Finish_Line_Double_Checkered`] = straight(2);
  PIECES[`Track_${style}_Incline_Single`] = incline(1, 3, 1);
  PIECES[`Track_${style}_Incline_Double`] = incline(2, 3, 1);
  PIECES[`Track_${style}_Esse_Single`] = [
    port(0.5, 0, E, 0, 1),
    port(-2.5, -1, W, 0, 1),
  ];
  PIECES[`Track_${style}_Esse_Double`] = [
    port(0.5, 0.5, E, 0, 2),
    port(-2.5, -0.5, W, 0, 2),
  ];
  PIECES[`Track_${style}_Straight_Widening`] = [
    port(0.5, 0, E, 0, 1),
    port(-2.5, -0.5, W, 0, 2),
  ];
  for (const size of [3, 4, 5]) {
    PIECES[`Track_${style}_Curve_Single_${size}x${size}`] = curveSingle(size);
    PIECES[`Track_${style}_Curve_Widening_${size}x${size + 1}`] =
      curveWidening(size);
  }
  for (const size of [4, 5]) {
    PIECES[`Track_${style}_Curve_Double_${size}x${size}`] = curveDouble(size);
  }
  for (const height of [1, 2, 3]) {
    PIECES[`Track_Cliff_Incline_${style}_${height}_Tall_Single`] = incline(
      1,
      2 * height + 2,
      height,
    );
    PIECES[`Track_Cliff_Incline_${style}_${height}_Tall_Double`] = incline(
      2,
      2 * height + 2,
      height,
    );
  }
  for (const size of [4, 5, 6]) {
    PIECES[`Track_Cliff_Curve_${style}_Single_${size}x${size}`] = curveSingle(
      size,
      size - 3,
    );
  }
  for (const size of [5, 6]) {
    PIECES[`Track_Cliff_Curve_${style}_Double_${size}x${size}`] = curveDouble(
      size,
      size - 4,
    );
  }
}
PIECES.Track_Striped_End_Straight_Single = straight(1);
PIECES.Track_Striped_End_Straight_Double = straight(2);

const TRACK_LAYOUT = [
  {
    piece: "Track_Striped_Finish_Line_Double_Checkered",
    props: [
      { model: "Prop_Track_Banner_Finish_Line_Double_Checkered", x: 0, z: 0 },
    ],
  },
  { piece: "Track_Standard_Straight_Double", count: 2 },
  {
    piece: "Track_Standard_Straight_Double",
    props: [{ model: "Prop_Track_Arch_1x4", x: 0, z: 0 }],
  },
  { piece: "Track_Standard_Straight_Double", count: 3 },
  { piece: "Track_Striped_Curve_Double_5x5", turn: "right" },
  { piece: "Track_Standard_Straight_Double", count: 2 },
  { piece: "Track_Striped_Straight_Widening" },
  {
    piece: "Track_Standard_Straight_Single",
    props: [
      { model: "Prop_Track_Bump_Small_Row", x: -0.2, z: 0 },
      { model: "Prop_Track_Bump_Small_Row", x: 0.2, z: 0 },
    ],
  },
  { piece: "Track_Standard_Straight_Single" },
  { piece: "Track_Standard_Incline_Single", climb: "up" },
  { piece: "Track_Standard_Incline_Single", climb: "down" },
  { piece: "Track_Standard_Straight_Single", count: 2 },
  { piece: "Track_Striped_Curve_Single_5x5", turn: "right" },
  { piece: "Track_Standard_Esse_Single" },
  { piece: "Track_Striped_Curve_Single_4x4", turn: "left" },
  { piece: "Track_Standard_Straight_Single", count: 2 },
  { piece: "Track_Cliff_Curve_Striped_Single_4x4", climb: "up", turn: "right" },
  { piece: "Track_Cliff_Incline_Striped_1_Tall_Single", climb: "down" },
  { piece: "Track_Standard_Straight_Single", count: 2 },
  { piece: "Track_Striped_Curve_Widening_5x6", turn: "right" },
  { piece: "Track_Standard_Straight_Double", count: 4 },
  { piece: "Track_Cliff_Incline_Striped_2_Tall_Double", climb: "up" },
  { piece: "Track_Cliff_Curve_Striped_Double_6x6", climb: "down" },
  { piece: "Track_Striped_Curve_Double_5x5", turn: "right" },
  { piece: "Track_Standard_Straight_Double" },
  {
    piece: "Track_Standard_Straight_Double",
    props: [
      { model: "Prop_Obstacle_Hammer_Housing_Double", x: 0, z: 0 },
      { model: "Prop_Obstacle_Hammer", x: 0, z: 0.5, swing: true },
    ],
  },
  { piece: "Track_Standard_Straight_Double", count: 2 },
  { piece: "Track_Striped_Curve_Double_5x5", turn: "right" },
  { piece: "Track_Standard_Straight_Double", count: 4 },
  { piece: "Track_Striped_Incline_Double", climb: "up" },
  { piece: "Track_Striped_Incline_Double", climb: "down" },
  { piece: "Track_Standard_Straight_Double" },
  {
    piece: "Track_Standard_Straight_Double",
    props: [
      { model: "Prop_Track_Ramp", x: 0, z: 0, scale: [1, 0.5, 1] },
      {
        model: "Prop_Track_Ramp_Speed_Boost",
        x: 0,
        z: 1,
        scale: [1, 0.5, 1],
        boost: true,
      },
    ],
  },
  { piece: "Track_Standard_Straight_Double", count: 4 },
];

export function loadTrack(ammo, scene, physicsWorld, onLoaded, mapId = "map1") {
  const layout = layoutTrack();

  const names = new Set([GRASS_MODEL, ...SCENERY_MODELS]);
  layout.placements.forEach((p) => {
    names.add(p.model);
    p.props.forEach((prop) => names.add(prop.model));
  });

  loadModels(mapId, [...names], (models) => {
    const track = new THREE.Group();
    track.name = "track";

    layout.placements.forEach((p) => {
      if (!models[p.model]) return;
      track.add(placeModel(models[p.model], p.x, p.z, p.rotation));

      p.props.forEach((prop) => {
        if (!models[prop.model] || prop.swing) return;
        const copy = placeModel(
          models[prop.model],
          prop.x,
          prop.z,
          prop.rotation,
        );
        if (prop.scale) copy.scale.set(...prop.scale);
        track.add(copy);
      });
    });

    track.scale.setScalar(TRACK_SCALE);
    scene.add(track);
    track.updateMatrixWorld(true);

    const ground = buildGround(models[GRASS_MODEL], track);
    scene.add(ground);

    addMeshCollider([track, ground], ammo, physicsWorld);
    addBasePlane(ammo, physicsWorld);

    const scenery = buildScenery(models, layout, ground.userData);
    scene.add(scenery.group);

    const hammers = addHammers(models, layout, scene, ammo, physicsWorld);
    layout.boosts = findBoosts(layout);

    const update = (deltaTime) => {
      scenery.update(deltaTime);
      hammers.update(deltaTime);
    };

    console.log(`Map ${mapId} loaded (${layout.placements.length} pieces)`);

    if (onLoaded) onLoaded(track, layout, update);
  });
}

function layoutTrack() {
  const placements = [];
  const centerline = [];
  let cursor = { ...START };

  TRACK_LAYOUT.forEach((entry) => {
    for (let i = 0; i < (entry.count || 1); i++) {
      const ports = PIECES[entry.piece];
      const order = pickOrder(ports, cursor, entry);

      if (!order) {
        console.warn(`${entry.piece} doesn't fit after the last piece`, cursor);
        return;
      }

      const [entryPort, exitPort] = order;
      const rotation = (cursor.dir - ((entryPort.dir + 2) % 4) + 8) % 4;
      const entryAt = rotatePoint(entryPort, rotation);
      const x = cursor.x - entryAt.x;
      const z = cursor.z - entryAt.z;
      const exitAt = rotatePoint(exitPort, rotation);

      const next = {
        x: x + exitAt.x,
        z: z + exitAt.z,
        dir: (exitPort.dir + rotation) % 4,
        level: exitPort.level,
        width: exitPort.width,
      };

      const reversed = order[0] === ports[1];
      const props = (entry.props || []).map((prop) => {
        const flip = prop.flip && reversed ? 2 : 0;
        const local = flip
          ? { x: -prop.x, z: 2 * lane(cursor.width) - prop.z }
          : prop;
        const at = rotatePoint(local, rotation);
        return {
          model: prop.model,
          x: x + at.x,
          z: z + at.z,
          rotation: (rotation + flip) % 4,
          scale: prop.scale,
          boost: prop.boost,
          swing: prop.swing,
        };
      });

      const turn = (next.dir - cursor.dir + 4) % 4;
      placements.push({
        model: entry.piece,
        x,
        z,
        rotation,
        props,
        from: cursor,
        to: next,
        turn: turn === 1 ? "right" : turn === 3 ? "left" : null,
      });
      traceSection(centerline, cursor, next);
      cursor = next;
    }
  });

  if (
    Math.abs(cursor.x - START.x) > 0.01 ||
    Math.abs(cursor.z - START.z) > 0.01 ||
    cursor.dir !== START.dir
  ) {
    console.warn("Track layout doesn't loop back to the start!", cursor);
  }

  return { placements, centerline };
}

function pickOrder(ports, cursor, entry) {
  const orders = [
    [ports[0], ports[1]],
    [ports[1], ports[0]],
  ];

  return orders.find(([a, b]) => {
    if (a.level !== cursor.level || a.width !== cursor.width) return false;

    const turn = (b.dir - ((a.dir + 2) % 4) + 8) % 4;
    if (entry.turn === "right" && turn !== 1) return false;
    if (entry.turn === "left" && turn !== 3) return false;
    if (entry.climb === "up" && b.level <= a.level) return false;
    if (entry.climb === "down" && b.level >= a.level) return false;

    return true;
  });
}

function rotatePoint(point, rotation) {
  let { x, z } = point;
  for (let i = 0; i < rotation; i++) [x, z] = [-z, x];
  return { x, z };
}

function traceSection(centerline, from, to) {
  const start = DIRECTIONS[from.dir];
  const end = DIRECTIONS[to.dir];
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  const handle = distance * (from.dir === to.dir ? 0.4 : 0.39);
  const steps = Math.max(2, Math.ceil(distance * 2));

  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const a = u * u * u;
    const b = 3 * u * u * t;
    const c = 3 * u * t * t;
    const d = t * t * t;
    const ease = t * t * (3 - 2 * t);

    centerline.push({
      x:
        TRACK_SCALE *
        (a * from.x +
          b * (from.x + start.x * handle) +
          c * (to.x - end.x * handle) +
          d * to.x),
      z:
        TRACK_SCALE *
        (a * from.z +
          b * (from.z + start.z * handle) +
          c * (to.z - end.z * handle) +
          d * to.z),
      y: TRACK_SCALE * (from.level + (to.level - from.level) * ease),
      width: from.width,
    });
  }
}

function loadModels(mapId, names, onDone) {
  const loader = new GLTFLoader(window.loader);
  const models = {};
  let loaded = 0;

  const finish = () => {
    loaded++;
    if (loaded === names.length) onDone(models);
  };

  names.forEach((name) => {
    loader.load(
      `/models/maps/${mapId}/${name}.glb`,
      (gltf) => {
        gltf.scene.traverse((node) => {
          if (node.isMesh) {
            node.castShadow = true;
            node.receiveShadow = true;
            node.material.flatShading = true;
            // some ramp and cliff banks are one-sided and look see-through
            // from the grass, so draw both sides
            node.material.side = THREE.DoubleSide;
          }
        });
        models[name] = gltf.scene;
        finish();
      },
      undefined,
      (error) => {
        console.error(`Error loading ${name}:`, error);
        finish();
      },
    );
  });
}

function placeModel(model, x, z, rotation) {
  const copy = model.clone();
  copy.position.set(x, 0, z);
  copy.rotation.y = (-rotation * Math.PI) / 2;
  return copy;
}

function buildGround(grassModel, track) {
  const bounds = new THREE.Box3().setFromObject(track);
  const minX = Math.floor(bounds.min.x / TRACK_SCALE) - GROUND_MARGIN;
  const maxX = Math.ceil(bounds.max.x / TRACK_SCALE) + GROUND_MARGIN;
  const minZ = Math.floor(bounds.min.z / TRACK_SCALE) - GROUND_MARGIN;
  const maxZ = Math.ceil(bounds.max.z / TRACK_SCALE) + GROUND_MARGIN;

  const pieceBoxes = track.children.map((piece) => ({
    piece,
    box: new THREE.Box3().setFromObject(piece),
  }));

  const raycaster = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const origin = new THREE.Vector3();
  const grassY = GRASS_Y * TRACK_SCALE;

  const isUsed = (x, z, nearby) => {
    origin.set(x * TRACK_SCALE, 100, z * TRACK_SCALE);
    raycaster.set(origin, down);
    const hit = raycaster.intersectObjects(nearby, true)[0];
    return hit && Math.abs(hit.point.y - grassY) > 0.05;
  };

  const freeCells = [];
  const tiles = [];
  const addTile = (x, z, size) => {
    tiles.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x * TRACK_SCALE, -0.02, z * TRACK_SCALE),
        new THREE.Quaternion(),
        new THREE.Vector3(size * TRACK_SCALE, TRACK_SCALE, size * TRACK_SCALE),
      ),
    );
  };

  for (let cx = minX; cx <= maxX; cx++) {
    for (let cz = minZ; cz <= maxZ; cz++) {
      const nearby = pieceBoxes
        .filter(
          ({ box }) =>
            box.min.x < (cx + 0.5) * TRACK_SCALE &&
            box.max.x > (cx - 0.5) * TRACK_SCALE &&
            box.min.z < (cz + 0.5) * TRACK_SCALE &&
            box.max.z > (cz - 0.5) * TRACK_SCALE,
        )
        .map(({ piece }) => piece);

      const used =
        nearby.length > 0 &&
        [-0.45, 0, 0.45].some((sx) =>
          [-0.45, 0, 0.45].some((sz) => isUsed(cx + sx, cz + sz, nearby)),
        );

      if (!used) {
        freeCells.push({ x: cx, z: cz });
        addTile(cx, cz, 1);
        continue;
      }

      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          const x = cx - 0.375 + i * 0.25;
          const z = cz - 0.375 + j * 0.25;
          const corners = [
            [0, 0],
            [-0.12, -0.12],
            [0.12, -0.12],
            [-0.12, 0.12],
            [0.12, 0.12],
          ];
          if (corners.every(([dx, dz]) => !isUsed(x + dx, z + dz, nearby))) {
            addTile(x, z, 0.25);
          }
        }
      }
    }
  }

  const group = new THREE.Group();
  group.name = "ground";
  group.userData = {
    freeCells,
    bounds: { minX, maxX, minZ, maxZ },
    scale: TRACK_SCALE,
  };

  grassModel.updateMatrixWorld(true);
  grassModel.traverse((node) => {
    if (!node.isMesh) return;

    const mesh = new THREE.InstancedMesh(
      node.geometry,
      node.material,
      tiles.length,
    );
    tiles.forEach((m, i) => {
      mesh.setMatrixAt(
        i,
        new THREE.Matrix4().multiplyMatrices(m, node.matrixWorld),
      );
    });
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  });

  const base = new THREE.Mesh(
    new THREE.PlaneGeometry(4000, 4000),
    new THREE.MeshStandardMaterial({ color: 0x228b22, roughness: 1 }),
  );
  base.rotation.x = -Math.PI / 2;
  base.position.y = BASE_Y * TRACK_SCALE;
  base.receiveShadow = true;
  group.add(base);

  return group;
}

const HAMMER_PIVOT_Y = 4.07;
const HAMMER_HEAD = { x: 0.75, y: 0.38, z: 0.41, drop: -3.56 };

function addHammers(models, layout, scene, ammo, physicsWorld) {
  const hammers = [];
  let time = 0;

  layout.placements.forEach((p) =>
    p.props.forEach((prop) => {
      if (!prop.swing || !models[prop.model]) return;

      const pivot = new THREE.Group();
      pivot.position.set(
        prop.x * TRACK_SCALE,
        HAMMER_PIVOT_Y * TRACK_SCALE,
        prop.z * TRACK_SCALE,
      );
      pivot.rotation.y = (-prop.rotation * Math.PI) / 2;

      const arm = new THREE.Group();
      arm.scale.setScalar(TRACK_SCALE);
      arm.add(models[prop.model].clone());
      pivot.add(arm);
      scene.add(pivot);

      const head = new THREE.Object3D();
      head.position.set(0, HAMMER_HEAD.drop, 0);
      arm.add(head);

      const shape = new ammo.btBoxShape(
        new ammo.btVector3(
          HAMMER_HEAD.x * TRACK_SCALE,
          HAMMER_HEAD.y * TRACK_SCALE,
          HAMMER_HEAD.z * TRACK_SCALE,
        ),
      );
      const body = makeStaticBody(ammo, shape);
      body.setCollisionFlags(body.getCollisionFlags() | 2);
      body.setActivationState(4);
      physicsWorld.addRigidBody(body);

      hammers.push({ arm, head, body, offset: hammers.length * 1.3 });
    }),
  );

  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const transform = new ammo.btTransform();
  const origin = new ammo.btVector3();
  const btRotation = new ammo.btQuaternion(0, 0, 0, 1);

  const update = (deltaTime) => {
    time += deltaTime;

    hammers.forEach((hammer) => {
      hammer.arm.rotation.z = Math.sin(time * 1.6 + hammer.offset) * 1.1;
      hammer.head.updateWorldMatrix(true, false);
      hammer.head.getWorldPosition(position);
      hammer.head.getWorldQuaternion(rotation);

      transform.setIdentity();
      origin.setValue(position.x, position.y, position.z);
      btRotation.setValue(rotation.x, rotation.y, rotation.z, rotation.w);
      transform.setOrigin(origin);
      transform.setRotation(btRotation);
      hammer.body.getMotionState().setWorldTransform(transform);
    });
  };

  update(0);
  return { update };
}

function findBoosts(layout) {
  const boosts = [];

  layout.placements.forEach((p) =>
    p.props.forEach((prop) => {
      if (!prop.boost) return;
      const forward = DIRECTIONS[p.from.dir];
      boosts.push({
        x: (prop.x + forward.x * 0.5) * TRACK_SCALE,
        z: (prop.z + forward.z * 0.5) * TRACK_SCALE,
        forward,
      });
    }),
  );

  return boosts;
}

function addMeshCollider(objects, ammo, physicsWorld) {
  const triangleMesh = new ammo.btTriangleMesh();
  const corners = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  const btCorners = [
    new ammo.btVector3(),
    new ammo.btVector3(),
    new ammo.btVector3(),
  ];
  const instanceMatrix = new THREE.Matrix4();
  const worldMatrix = new THREE.Matrix4();

  const addTriangles = (geometry, matrix) => {
    const positions = geometry.getAttribute("position");
    const index = geometry.index;
    const count = index ? index.count : positions.count;

    for (let i = 0; i < count; i += 3) {
      for (let j = 0; j < 3; j++) {
        const vertex = index ? index.getX(i + j) : i + j;
        corners[j].fromBufferAttribute(positions, vertex).applyMatrix4(matrix);
        btCorners[j].setValue(corners[j].x, corners[j].y, corners[j].z);
      }
      triangleMesh.addTriangle(btCorners[0], btCorners[1], btCorners[2], false);
    }
  };

  objects.forEach((object) => {
    object.updateMatrixWorld(true);
    object.traverse((node) => {
      if (!node.isMesh || node.geometry.type === "PlaneGeometry") return;

      if (node.isInstancedMesh) {
        for (let i = 0; i < node.count; i++) {
          node.getMatrixAt(i, instanceMatrix);
          worldMatrix.multiplyMatrices(node.matrixWorld, instanceMatrix);
          addTriangles(node.geometry, worldMatrix);
        }
      } else {
        addTriangles(node.geometry, node.matrixWorld);
      }
    });
  });

  btCorners.forEach((v) => ammo.destroy(v));

  const shape = new ammo.btBvhTriangleMeshShape(triangleMesh, true, true);
  const body = makeStaticBody(ammo, shape);
  body.setFriction(1.0);
  physicsWorld.addRigidBody(body);
}

function addBasePlane(ammo, physicsWorld) {
  const shape = new ammo.btStaticPlaneShape(
    new ammo.btVector3(0, 1, 0),
    BASE_Y * TRACK_SCALE,
  );
  physicsWorld.addRigidBody(makeStaticBody(ammo, shape));
}

function makeStaticBody(ammo, shape) {
  const transform = new ammo.btTransform();
  transform.setIdentity();

  const motionState = new ammo.btDefaultMotionState(transform);
  const localInertia = new ammo.btVector3(0, 0, 0);
  const rbInfo = new ammo.btRigidBodyConstructionInfo(
    0,
    motionState,
    shape,
    localInertia,
  );

  return new ammo.btRigidBody(rbInfo);
}

export function checkIfOffTrack(ammo, carBody, onFellOff) {
  if (!carBody) return;

  const transform = new ammo.btTransform();
  carBody.getMotionState().getWorldTransform(transform);
  const position = transform.getOrigin();

  if (position.y() < BASE_Y * TRACK_SCALE - 1) {
    console.log("Car fell off the track, resetting");
    if (onFellOff) onFellOff(ammo);
  }

  ammo.destroy(transform);
}
