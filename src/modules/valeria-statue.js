import * as THREE from "three";

const skin = new THREE.MeshStandardMaterial({
  color: 0xf2dcc4,
  roughness: 0.58,
  metalness: 0.02,
});

const shirt = new THREE.MeshStandardMaterial({
  color: 0x6f9fc4,
  roughness: 0.8,
  metalness: 0.02,
});

const trousers = new THREE.MeshStandardMaterial({
  color: 0x4c576a,
  roughness: 0.82,
  metalness: 0.02,
});

const shoe = new THREE.MeshStandardMaterial({
  color: 0xe9e4da,
  roughness: 0.7,
  metalness: 0.02,
});

const hair = new THREE.MeshStandardMaterial({
  color: 0x6d4530,
  roughness: 0.68,
  metalness: 0.03,
  side: THREE.DoubleSide,
});

const pedestal = new THREE.MeshStandardMaterial({
  color: 0x6d6560,
  roughness: 0.86,
  metalness: 0.02,
});

const gold = new THREE.MeshStandardMaterial({
  color: 0xd4ae4a,
  roughness: 0.38,
  metalness: 0.72,
});

// head is an ellipsoid; the hair and face shells are scaled copies of it
const HEAD_R = 0.5;
const SKULL = [0.98, 1.08, 0.95];
const FACE = [1.0, 1.1, 0.97];
const HAIR = [1.04, 1.14, 1.01];

// a plain figure in everyday clothes, with the name on an arch above the head
export function makeValeriaStatue() {
  const statue = new THREE.Group();
  statue.name = "valeria-statue";

  const standY = 3.1;
  addPlinth(statue);
  addFigure(statue, standY);
  addArch(statue, standY + 4.78);

  return statue;
}

function addPlinth(statue) {
  addBox(statue, pedestal, 5.4, 0.55, 4.6, 0, 0.28, 0);
  addBox(statue, pedestal, 4.5, 0.32, 3.8, 0, 0.7, 0);
  addBox(statue, pedestal, 3.5, 1.85, 2.9, 0, 1.78, 0);
  addBox(statue, gold, 3.7, 0.12, 3.05, 0, 2.76, 0);
  addBox(statue, pedestal, 4.05, 0.28, 3.35, 0, 2.96, 0);
}

function addFigure(statue, standY) {
  addBox(statue, shoe, 0.36, 0.18, 0.64, -0.26, standY + 0.09, 0.14);
  addBox(statue, shoe, 0.36, 0.18, 0.64, 0.26, standY + 0.09, 0.14);
  addCapsule(statue, trousers, 0.19, 1.55, -0.26, standY + 1.15, 0.02);
  addCapsule(statue, trousers, 0.19, 1.55, 0.26, standY + 1.15, 0.02);
  addCylinder(statue, trousers, 0.5, 0.46, 0.55, 0, standY + 1.95);

  addCylinder(statue, shirt, 0.56, 0.5, 1.85, 0, standY + 3.02);
  addSphere(statue, shirt, 0.5, 0, standY + 3.88, 0, 1.16, 0.6, 0.82);

  addArm(statue, -1, standY + 3.8);
  addArm(statue, 1, standY + 3.8);

  addCylinder(statue, skin, 0.15, 0.17, 0.3, 0, standY + 4.14);
  addHead(statue, standY + 4.78);
}

function addHead(statue, headY) {
  const head = new THREE.Group();
  head.position.set(0, headY, 0);

  addSphere(head, skin, HEAD_R, 0, 0, 0, ...SKULL);
  addSphere(head, skin, 0.08, -0.47, -0.04, -0.02, 0.5, 0.9, 0.7);
  addSphere(head, skin, 0.08, 0.47, -0.04, -0.02, 0.5, 0.9, 0.7);

  addHair(head);
  addFace(head);

  statue.add(head);
}

// crown covers the scalp, the lower shell wraps the sides and back
function addHair(head) {
  head.add(shell(hair, 0, Math.PI * 2, 0, Math.PI * 0.36, HAIR));

  const gap = Math.PI * 0.3;
  head.add(
    shell(
      hair,
      Math.PI / 2 + gap,
      Math.PI * 2 - gap * 2,
      Math.PI * 0.32,
      Math.PI * 0.24,
      HAIR,
    ),
  );
}

