import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";

// single player, single car asset
const CAR_MODEL_PATH = "/models/pickup_truck.fbx";

// car body size
const CAR_WIDTH = 2.0;
const CAR_HEIGHT = 0.6;
const CAR_LENGTH = 4.0;
const WHEEL_RADIUS = 0.4;
const WHEEL_WIDTH = 0.25;
const SUSPENSION_LENGTH = 0.3;
const WHEEL_X_OFFSET = 0.8;
const WHEEL_Z_OFFSET = 1.5;

// how bouncy/stiff the suspension feels
const SUSPENSION_STIFFNESS = 50;
const SUSPENSION_DAMPING = 10;
const SUSPENSION_COMPRESSION = 4.0;
const ROLL_INFLUENCE = 0.1;
const WHEEL_FRICTION = 10;

// how fast the steering turns and snaps back
const TURN_SPEED = 1.5;
const TURN_RETURN_SPEED = 2;

// builds the car's physics body + wheels, then loads the 3d model on top
export function makeCar(ammo, scene, physicsWorld, debugShapes, playerColor, onReady) {
  console.log("Setting up car physics");

  const car = {
    carBody: null,
    vehicle: null,
    wheelMeshes: [],
    carModel: null,
    currentSteeringAngle: 0,
  };

  const chassisShape = new ammo.btBoxShape(
    new ammo.btVector3(
      CAR_WIDTH / 2,
      (CAR_HEIGHT / 2) * 0.8,
      (CAR_LENGTH / 2) * 0.9,
    ),
  );

  const chassisTransform = new ammo.btTransform();
  chassisTransform.setIdentity();
  // spawn it a little above the ground so it doesn't clip into the track
  chassisTransform.setOrigin(new ammo.btVector3(0, 5.2, 0));

  const chassisMotionState = new ammo.btDefaultMotionState(chassisTransform);
  const chassisMass = 200;
  const localInertia = new ammo.btVector3(0, 0, 0);
  chassisShape.calculateLocalInertia(chassisMass, localInertia);

  const chassisRbInfo = new ammo.btRigidBodyConstructionInfo(
    chassisMass,
    chassisMotionState,
    chassisShape,
    localInertia,
  );

  car.carBody = new ammo.btRigidBody(chassisRbInfo);
  car.carBody.setActivationState(4);
  car.carBody.setFriction(0.1);
  physicsWorld.addRigidBody(car.carBody);

  const tuning = new ammo.btVehicleTuning();
  const vehicleRaycaster = new ammo.btDefaultVehicleRaycaster(physicsWorld);
  car.vehicle = new ammo.btRaycastVehicle(
    tuning,
    car.carBody,
    vehicleRaycaster,
  );

  car.vehicle.setCoordinateSystem(0, 1, 2);
  physicsWorld.addAction(car.vehicle);

  const wheelDirCS = new ammo.btVector3(0, -1, 0);
  const wheelAxleCS = new ammo.btVector3(-1, 0, 0);

  const wheelSpots = [
    { x: -WHEEL_X_OFFSET, y: 0, z: WHEEL_Z_OFFSET, name: "wheel-fl" },
    { x: WHEEL_X_OFFSET, y: 0, z: WHEEL_Z_OFFSET, name: "wheel-fr" },
    { x: -WHEEL_X_OFFSET, y: 0, z: -WHEEL_Z_OFFSET, name: "wheel-bl" },
    { x: WHEEL_X_OFFSET, y: 0, z: -WHEEL_Z_OFFSET, name: "wheel-br" },
  ];

  for (let i = 0; i < wheelSpots.length; i++) {
    const spot = wheelSpots[i];
    const isFront = i < 2;

    const connectionPoint = new ammo.btVector3(spot.x, spot.y, spot.z);
    car.vehicle.addWheel(
      connectionPoint,
      wheelDirCS,
      wheelAxleCS,
      SUSPENSION_LENGTH,
      WHEEL_RADIUS,
      tuning,
      isFront,
    );

    const wheelInfo = car.vehicle.getWheelInfo(i);
    wheelInfo.set_m_suspensionStiffness(SUSPENSION_STIFFNESS);
    wheelInfo.set_m_wheelsDampingRelaxation(SUSPENSION_DAMPING);
    wheelInfo.set_m_wheelsDampingCompression(SUSPENSION_COMPRESSION);
    wheelInfo.set_m_frictionSlip(WHEEL_FRICTION);
    wheelInfo.set_m_rollInfluence(ROLL_INFLUENCE);
    wheelInfo.set_m_maxSuspensionTravelCm(SUSPENSION_LENGTH * 150);

    // the actual wheel mesh gets filled in once the model loads
    car.wheelMeshes.push(null);
  }

  loadCarModel(ammo, scene, car, wheelSpots, playerColor, (readyCar) => {
    console.log("Car model finished loading");
    if (onReady) onReady(readyCar);
  });

  // return the physics part right away so the game can start stepping
  // physics before the model finishes loading
  return car;
}

