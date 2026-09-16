import * as THREE from 'three';

// sets up the ammo.js physics world (gravity, collision stuff, etc)
export function setupWorld(ammo) {
  const collisionConfig = new ammo.btDefaultCollisionConfiguration();
  const dispatcher = new ammo.btCollisionDispatcher(collisionConfig);
  const broadphase = new ammo.btDbvtBroadphase();
  const solver = new ammo.btSequentialImpulseConstraintSolver();

  const physicsWorld = new ammo.btDiscreteDynamicsWorld(
    dispatcher, broadphase, solver, collisionConfig
  );

  physicsWorld.setGravity(new ammo.btVector3(0, -20, 0));

  // reuse this instead of making a new transform every frame
  const tmpTrans = new ammo.btTransform();

  console.log("Physics world initialized");

  return { physicsWorld, tmpTrans };
}

// runs one physics tick - reads the keys, moves the wheels, steps the sim
export function updateWorld(deltaTime, ammo, physicsState, carState, debugShapes, gameState) {
  const { physicsWorld, tmpTrans } = physicsState;
  const {
    carBody, vehicle, carModel, wheelMeshes,
    keyState, currentSteeringAngle, updateSteering
  } = carState;

  if (!vehicle || !carModel) return { currentSpeed: 0 };

  const velocity = carBody.getLinearVelocity();

  // which way is the car actually facing
  const carForward = new THREE.Vector3();
  carModel.getWorldDirection(carForward);

  const velocityThree = new THREE.Vector3(
    velocity.x(),
    velocity.y(),
    velocity.z()
  );

  // if this is positive we're still moving forward, if negative we're going backwards
  const dotForward = carForward.dot(velocityThree);
  const maxEngineForce = 1000;
  const maxBrakingForce = 50;

  const speedKPH = velocityThree.length() * 3.6;

  let engineForce = 0;
  let brakingForce = 0;

  // only let the car move once the race actually started
  if (gameState.raceStarted && !gameState.raceFinished) {
    if (keyState.w) {
      engineForce = maxEngineForce;
      brakingForce = 0;
    } else if (keyState.s) {
      if (dotForward > 0.1) {
        // still going forward, so S just brakes
        engineForce = 0;
        brakingForce = maxBrakingForce;
      } else {
        // already stopped/reversing, so S actually reverses
        engineForce = -maxEngineForce / 2;
        brakingForce = 0;
      }
    } else {
      // nothing pressed, coast a little
      engineForce = 0;
      brakingForce = 20;
    }
  } else {
    brakingForce = maxBrakingForce;
  }

  for (let i = 0; i < vehicle.getNumWheels(); i++) {
    // only the back wheels get engine power
    if (i >= 2) {
      vehicle.applyEngineForce(engineForce, i);
    }

    vehicle.setBrake(brakingForce, i);
  }

  let newAngle = 0;

  if (!gameState.raceFinished) {
    newAngle = updateSteering(deltaTime, vehicle, keyState, currentSteeringAngle, speedKPH);
  }

  // have to manually free ammo.js objects or they leak
  ammo.destroy(velocity);

  physicsWorld.stepSimulation(deltaTime, 10);

  if (debugShapes && debugShapes.length > 0) {
    updateDebugStuff(vehicle, debugShapes, tmpTrans);
  }

  return {
    currentSpeed: speedKPH,
    currentSteeringAngle: newAngle
  };
}

// keeps debug shapes (if any) lined up with their physics bodies
function updateDebugStuff(vehicle, debugShapes, tmpTrans) {
  debugShapes.forEach((shape) => {
    if (shape.isWheel) {
      const wheelIndex = shape.wheelIndex % 4;
      vehicle.updateWheelTransform(wheelIndex, true);
      const transform = vehicle.getWheelInfo(wheelIndex).get_m_worldTransform();
      const pos = transform.getOrigin();
      const quat = transform.getRotation();

      shape.mesh.position.set(pos.x(), pos.y(), pos.z());
      shape.mesh.quaternion.set(quat.x(), quat.y(), quat.z(), quat.w());
    } else if (shape.body) {
      const ms = shape.body.getMotionState();
      if (ms) {
        ms.getWorldTransform(tmpTrans);
        const p = tmpTrans.getOrigin();
        const q = tmpTrans.getRotation();

        shape.mesh.position.set(p.x(), p.y(), p.z());
        shape.mesh.quaternion.set(q.x(), q.y(), q.z(), q.w());
      }
    }
  });
}

// 60 physics updates per second
export const TIME_STEP = 1 / 60;

// generic helper for dropping a body into the world, not actually
// called anywhere right now but keeping it in case we need it later
export function makeRigidBody(
  ammo, physicsWorld, shape, mass, position, quaternion,
  friction = 0.5, restitution = 0.2
) {
  const transform = new ammo.btTransform();
  transform.setIdentity();

  transform.setOrigin(
    new ammo.btVector3(position.x, position.y, position.z)
  );

  if (quaternion) {
    transform.setRotation(
      new ammo.btQuaternion(quaternion.x, quaternion.y, quaternion.z, quaternion.w)
    );
  }

  const motionState = new ammo.btDefaultMotionState(transform);
  const localInertia = new ammo.btVector3(0, 0, 0);

  if (mass > 0) {
    shape.calculateLocalInertia(mass, localInertia);
  }

  const rbInfo = new ammo.btRigidBodyConstructionInfo(
    mass, motionState, shape, localInertia
  );

  const body = new ammo.btRigidBody(rbInfo);

  body.setFriction(friction);
  body.setRestitution(restitution);

  physicsWorld.addRigidBody(body);

  ammo.destroy(transform);
  ammo.destroy(localInertia);
  ammo.destroy(rbInfo);

  return body;
}
