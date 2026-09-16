import * as THREE from 'three';

// no real track yet (and not sure what format i'll even load it as),
// so this just drops in a flat floor to drive on for now
export function loadTrack(ammo, scene, physicsWorld) {
  createPlaceholderGround(scene, physicsWorld, ammo);
}

function createPlaceholderGround(scene, physicsWorld, ammo) {
  const groundSize = 500;

  const groundGeometry = new THREE.PlaneGeometry(groundSize, groundSize);
  const groundMaterial = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.9 });
  const groundMesh = new THREE.Mesh(groundGeometry, groundMaterial);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

 
  const grid = new THREE.GridHelper(groundSize, groundSize / 10, 0xffffff, 0xdddddd);
  grid.position.y = 0.01; // so it doesn't flicker/z-fight with the plane
  scene.add(grid);

  const groundShape = new ammo.btStaticPlaneShape(new ammo.btVector3(0, 1, 0), 0);
  const groundTransform = new ammo.btTransform();
  groundTransform.setIdentity();

  const motionState = new ammo.btDefaultMotionState(groundTransform);
  const localInertia = new ammo.btVector3(0, 0, 0);
  const rbInfo = new ammo.btRigidBodyConstructionInfo(0, motionState, groundShape, localInertia);

  const groundBody = new ammo.btRigidBody(rbInfo);
  groundBody.setFriction(1.0);
  physicsWorld.addRigidBody(groundBody);

  console.log('Placeholder ground added');
}

// called every frame to check if the car fell off the track
export function checkIfOffTrack(ammo, carBody, onFellOff) {
  if (!carBody) return;

  const transform = new ammo.btTransform();
  const motionState = carBody.getMotionState();
  motionState.getWorldTransform(transform);
  const position = transform.getOrigin();

  if (position.y() < 0) {
    console.log("Car fell off the track, resetting");
    if (onFellOff) onFellOff(ammo);
  }

  ammo.destroy(transform);
}