function loadCarModel(ammo, scene, car, wheelSpots, playerColor, onModelReady) {
  const loader = new FBXLoader(window.loader);

  loader.load(
    CAR_MODEL_PATH,
    (visualMesh) => {
      const box = new THREE.Box3().setFromObject(visualMesh);
      const size = box.getSize(new THREE.Vector3());
      const longestSide = Math.max(size.x, size.y, size.z) || 1;
      const scale = CAR_LENGTH / longestSide;
      visualMesh.scale.setScalar(scale);

      visualMesh.rotation.y = Math.PI;
      visualMesh.position.set(0, 0, 0);

      // match the selected color name to its hexadecimal color
      const colorOptions = {
        pink: 0xff1493,
        cyan: 0x00cfe8,
        blue: 0x0055ff,
        orange: 0xff7300,
        yellow: 0xffe000,
      };

      // get the selected color or pink as the default
      const selectedColor = colorOptions[playerColor] || colorOptions.pink;

      visualMesh.traverse((node) => {
        if (node.isMesh) {
          node.castShadow = true;
          node.receiveShadow = false;

          // Some FBX materials are shared, so clone before changing them
          if (Array.isArray(node.material)) {
            node.material = node.material.map((material) => {
              const updatedMaterial = material.clone();

              if (
                ["Material.001", "Material.006", "Material.011"].includes(
                  updatedMaterial.name,
                )
              ) {
                updatedMaterial.color.setHex(selectedColor);
              }

              return updatedMaterial;
            });
          } else if (node.material) {
            node.material = node.material.clone();

            if (
              ["Material.001", "Material.006", "Material.011"].includes(
                node.material.name,
              )
            ) {
              node.material.color.setHex(selectedColor);
            }
          }
        }
      });

      const wheels = [
        visualMesh.getObjectByName("wheel-fr"),
        visualMesh.getObjectByName("wheel-fl"),
        visualMesh.getObjectByName("wheel-br"),
        visualMesh.getObjectByName("wheel-bl"),
      ];

      for (let i = 0; i < wheels.length; i++) {
        if (wheels[i]) {
          // grab the world matrix before we pull it out of the car model
          wheels[i].updateMatrixWorld(true);

          visualMesh.remove(wheels[i]);

          // wheels get added straight to the scene so physics can move them separately
          scene.add(wheels[i]);

          wheels[i].scale.setScalar(scale);

          car.wheelMeshes[i] = wheels[i];

          console.log(`Set up wheel: ${wheelSpots[i].name}`);
        } else {
          const wheelGeometry = new THREE.CylinderGeometry(
            WHEEL_RADIUS,
            WHEEL_RADIUS,
            WHEEL_WIDTH,
            24,
          );
          wheelGeometry.rotateZ(Math.PI / 2);

          const wheelMaterial = new THREE.MeshStandardMaterial({
            color: 0x222222,
          });
          const fallbackWheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
          fallbackWheel.castShadow = true;
          scene.add(fallbackWheel);

          car.wheelMeshes[i] = fallbackWheel;
        }
      }

      // wrap it in an empty group - physics moves/rotates this group,
      // the mesh just sits inside keeping its own flipped rotation
      const carModel = new THREE.Group();
      carModel.add(visualMesh);

      scene.add(carModel);
      car.carModel = carModel;

      console.log("Car model loaded");

      if (onModelReady) onModelReady(car);
    },
    undefined,
    (error) => {
      console.error("Error loading car model:", error);
    },
  );
}

