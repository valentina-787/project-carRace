import * as THREE from "three";

const FADE_TIME = 1.0;
const CHECKPOINT_COUNT = 7; // plus the finish line
const GATE_HEIGHT = 7;
const GATE_COLOR = 0xff0080;
const UP = new THREE.Vector3(0, 1, 0);

let tempVec = new THREE.Vector3();

// spreads checkpoints evenly along the track and ends with the finish line
export function loadGates(scene, centerline) {
  const gates = [];

  if (centerline && centerline.length > 1) {
    for (let i = 1; i <= CHECKPOINT_COUNT; i++) {
      const index = Math.floor((i / (CHECKPOINT_COUNT + 1)) * centerline.length);
      gates.push(makeGate(centerline, index, false));
    }
    // point 1 is the middle of the first piece, under the finish banner
    gates.push(makeGate(centerline, 1, true));
    gates.forEach((gate) => scene.add(gate));
  }

  const gateData = {
    gates,
    fadingGates: {},
    currentGateIndex: 0,
    totalGates: gates.length,
    currentGatePosition: new THREE.Vector3(0, 2, 0),
    currentGateQuaternion: new THREE.Quaternion(),
  };

  fadeGateIn(0, gates, gateData.fadingGates);
  return gateData;
}

// an arch over the road, facing the way the car drives through it
function makeGate(centerline, index, isFinish) {
  const point = centerline[index];
  const next = centerline[(index + 1) % centerline.length];
  const halfWidth = (point.width * 5) / 2;

  const gate = new THREE.Group();
  gate.position.set(point.x, point.y, point.z);
  gate.quaternion.setFromAxisAngle(
    UP,
    Math.atan2(next.x - point.x, next.z - point.z),
  );
  gate.visible = false;
  gate.userData = { passed: false, isFinish, halfWidth };

  // the finish already has its checkered banner, so it only needs the trigger
  if (!isFinish) {
    const material = new THREE.MeshStandardMaterial({
      color: GATE_COLOR,
      emissive: GATE_COLOR,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0,
    });
    const span = halfWidth + 1;

    [-span, span].forEach((x) => {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, GATE_HEIGHT, 0.6),
        material,
      );
      post.position.set(x, GATE_HEIGHT / 2, 0);
      gate.add(post);
    });

    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(span * 2 + 0.6, 0.8, 0.6),
      material,
    );
    bar.position.set(0, GATE_HEIGHT, 0);
    gate.add(bar);
  }

  return gate;
}

// starts the fade-in animation for one gate
export function fadeGateIn(gateIndex, gates, fadingGates) {
  const gate = gates[gateIndex];
  if (!gate) return;

  gate.visible = true;
  setOpacity(gate, 0);

  fadingGates[gateIndex] = {
    gate: gate,
    startTime: Date.now(),
    duration: FADE_TIME * 1000,
  };
}

function setOpacity(gate, opacity) {
  gate.traverse((child) => {
    if (child.isMesh) child.material.opacity = opacity;
  });
}

// updates all the gates currently fading in
export function updateFades(fadingGates) {
  const now = Date.now();

  Object.entries(fadingGates).forEach(([index, fade]) => {
    const elapsed = now - fade.startTime;

    if (elapsed >= fade.duration) {
      setOpacity(fade.gate, 1);
      delete fadingGates[index];
    } else {
      setOpacity(fade.gate, elapsed / fade.duration);
    }
  });
}

// checks if the car drove through the next gate, returns true on the finish
export function checkGate(carModel, gateData) {
  const { gates, currentGateIndex } = gateData;

  if (!carModel || currentGateIndex >= gates.length) return false;

  const gate = gates[currentGateIndex];
  gate.getWorldPosition(tempVec);

  const flat = Math.hypot(
    carModel.position.x - tempVec.x,
    carModel.position.z - tempVec.z,
  );
  const rise = Math.abs(carModel.position.y - tempVec.y);

  if (flat > gate.userData.halfWidth + 2 || rise > 8) return false;

  gate.userData.passed = true;
  gate.visible = false;
  gateData.currentGatePosition.copy(tempVec);
  gateData.currentGateQuaternion.copy(gate.quaternion);
  gateData.currentGateIndex++;

  if (gate.userData.isFinish) return true;

  fadeGateIn(gateData.currentGateIndex, gates, gateData.fadingGates);
  return false;
}