// features are painted onto a shell that follows the front of the head
function addFace(head) {
  const face = shell(
    new THREE.MeshBasicMaterial({
      map: makeFaceTexture(),
      transparent: true,
      depthWrite: false,
    }),
    Math.PI * 0.2,
    Math.PI * 0.6,
    Math.PI * 0.36,
    Math.PI * 0.42,
    FACE,
  );
  face.renderOrder = 1;
  head.add(face);
}

function shell(material, phiStart, phiLength, thetaStart, thetaLength, scale) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(
      HEAD_R,
      48,
      32,
      phiStart,
      phiLength,
      thetaStart,
      thetaLength,
    ),
    material,
  );
  mesh.scale.set(...scale);
  if (material !== hair) return mesh;
  shade(mesh);
  return mesh;
}

function addArm(parent, side, shoulderY) {
  const arm = new THREE.Group();
  arm.position.set(0.56 * side, shoulderY, 0.02);
  arm.rotation.z = 0.1 * side;

  addSphere(arm, shirt, 0.16, 0, -0.08, 0, 1.05, 1.3, 1.05);
  addCapsule(arm, skin, 0.12, 0.72, 0, -0.5, 0);

  const forearm = new THREE.Group();
  forearm.position.y = -1.0;
  forearm.rotation.x = -0.18;
  addCapsule(forearm, skin, 0.1, 0.62, 0, -0.42, 0);
  addSphere(forearm, skin, 0.13, 0, -0.86, 0.02, 0.85, 1.1, 0.8);
  arm.add(forearm);

  parent.add(arm);
}

function addArch(statue, headY) {
  const lintelY = headY + 2.15;

  addBox(statue, pedestal, 0.42, 8.0, 0.42, -2.2, headY - 0.78, -0.15);
  addBox(statue, pedestal, 0.42, 8.0, 0.42, 2.2, headY - 0.78, -0.15);
  addBox(statue, gold, 5.5, 0.12, 0.7, 0, lintelY - 0.95, 0.02);
  addBox(statue, pedestal, 5.7, 1.55, 0.55, 0, lintelY, 0);
  addBox(statue, gold, 5.5, 0.1, 0.62, 0, lintelY + 0.82, 0.02);

  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(5.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: makeNameTexture(),
      transparent: true,
    }),
  );
  plaque.position.set(0, lintelY, 0.3);
  statue.add(plaque);

  const backName = plaque.clone();
  backName.position.z = -0.3;
  backName.rotation.y = Math.PI;
  statue.add(backName);
}

function addBox(parent, material, width, height, depth, x, y, z) {
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    material,
  );
  box.position.set(x, y, z);
  shade(box);
  parent.add(box);
}

function addCylinder(parent, material, topR, bottomR, height, x, y) {
  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(topR, bottomR, height, 28),
    material,
  );
  cylinder.position.set(x, y, 0);
  shade(cylinder);
  parent.add(cylinder);
}

function addCapsule(parent, material, radius, length, x, y, z) {
  const capsule = new THREE.Mesh(
    new THREE.CapsuleGeometry(radius, length, 6, 14),
    material,
  );
  capsule.position.set(x, y, z);
  shade(capsule);
  parent.add(capsule);
}

function addSphere(parent, material, radius, x, y, z, sx = 1, sy = 1, sz = 1) {
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 24),
    material,
  );
  sphere.position.set(x, y, z);
  sphere.scale.set(sx, sy, sz);
  shade(sphere);
  parent.add(sphere);
}

function shade(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
}

function makeFaceTexture() {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  ctx.lineCap = "round";

  const eyes = [360, 664];

  ctx.strokeStyle = "#6f4b37";
  ctx.lineWidth = 18;
  eyes.forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x - 72, 206);
    ctx.quadraticCurveTo(x, 176, x + 72, 206);
    ctx.stroke();
  });

  eyes.forEach((x) => {
    ctx.fillStyle = "#fdfbf7";
    ctx.beginPath();
    ctx.ellipse(x, 302, 48, 38, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#3b2c22";
    ctx.beginPath();
    ctx.arc(x, 304, 29, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.beginPath();
    ctx.arc(x - 11, 292, 9, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.strokeStyle = "rgba(196, 148, 118, 0.5)";
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(512, 356);
  ctx.quadraticCurveTo(532, 420, 512, 436);
  ctx.stroke();

  ctx.strokeStyle = "#8d5a4c";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(438, 562);
  ctx.quadraticCurveTo(512, 626, 586, 562);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeNameTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 448;
  const ctx = canvas.getContext("2d");

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = "800 196px Poppins, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f4d36a";
  ctx.fillText("GOAT VALERIA", canvas.width / 2, canvas.height / 2 + 8);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