// moves the steering angle toward whatever A/D is asking for, capped by
// a max turn angle that gets smaller the faster you're going
export function turnCar(
  deltaTime,
  vehicle,
  keyState,
  currentSteeringAngle,
  currentSpeed = 0,
) {
  const maxTurn = getMaxTurn(currentSpeed);

  let targetAngle = 0;

  if (keyState.a) {
    targetAngle = maxTurn;
  } else if (keyState.d) {
    targetAngle = -maxTurn;
  }

  // snapping back to straight (or flipping direction) happens quicker than turning in
  const turnSpeed =
    targetAngle === 0 ||
    (currentSteeringAngle > 0 && targetAngle < 0) ||
    (currentSteeringAngle < 0 && targetAngle > 0)
      ? TURN_RETURN_SPEED
      : TURN_SPEED;

  const angleDiff = targetAngle - currentSteeringAngle;
  const maxChange = turnSpeed * deltaTime;

  let newAngle = currentSteeringAngle;

  if (Math.abs(angleDiff) > maxChange) {
    newAngle += Math.sign(angleDiff) * maxChange;
  } else {
    newAngle = targetAngle;
  }

  for (let i = 0; i < 2; i++) {
    vehicle.setSteeringValue(newAngle, i);
  }

  return newAngle;
}

// faster speed = smaller max turn angle, so the car doesn't spin out
function getMaxTurn(speedKPH) {
  const MIN_SPEED = 0;
  const MAX_SPEED = 150;
  const MIN_ANGLE = 0.15;
  const MAX_ANGLE = 0.4;

  const clampedSpeed = Math.max(MIN_SPEED, Math.min(MAX_SPEED, speedKPH));

  const speedFactor = (clampedSpeed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
  return MAX_ANGLE - speedFactor * (MAX_ANGLE - MIN_ANGLE);
}

// puts the car back at the last checkpoint (used for the R key and
// when the car falls off / flips over)
export function resetCar(
  ammo,
  carBody,
  vehicle,
  currentSteeringAngle,
  lastPos,
  lastRot,
) {
  const zero = new ammo.btVector3(0, 0, 0);
  carBody.setLinearVelocity(zero);
  carBody.setAngularVelocity(zero);

  const newTransform = new ammo.btTransform();
  newTransform.setIdentity();
  newTransform.setOrigin(
    new ammo.btVector3(lastPos.x, lastPos.y + 2, lastPos.z),
  );

  const rotation = new ammo.btQuaternion(
    lastRot.x,
    lastRot.y,
    lastRot.z,
    lastRot.w,
  );
  newTransform.setRotation(rotation);

  carBody.setWorldTransform(newTransform);
  carBody.getMotionState().setWorldTransform(newTransform);

  const resetAngle = 0;
  for (let i = 0; i < vehicle.getNumWheels(); i++) {
    if (i < 2) {
      vehicle.setSteeringValue(0, i);
    }

    vehicle.updateWheelTransform(i, true);
  }

  ammo.destroy(zero);
  ammo.destroy(rotation);
  ammo.destroy(newTransform);

  return resetAngle;
}

// copies the physics position/rotation onto the visible car + wheel meshes
export function moveCarModel(ammo, vehicle, carModel, wheelMeshes) {
  if (!vehicle || !carModel) return;

  const chassisWorldTrans = vehicle.getChassisWorldTransform();
  const position = chassisWorldTrans.getOrigin();
  const quaternion = chassisWorldTrans.getRotation();

  carModel.position.set(position.x(), position.y(), position.z());
  carModel.quaternion.set(
    quaternion.x(),
    quaternion.y(),
    quaternion.z(),
    quaternion.w(),
  );

  for (let i = 0; i < vehicle.getNumWheels(); i++) {
    vehicle.updateWheelTransform(i, true);
    const transform = vehicle.getWheelInfo(i).get_m_worldTransform();
    const wheelPosition = transform.getOrigin();
    const wheelQuaternion = transform.getRotation();

    wheelMeshes[i].position.set(
      wheelPosition.x(),
      wheelPosition.y(),
      wheelPosition.z(),
    );
    wheelMeshes[i].quaternion.set(
      wheelQuaternion.x(),
      wheelQuaternion.y(),
      wheelQuaternion.z(),
      wheelQuaternion.w(),
    );
  }
}