// shows the big "FINISH" text + time, then calls onDone (e.g. a results screen)
export function showFinishScreen(finalTime, onDone, personalBest = null, isNewBest = false) {
  window.gameState.raceFinished = true;

  const speedo = document.getElementById("speedometer");
  if (speedo) {
    speedo.style.opacity = "0";
    speedo.style.transition = "opacity 0.5s ease";
  }

  const finishBox = document.createElement("div");
  finishBox.id = "finish-ui";
  finishBox.style.position = "absolute";
  finishBox.style.top = "50%";
  finishBox.style.left = "0";
  finishBox.style.right = "0";
  finishBox.style.transform = "translateY(-50%)";
  finishBox.style.textAlign = "center";
  finishBox.style.zIndex = "1000";

  const finishText = document.createElement("div");
  finishText.style.backgroundColor = "rgba(0, 0, 0, 0.5)";
  finishText.style.boxShadow = "0 0 20px hsla(0, 0.00%, 0.00%, 0.50)";
  finishText.style.borderRadius = "10px";
  finishText.textContent = "FINISH";
  finishText.style.fontFamily = "'Poppins', sans-serif";
  finishText.style.fontWeight = "900";
  finishText.style.fontSize = "120px";
  finishText.style.color = "#ff0080";
  finishText.style.textShadow = "0 0 20px rgba(255, 0, 128, 0.7)";
  finishText.style.letterSpacing = "10px";
  finishText.style.transform = "translateX(-100%)";
  finishText.style.display = "inline-block";
  finishText.style.opacity = "0";
  finishText.style.transition =
    "transform 1s cubic-bezier(0.12, 0.93, 0.27, 0.98), opacity 1s ease";
  finishText.style.padding = "5px 20px";
  finishText.style.userSelect = "none";

  const timeBox = document.createElement("div");
  timeBox.style.backgroundColor = "rgba(0, 0, 0, 0.5)";
  timeBox.style.borderRadius = "10px";
  timeBox.style.padding = "5px 20px";
  timeBox.style.width = "fit-content";
  timeBox.style.margin = "0 auto";
  timeBox.style.marginTop = "30px";
  timeBox.style.fontFamily = "'Poppins', sans-serif";
  timeBox.style.fontSize = "36px";
  timeBox.style.fontWeight = "bold";
  timeBox.style.color = "#ffffff";
  timeBox.style.textShadow = "0 0 10px rgba(255, 255, 255, 0.5)";
  timeBox.style.boxShadow = "0 0 20px rgba(0, 0, 0, 0.5)";
  timeBox.style.opacity = "0";
  timeBox.style.transition = "opacity 1s ease";
  timeBox.style.transitionDelay = "1s";
  timeBox.textContent = `TIME: ${finalTime}`;

  // display the player's personal best race time
  if (personalBest !== null) {
    const bestText = document.createElement("div");
    bestText.textContent = `BEST: ${personalBest}`;
    bestText.style.color = "#ffda00";
    bestText.style.fontSize = "24px";
    bestText.style.marginTop = "8px";

    timeBox.appendChild(bestText);
  }

  // congratulate the player if they set a new record
  if (isNewBest) {
    const recordText = document.createElement("div");
    recordText.textContent = "NEW PERSONAL BEST!";
    recordText.style.color = "#ffda00";
    recordText.style.fontSize = "20px";
    recordText.style.marginTop = "8px";

    timeBox.appendChild(recordText);
  }

  finishBox.appendChild(finishText);
  finishBox.appendChild(timeBox);
  document.body.appendChild(finishBox);

  setTimeout(() => {
    finishText.style.transform = "translateX(0)";
    finishText.style.opacity = "1";
    timeBox.style.opacity = "1";
  }, 100);

  setTimeout(() => {
    timeBox.style.transitionDelay = "0s";
    finishText.style.transform = "translateX(100%)";
    finishText.style.opacity = "0";
    timeBox.style.opacity = "0";

    setTimeout(() => {
      finishBox.remove();
      if (onDone) onDone();
    }, 1000);
  }, 3000);

  return finishBox;
}
