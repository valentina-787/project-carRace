import * as THREE from "three";
import "./style.css";
import Ammo from "./lib/ammo.js";
import { makeCar, turnCar, resetCar, moveCarModel } from "./modules/car.js";
import { loadTrack, checkIfOffTrack } from "./modules/track.js";
import {
  loadGates,
  updateFades,
  checkGate,
  showFinishScreen,
} from "./modules/gates.js";
import { setupWorld, updateWorld, TIME_STEP } from "./modules/physics.js";
import { makeMinimap, setMinimapRoute, updateMinimapDot } from "./modules/minimap.js";
import { addTrophy } from "./modules/trophy.js";
import { cleanName, checkColor } from "./modules/sanitize.js";

// grab whatever the lobby page saved for us
let gameData = null;
let players = [];

try {
  const saved = sessionStorage.getItem("gameConfig");
  if (saved) {
    gameData = JSON.parse(saved);

    console.log("Game config loaded:", gameData);

    players = gameData.players.map((player) => ({
      ...player,
      name: cleanName(player.name),
      playerColor: checkColor(player.playerColor),
    }));
  }
} catch (e) {
  console.error("Error loading game config:", e);
}

// three.js stuff
let camera, scene, renderer;
let physicsWorld, tmpTrans;
let debugShapes = [];
const clock = new THREE.Clock();

// the car
let carBody;
let vehicle;
let wheelMeshes = [];
let carModel;

// flip detection
let flipTime = 0;
let flipped = false;
let lastUp = 1.0; // start assuming the car is right-side up
let upChange = 0;

// wasd state
const keys = {
  w: false,
  s: false,
  a: false,
  d: false,
};

// chase camera settings
const CAM_DIST = 10;
const CAM_HEIGHT = 5;
const CAM_SMOOTH = 0.1;
const CAM_LOOK = 2;

let angle = 0;

// speedometer dom stuff
let speedFill;
let speedNeedle;
let speedText;
let speed = 0;
const MAX_SPEED = 200;

let gateInfo = null;

// moving track stuff (hammers, windmills) and speed boost pads
let updateTrack = null;
let boosts = [];
let boostCooldown = 0;
const BOOST_RADIUS = 6;
const BOOST_IMPULSE = 2000;
let lastPos = new THREE.Vector3(0, 2, 0);
let lastRot = new THREE.Quaternion();

// this gets read by gates.js/car.js too so it's on window
let gameState = {
  countdownStarted: false,
  raceStarted: false,
  raceFinished: false,
  countdownValue: 3,
};
window.gameState = gameState;

// timer stuff
let timerEl;
let startTime = 0;
let timerId;

// personal best time variables
const BEST_TIME_KEY = "carRaceBestTime";
let bestTime = null;
let bestTimeEl;

// load the previously saved best time from the browser
try {
  const savedTime = localStorage.getItem(BEST_TIME_KEY);

  if (savedTime !== null) {
    const parsedTime = Number(savedTime);

    if (Number.isFinite(parsedTime) && parsedTime > 0) {
      bestTime = parsedTime;
    }
  }
} catch (error) {
  console.warn("Unable to load personal best time:", error);
}

let countdownDiv;

let leaderboardEl;
let rankings = [];

let finishTimes = {};
window.finishTimes = finishTimes;

let loader;

// makes the countdown box ("3... 2... 1... GO!")
function makeCountdown() {
  countdownDiv = document.createElement("div");
  countdownDiv.style.position = "absolute";
  countdownDiv.style.top = "50%";
  countdownDiv.style.left = "50%";
  countdownDiv.style.transform = "translate(-50%, -50%)";

  countdownDiv.style.background = "rgba(0, 0, 0, 0.5)";
  countdownDiv.style.color = "#fff";
  countdownDiv.style.padding = "40px 60px";
  countdownDiv.style.borderRadius = "10px";
  countdownDiv.style.fontFamily = "'Poppins', sans-serif";
  countdownDiv.style.fontSize = "60px";
  countdownDiv.style.fontWeight = "bold";
  countdownDiv.style.textAlign = "center";
  countdownDiv.style.zIndex = "1000";

  countdownDiv.style.boxShadow = "0 0 20px rgba(0, 0, 0, 0.5)";
  countdownDiv.style.textShadow = "0 0 15px rgba(255, 255, 255, 0.5)";

  countdownDiv.innerHTML = `3`;
  countdownDiv.style.display = "none";

  document.body.appendChild(countdownDiv);

  window.countdownDiv = countdownDiv;
}

