import * as THREE from "three";

const FADE_TIME = 1.0;
let tempVec = new THREE.Vector3();

export function loadGates() {
  return {
    gates: [],
    fadingGates: {},
    currentGateIndex: 0,
    totalGates: 8,
    currentGatePosition: new THREE.Vector3(0, 2, 0),
    currentGateQuaternion: new THREE.Quaternion(),
  };
}

// starts the fade-in animation for one gate
export function fadeGateIn(gateIndex, gates, fadingGates) {
  if (gateIndex >= gates.length) return;

  const gate = gates[gateIndex];
  if (!gate) return;

  gate.visible = true;

  gate.traverse((child) => {
    if (child.isMesh) {
      child.material.opacity = 0;
    }
  });

  fadingGates[gateIndex] = {
    gate: gate,
    startTime: Date.now(),
    duration: FADE_TIME * 1000,
  };
}

// updates all the gates currently fading in
export function updateFades(fadingGates) {
  const now = Date.now();

  Object.entries(fadingGates).forEach(([index, fade]) => {
    const { gate, startTime, duration } = fade;
    const elapsed = now - startTime;

    if (elapsed >= duration) {
      gate.traverse((child) => {
        if (child.isMesh) {
          child.material.opacity = 1.0;
        }
      });

      delete fadingGates[index];
    } else {
      const opacity = elapsed / duration;

      gate.traverse((child) => {
        if (child.isMesh) {
          child.material.opacity = opacity;
        }
      });
    }
  });
}

// checks if the car is close enough to the next gate to count as passing it
export function checkGate(carModel, gateData) {
  const {
    gates,
    currentGateIndex,
    currentGatePosition,
    currentGateQuaternion,
  } = gateData;

  if (!carModel || gates.length === 0 || currentGateIndex >= gates.length)
    return false;

  const gate = gates[currentGateIndex];
  if (!gate || gate.userData.passed) return false;

  gate.getWorldPosition(tempVec);
  const gatePos = tempVec;

  // squared distance so we skip the sqrt
  const dx = carModel.position.x - gatePos.x;
  const dy = carModel.position.y - gatePos.y;
  const dz = carModel.position.z - gatePos.z;
  const distSquared = dx * dx + dy * dy + dz * dz;

  // 16 units away counts as "reached it" (256 = 16 squared)
  if (distSquared < 256) {
    console.log(
      `Passed gate-${currentGateIndex === 7 ? "finish" : currentGateIndex}`,
    );
    currentGatePosition.copy(gatePos);
    currentGateQuaternion.copy(gate.quaternion);

    gate.userData.passed = true;

    if (gate.userData.isFinish) {
      gateData.currentGateIndex++;
      return true; // race is done
    } else {
      gateData.currentGateIndex++;

      if (gateData.currentGateIndex < gates.length) {
        fadeGateIn(gateData.currentGateIndex, gates, gateData.fadingGates);
      }
    }
  }

  return false;
}

// shows the big "FINISH" text + time, then fades out into the results screen
export function showFinishScreen(totalGates, resetCallback) {
  window.gameState.raceFinished = true;

  const speedo = document.getElementById("speedometer");
  if (speedo) {
    speedo.style.opacity = "0";
    speedo.style.transition = "opacity 0.5s ease";
  }

  const timer = document.querySelector(
    'div[style*="position: absolute"][style*="top: 20px"][style*="left: 50%"]',
  );
  const finalTime = timer ? timer.innerText : "00:00";

  // save the finish time wherever the leaderboard code is expecting it
  if (window.rankings) {
    const myId = localStorage.getItem("myPlayerId");
    const myIndex = window.rankings.findIndex((p) => p.id === myId);

    if (myIndex !== -1) {
      window.rankings[myIndex].finishTime = finalTime;
    }
    console.log("Saved finish time:", window.rankings);
  } else {
    window.finishTimes[localStorage.getItem("myPlayerId")] = finalTime;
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
  timeBox.style.fontSize = "36px";
  timeBox.style.fontWeight = "bold";
  timeBox.style.color = "#ffffff";
  timeBox.style.textShadow = "0 0 10px rgba(255, 255, 255, 0.5)";
  timeBox.style.boxShadow = "0 0 20px rgba(0, 0, 0, 0.5)";
  timeBox.style.opacity = "0";
  timeBox.style.transition = "opacity 1s ease";
  timeBox.style.transitionDelay = "1s";
  timeBox.textContent = `TIME: ${finalTime}`;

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
      document.body.removeChild(finishBox);
    }, 1000);
  }, 4000);

  return finishBox;
}
