import * as THREE from "three";
import { GRASS_Y, TRACK_SCALE } from "./track.js";

// carved across the back, low down where the two arms meet
const BACK_TEXT = ["THE GROUP", "PROJECT HERO"];
const SIDE_OFFSET = 14; // how far from the middle of the road it stands
const CLEAR_RADIUS = 18; // room to drive round the back and read it
const SCALE = 0.65; // low enough for the chase camera to see the lettering

// V outline in local units, standing on its point
const V_OUTLINE = [
  [-3.2, 8],
  [-1.4, 8],
  [0, 2.6],
  [1.4, 8],
  [3.2, 8],
  [0.9, 0],
  [-0.9, 0],
];
const V_DEPTH = 1.2;
const V_BEVEL = 0.15;

const gold = new THREE.MeshStandardMaterial({
  color: 0xffcf40,
  metalness: 0.3,
  roughness: 0.3,
  emissive: 0x7a4f00,
});

// puts a golden V statue beside the finish line, facing cars as they come in
export function addTrophy(scene, ammo, physicsWorld, finishPoint, nextPoint) {
  const dx = nextPoint.x - finishPoint.x;
  const dz = nextPoint.z - finishPoint.z;
  const length = Math.hypot(dx, dz) || 1;
  const forward = { x: dx / length, z: dz / length };
  const side = { x: forward.z, z: -forward.x };

  const statue = new THREE.Group();
  statue.name = "trophy";
  statue.position.set(
    finishPoint.x + side.x * SIDE_OFFSET,
    finishPoint.y + GRASS_Y * TRACK_SCALE, // stand on the grass bank, not the road
    finishPoint.z + side.z * SIDE_OFFSET,
  );

  // plain front faces the road, the carved back faces the grass behind it
  statue.rotation.y = Math.atan2(-side.x - forward.x, -side.z - forward.z);
  statue.scale.setScalar(SCALE);

  const letter = makeV();
  letter.castShadow = true;
  letter.receiveShadow = true;
  statue.add(letter, makeBackCarving());

  scene.add(statue);
  addCollider(ammo, physicsWorld, statue);
  clearScenery(scene, statue.position);

  return statue;
}

function makeV() {
  const shape = new THREE.Shape(
    V_OUTLINE.map(([x, y]) => new THREE.Vector2(x, y)),
  );
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: V_DEPTH,
    bevelEnabled: true,
    bevelThickness: V_BEVEL,
    bevelSize: V_BEVEL,
    bevelSegments: 2,
  });
  geometry.translate(0, V_BEVEL, -V_DEPTH / 2);

  return new THREE.Mesh(geometry, gold);
}

// the lettering sits just off the back face, cut to the shape of the V
function makeBackCarving() {
  const width = 6.4;
  const height = 8;
  const carving = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({
      map: makeCarvingTexture(width, height),
      transparent: true,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  carving.position.set(0, height / 2 + V_BEVEL, -V_DEPTH / 2 - V_BEVEL - 0.01);
  carving.rotation.y = Math.PI;
  return carving;
}

function makeCarvingTexture(width, height) {
  const px = 200; // canvas pixels per unit
  const canvas = document.createElement("canvas");
  canvas.width = width * px;
  canvas.height = height * px;
  const ctx = canvas.getContext("2d");

  // V units → canvas pixels (seen from behind, so x flips)
  const toCanvas = (x, y) => [(width / 2 - x) * px, (height - y) * px];

  ctx.beginPath();
  V_OUTLINE.forEach(([x, y], i) => {
    const [cx, cy] = toCanvas(x, y);
    if (i === 0) ctx.moveTo(cx, cy);
    else ctx.lineTo(cx, cy);
  });
  ctx.closePath();
  ctx.clip();

  carveLines(ctx, BACK_TEXT, toCanvas, px);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// writes lines across the solid bottom of the V with a dark cut and a light
// lower lip, like engraving
function carveLines(ctx, lines, toCanvas, px) {
  const lineHeight = 0.34;
  const top = 2.2; // just under the notch between the arms
  const halfWidthAt = (y) => 0.9 + (y / 8) * 2.3; // outer edge of the V

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  lines.forEach((line, i) => {
    const y = top - (i + 0.5) * lineHeight * 1.15;
    const room = halfWidthAt(y - lineHeight / 2) * 2 * 0.85 * px;

    let size = lineHeight * px;
    ctx.font = `900 ${size}px Poppins, sans-serif`;
    const fit = room / ctx.measureText(line).width;
    if (fit < 1) {
      size *= fit;
      ctx.font = `900 ${size}px Poppins, sans-serif`;
    }

    const [x, cy] = toCanvas(0, y);
    ctx.fillStyle = "rgba(255, 240, 190, 0.7)";
    ctx.fillText(line, x, cy + size * 0.05);
    ctx.fillStyle = "rgba(95, 58, 0, 0.9)";
    ctx.fillText(line, x, cy);
  });
}

// scenery is scattered before the statue exists, so hide anything in its way
function clearScenery(scene, center) {
  const scenery = scene.getObjectByName("scenery");
  if (!scenery) return;

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

  scenery.traverse((node) => {
    if (!node.isInstancedMesh) return;

    let changed = false;
    for (let i = 0; i < node.count; i++) {
      node.getMatrixAt(i, matrix);
      position.setFromMatrixPosition(matrix);
      if (Math.hypot(position.x - center.x, position.z - center.z) < CLEAR_RADIUS) {
        node.setMatrixAt(i, hidden);
        changed = true;
      }
    }

    if (changed) {
      node.instanceMatrix.needsUpdate = true;
      node.computeBoundingSphere();
    }
  });
}

// a solid block around the lower V so cars bump into it instead of through it
function addCollider(ammo, physicsWorld, statue) {
  const halfHeight = 4 * SCALE;
  const shape = new ammo.btBoxShape(
    new ammo.btVector3(1.4 * SCALE, halfHeight, 0.75 * SCALE),
  );
  const transform = new ammo.btTransform();
  transform.setIdentity();
  transform.setOrigin(
    new ammo.btVector3(
      statue.position.x,
      statue.position.y + halfHeight,
      statue.position.z,
    ),
  );
  const q = statue.quaternion;
  transform.setRotation(new ammo.btQuaternion(q.x, q.y, q.z, q.w));

  const motionState = new ammo.btDefaultMotionState(transform);
  const inertia = new ammo.btVector3(0, 0, 0);
  const info = new ammo.btRigidBodyConstructionInfo(0, motionState, shape, inertia);
  physicsWorld.addRigidBody(new ammo.btRigidBody(info));
}