// makes the race timer at the top of the screen
function makeTimer() {
  timerEl = document.createElement("div");
  timerEl.id = "race-timer";
  timerEl.style.position = "absolute";
  timerEl.style.top = "20px";
  timerEl.style.left = "50%";

  const timerLabel = document.createElement("div");
  timerLabel.style.position = "relative";
  timerLabel.style.left = "-50%"; // center it by shifting instead of using transform

  timerLabel.style.background = "rgba(0, 0, 0, 0.5)";
  timerLabel.style.color = "#fff";
  timerLabel.style.padding = "10px 20px";
  timerLabel.style.borderRadius = "10px";
  timerLabel.style.fontFamily = "'Poppins', sans-serif";
  timerLabel.style.fontSize = "28px";
  timerLabel.style.fontWeight = "bold";
  timerLabel.style.textAlign = "center";
  timerLabel.style.boxShadow = "0 0 20px rgba(0, 0, 0, 0.5)";
  timerLabel.style.textShadow = "0 0 10px rgba(255, 255, 255, 0.5)";

  timerLabel.innerText = "00:00";

  timerEl.appendChild(timerLabel);
  timerEl.style.display = "none";
  timerEl.style.zIndex = "1000";

  // create the personal best display below the race timer
  bestTimeEl = document.createElement("div");
  bestTimeEl.style.position = "relative";
  bestTimeEl.style.left = "-50%";
  bestTimeEl.style.marginTop = "8px";
  bestTimeEl.style.background = "rgba(0, 0, 0, 0.5)";
  bestTimeEl.style.color = "#ffda00";
  bestTimeEl.style.padding = "8px 15px";
  bestTimeEl.style.borderRadius = "10px";
  bestTimeEl.style.fontFamily = "'Poppins', sans-serif";
  bestTimeEl.style.fontSize = "16px";
  bestTimeEl.style.fontWeight = "bold";
  bestTimeEl.style.textAlign = "center";
  bestTimeEl.style.boxShadow = "0 0 20px rgba(0, 0, 0, 0.5)";

  // display the saved record or a placeholder for new players
  bestTimeEl.textContent =
    bestTime === null ? "BEST: --:--" : `BEST: ${formatTime(bestTime)}`;

  timerEl.appendChild(bestTimeEl);

  document.body.appendChild(timerEl);

  timerEl.contentElement = timerLabel;
}

// makes the leaderboard box
function makeLeaderboard() {
  leaderboardEl = document.createElement("div");
  leaderboardEl.id = "leaderboard";
  leaderboardEl.style.position = "absolute";
  leaderboardEl.style.top = "20px";
  leaderboardEl.style.left = "20px";

  leaderboardEl.style.background = "rgba(0, 0, 0, 0.5)";
  leaderboardEl.style.color = "#fff";
  leaderboardEl.style.padding = "15px";
  leaderboardEl.style.borderRadius = "10px";
  leaderboardEl.style.fontFamily = "'Poppins', sans-serif";
  leaderboardEl.style.fontSize = "18px";
  leaderboardEl.style.fontWeight = "bold";
  leaderboardEl.style.textAlign = "left";
  leaderboardEl.style.zIndex = "1000";
  leaderboardEl.style.minWidth = "220px";

  leaderboardEl.style.boxShadow = "0 0 20px rgba(0, 0, 0, 0.5)";
  leaderboardEl.style.textShadow = "0 0 10px rgba(255, 255, 255, 0.3)";

  leaderboardEl.innerHTML = `
    <div style="margin-bottom: 10px; text-align: center; font-size: 20px; border-bottom: 1px solid rgba(255,255,255,0.3); padding-bottom: 5px;">
      LEADERBOARD
    </div>
    <div id="leaderboard-positions"></div>
  `;

  leaderboardEl.style.display = "none";

  document.body.appendChild(leaderboardEl);
}

// rebuilds the leaderboard html based on how the race is going
function updateLeaderboard() {
  if (!leaderboardEl) return;

  const rows = document.getElementById("leaderboard-positions");
  if (!rows) return;

  // hold onto any finish time we already recorded before we rebuild the list
  rankings.forEach((entry) => {
    if (entry.finishTime) {
      finishTimes[entry.id] = entry.finishTime;
    }
  });

  rankings = [];

  const myId = "solo-player";
  const me = players.find((p) => p.id === myId);
  const myName = me?.name || "You";
  const myColor = me?.playerColor || "blue";

  rankings.push({
    id: myId,
    name: myName,
    color: myColor,
  });

  rankings.forEach((entry) => {
    if (finishTimes[entry.id]) {
      entry.finishTime = finishTimes[entry.id];
    }
  });

  rows.replaceChildren();
  rankings.forEach((entry) => {
    const place = 1;
    const label = getPlaceText(place);

    const row = document.createElement("div");
    row.style.display = "flex";
    row.style.alignItems = "center";
    row.style.marginBottom = "8px";
    row.style.fontWeight = "bold";
    row.style.textShadow = "0 0 10px rgba(255, 255, 255, 0.8)";

    const placeSpan = document.createElement("span");
    placeSpan.textContent = label;
    placeSpan.style.color = getPlaceColor(place);
    placeSpan.style.minWidth = "30px";

    const nameSpan = document.createElement("span");
    nameSpan.textContent = cleanName(entry.name);
    nameSpan.style.marginLeft = "10px";
    nameSpan.style.textDecoration = "underline";

    row.appendChild(placeSpan);
    row.appendChild(nameSpan);
    rows.appendChild(row);
  });
}

function getPlaceText(place) {
  switch (place) {
    case 1:
      return "1st";
    case 2:
      return "2nd";
    case 3:
      return "3rd";
    default:
      return `${place}th`;
  }
}

function getPlaceColor(place) {
  switch (place) {
    case 1:
      return "gold";
    case 2:
      return "silver";
    case 3:
      return "#cd7f32";
    default:
      return "white";
  }
}

window.updateLeaderboard = updateLeaderboard;

// starts the timer running
function startTimer() {
  if (timerEl) {
    timerEl.style.display = "block";
    startTime = Date.now();

    if (timerId) {
      clearInterval(timerId);
    }

    updateTimer();

    timerId = setInterval(updateTimer, 100);
  }
}

// converts milliseconds into MM:SS format
function formatTime(elapsedMs) {
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = elapsedSeconds % 60;

  const minStr = String(minutes).padStart(2, "0");
  const secStr = String(seconds).padStart(2, "0");

  return `${minStr}:${secStr}`;
}

// updates the current race timer
function updateTimer(elapsedMs = Date.now() - startTime) {
  if (!timerEl || !timerEl.contentElement) return;

  timerEl.contentElement.innerText = formatTime(elapsedMs);
}

// compares the completed race time with the personal best
function updateBestTime(elapsedMs) {
  // only replace the record if the player finishes faster
  if (bestTime === null || elapsedMs < bestTime) {
    bestTime = elapsedMs;

    // save the new record for future races
    try {
      localStorage.setItem(BEST_TIME_KEY, String(bestTime));
    } catch (error) {
      console.warn("Unable to save personal best time:", error);
    }

    // update the personal best display
    if (bestTimeEl) {
      bestTimeEl.textContent = `BEST: ${formatTime(bestTime)}`;
    }

    return true;
  }

  return false;
}


// runs the 3-2-1-go countdown, then starts the race for real
function startCountdown() {
  console.log(
    "startCountdown called, display was:",
    countdownDiv.style.display,
  );

  if (countdownDiv.style.display === "block") {
    console.log("Already counting down, ignoring");
    return;
  }

  console.log("Starting countdown...");

  countdownDiv.style.display = "block";
  gameState.countdownStarted = true;

  gameState.countdownValue = 3;
  countdownDiv.innerHTML = gameState.countdownValue.toString();

  const interval = setInterval(() => {
    gameState.countdownValue--;
    console.log(`Countdown: ${gameState.countdownValue}`);

    if (gameState.countdownValue > 0) {
      countdownDiv.innerHTML = gameState.countdownValue.toString();
    } else if (gameState.countdownValue === 0) {
      countdownDiv.innerHTML = "GO!";
    } else {
      clearInterval(interval);
      countdownDiv.style.display = "none";

      gameState.raceStarted = true;
      console.log("Race started!", gameState);

      leaderboardEl.style.display = "block";

      startTimer();
    }
  }, 1000);
}

window.startCountdown = startCountdown;

// draws a simple gradient sky behind the track
function makeSky(scene) {
  const skyGeo = new THREE.SphereGeometry(1000, 32, 32);

  const uniforms = {
    topColor: { value: new THREE.Color(0x88ccff) },
    bottomColor: { value: new THREE.Color(0xbbe2ff) },
    offset: { value: 0 },
    exponent: { value: 0.6 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: uniforms,
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      uniform float offset;
      uniform float exponent;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition + offset).y;
        float t = max(pow(max(h, 0.0), exponent), 0.0);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }
    `,
    side: THREE.BackSide,
  });

  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);
}

// sets everything up: renderer, physics, track, car, ui
function init() {
  loader = new THREE.LoadingManager();

  loader.onLoad = function () {
    console.log("Everything loaded");
    hideLoadingScreen();
  };

  loader.onProgress = function (url, itemsLoaded, itemsTotal) {
    console.log(`Loaded ${itemsLoaded} of ${itemsTotal}`);
  };

  loader.onError = function (url) {
    console.error("Error loading:", url);
  };

  window.loader = loader;

  console.log("main.js loaded");
  const bootMsg = document.createElement("div");
  bootMsg.style.position = "absolute";
  bootMsg.style.left = "0";
  bootMsg.style.backgroundColor = "#000";
  bootMsg.style.color = "#fff";
  bootMsg.style.display = "flex";
  bootMsg.style.alignItems = "center";
  bootMsg.style.justifyContent = "center";
  bootMsg.style.zIndex = "999";
  bootMsg.style.fontSize = "24px";
  bootMsg.textContent = "Loading Physics Engine...";
  document.body.appendChild(bootMsg);

  scene = new THREE.Scene();
  makeSky(scene);
  setupLights();

  camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    0.1,
    2000,
  );
  camera.position.set(0, 10, 20);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  getGaugeElements();

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  console.log("Loading ammo.js...");
  Ammo().then((ammo) => {
    console.log("ammo.js ready");
    window.Ammo = ammo;

    document.body.removeChild(bootMsg);

    const physicsState = setupWorld(ammo);
    physicsWorld = physicsState.physicsWorld;
    tmpTrans = physicsState.tmpTrans;

    const trackId = gameData?.trackId || "map1";

    // wait for the track so the car has something to land on
    loadTrack(
      ammo,
      scene,
      physicsWorld,
      (track, layout, update) => {
        updateTrack = update;
        boosts = layout.boosts;
        setMinimapRoute(layout.centerline);
        gateInfo = loadGates(scene, layout.centerline);
        addTrophy(
          scene,
          ammo,
          physicsWorld,
          layout.centerline[1],
          layout.centerline[2],
        );

        console.log("Building the car...");

        makeCar(
          ammo,
          scene,
          physicsWorld,
          debugShapes,
          players[0]?.playerColor, // Pass the color selected in the lobby
          (readyCar) => {
            carBody = readyCar.carBody;
            vehicle = readyCar.vehicle;
            wheelMeshes = readyCar.wheelMeshes;
            carModel = readyCar.carModel;
            angle = readyCar.currentSteeringAngle;

            console.log("Car model ready:", carModel);

            setupControls();

            console.log("Starting countdown");
            setTimeout(() => startCountdown(), 500);

            gameLoop();
          },
        );
      },
      trackId,
    );

  });

  makeCountdown();
  makeTimer();
  makeLeaderboard();

  makeMinimap(gameData?.trackId || "map1");
}

// fades out the loading screen once everything's ready
function hideLoadingScreen() {
  setTimeout(() => {
    const loadingScreen = document.getElementById("loading-screen");
    if (loadingScreen) {
      loadingScreen.style.opacity = "0";

      setTimeout(() => {
        loadingScreen.style.display = "none";
      }, 500);
    }
  }, 500);
}

// hooks up wasd + r (reset)
function setupControls() {
  document.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (key === "w") keys.w = true;
    if (key === "s") keys.s = true;
    if (key === "a") keys.a = true;
    if (key === "d") keys.d = true;

    if (key === "r") {
      if (window.Ammo && carBody && gateInfo) {
        angle = resetCar(
          window.Ammo,
          carBody,
          vehicle,
          angle,
          gateInfo.currentGatePosition,
          gateInfo.currentGateQuaternion,
        );
      }
    }
  });

  document.addEventListener("keyup", (event) => {
    const key = event.key.toLowerCase();
    if (key === "w") keys.w = false;
    if (key === "s") keys.s = false;
    if (key === "a") keys.a = false;
    if (key === "d") keys.d = false;
  });
}

// third person camera that follows behind the car
function moveCamera() {
  if (!carModel) return;

  const carPos = carModel.position.clone();

  const carDirection = new THREE.Vector3();
  carModel.getWorldDirection(carDirection);

  const camOffset = carDirection.clone().multiplyScalar(-CAM_DIST);
  const targetPos = carPos
    .clone()
    .add(camOffset)
    .add(new THREE.Vector3(0, CAM_HEIGHT, 0));

  camera.position.lerp(targetPos, CAM_SMOOTH);

  const lookAt = carPos
    .clone()
    .add(carDirection.clone().multiplyScalar(CAM_LOOK));
  camera.lookAt(lookAt);
}

let physicsAccum = 0;

function gameLoop() {
  requestAnimationFrame(gameLoop);
  const deltaTime = Math.min(clock.getDelta(), 0.1);
  physicsAccum += deltaTime;

  if (physicsWorld) {
    while (physicsAccum >= TIME_STEP) {
      const carState = {
        carBody,
        vehicle,
        carModel,
        wheelMeshes,
        keyState: keys,
        currentSteeringAngle: angle,
        updateSteering: turnCar,
      };

      const result = updateWorld(
        TIME_STEP,
        window.Ammo,
        { physicsWorld, tmpTrans },
        carState,
        debugShapes,
        gameState,
      );

      updateSpeedo(result.currentSpeed);
      angle = result.currentSteeringAngle;
      moveCarModel(window.Ammo, vehicle, carModel, wheelMeshes);

      if (updateTrack) updateTrack(TIME_STEP);
      checkBoost(TIME_STEP);

      checkIfOffTrack(window.Ammo, carBody, () => {
        angle = resetCar(
          window.Ammo,
          carBody,
          vehicle,
          angle,
          gateInfo.currentGatePosition,
          gateInfo.currentGateQuaternion,
        );
      });

      if (carModel && !gameState.raceFinished) {
        checkFlip(TIME_STEP);
      }

      physicsAccum -= TIME_STEP;
      moveCamera();

      if (gateInfo) {
        if (gameState.raceStarted && !gameState.raceFinished) {
          if (checkGate(carModel, gateInfo)) {
            clearInterval(timerId);

            // calculate the final race time in milliseconds
            const finalElapsedMs = Date.now() - startTime;

            // update the timer with the final race time
            updateTimer(finalElapsedMs);

            // check and save a new personal best
            const isNewBest = updateBestTime(finalElapsedMs);

            // display race results and personal best
            showFinishScreen(
              timerEl.contentElement.innerText,
              undefined,
              formatTime(bestTime),
              isNewBest
            );
          }
        }

        lastPos.copy(gateInfo.currentGatePosition);
        lastRot.copy(gateInfo.currentGateQuaternion);

        window.gateInfo = gateInfo;

        updateFades(gateInfo.fadingGates);
      }
    }

    if (carModel) {
      updateMinimapDot(carModel);
    }

    if (gameState.raceStarted) {
      updateLeaderboard();
    }
  }

  renderer.render(scene, camera);
}

// gives the car a kick forward when it drives over a speed boost ramp
function checkBoost(deltaTime) {
  boostCooldown = Math.max(0, boostCooldown - deltaTime);
  if (!carModel || boostCooldown > 0 || !gameState.raceStarted) return;

  const onBoost = boosts.some(
    (boost) =>
      Math.hypot(carModel.position.x - boost.x, carModel.position.z - boost.z) <
      BOOST_RADIUS,
  );
  if (!onBoost) return;

  const forward = new THREE.Vector3();
  carModel.getWorldDirection(forward);
  forward.multiplyScalar(BOOST_IMPULSE);

  const impulse = new window.Ammo.btVector3(forward.x, 0, forward.z);
  carBody.applyCentralImpulse(impulse);
  window.Ammo.destroy(impulse);

  boostCooldown = 1;
}

function checkFlip(deltaTime) {
  const carUp = new THREE.Vector3(0, 1, 0);
  carUp.applyQuaternion(carModel.quaternion);

  const worldUp = new THREE.Vector3(0, 1, 0);

  // 1 = upright, 0 = on its side, -1 = upside down
  const upDot = carUp.dot(worldUp);

  upChange = Math.abs(upDot - lastUp);
  lastUp = upDot;

  const FLIP_LIMIT = 0.5;
  const SETTLED_LIMIT = 0.01;

  if (upDot < FLIP_LIMIT && upChange < SETTLED_LIMIT) {
    if (!flipped) {
      flipped = true;
      flipTime = 0;
    } else {
      flipTime += deltaTime;

      if (flipTime > 1) {
        console.log("Car's been flipped too long, resetting");
        console.log(
          `upDot: ${upDot.toFixed(3)}, upChange: ${upChange.toFixed(5)}`,
        );
        flipped = false;
        flipTime = 0;

        if (window.Ammo && carBody && gateInfo) {
          angle = resetCar(
            window.Ammo,
            carBody,
            vehicle,
            angle,
            gateInfo.currentGatePosition,
            gateInfo.currentGateQuaternion,
          );
        }
      }
    }
  } else {
    flipped = false;
    flipTime = 0;
  }
}

// basic ambient + directional lighting
function setupLights() {
  scene.children.forEach((child) => {
    if (child.isLight) scene.remove(child);
  });

  const ambientLight = new THREE.AmbientLight(0xcccccc, 2);
  scene.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 3.5);
  directionalLight.position.set(40, 250, 30);

  scene.add(directionalLight);
}

// grabs the speedometer dom elements so we can update them later
function getGaugeElements() {
  speedFill = document.querySelector(".gauge-fill");
  speedNeedle = document.querySelector(".gauge-needle");
  speedText = document.querySelector(".speed-value");

  if (!speedFill || !speedNeedle || !speedText) {
    console.error("Could not find the speedometer elements");
  }
}

// updates the needle rotation + number on the speedometer
function updateSpeedo(speedKPH) {
  speed = Math.max(speedKPH - 1, 0);

  const percent = Math.min(speed / 2 / MAX_SPEED, 1);

  const rotation = percent * 180;

  speedFill.style.transform = `rotate(${rotation}deg)`;
  speedNeedle.style.transform = `rotate(${rotation - 90}deg)`;

  speedText.textContent = Math.round(speed);
}

init();
