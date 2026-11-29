import * as THREE from "three";

// keeps track of everything the minimap needs
const mapData = {
  canvas: null,
  ctx: null,
  size: 200,
  points: null,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  trackId: "map1",
};

// creates the minimap canvas and starts loading the track outline
export function makeMinimap(trackId) {
  if (trackId) {
    mapData.trackId = trackId;
  }

  mapData.canvas = document.createElement("canvas");
  mapData.canvas.id = "minimap";
  mapData.canvas.width = mapData.size;
  mapData.canvas.height = mapData.size;

  mapData.canvas.style.position = "absolute";
  mapData.canvas.style.top = "20px";
  mapData.canvas.style.right = "20px";
  mapData.canvas.style.width = `${mapData.size}px`;
  mapData.canvas.style.height = `${mapData.size}px`;
  mapData.canvas.style.backgroundColor = "rgba(0, 0, 0, 0.5)";
  mapData.canvas.style.borderRadius = "10px";
  mapData.canvas.style.overflow = "hidden";
  mapData.canvas.style.boxShadow = "0 0 10px rgba(0, 0, 0, 0.5)";
  mapData.canvas.style.zIndex = "1000";

  mapData.ctx = mapData.canvas.getContext("2d");

  document.body.appendChild(mapData.canvas);

  console.log(`Minimap created for track: ${mapData.trackId}`);
  return mapData;
}

// draws the racing line once the track layout is ready
export function setMinimapRoute(points) {
  if (!points || points.length === 0) return;
  setupPoints(points);
}

// figures out the scale/offset so the track fits inside the minimap canvas
function setupPoints(points) {
  let minX = Infinity,
    maxX = -Infinity;
  let minZ = Infinity,
    maxZ = -Infinity;

  points.forEach((point) => {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minZ = Math.min(minZ, point.z);
    maxZ = Math.max(maxZ, point.z);
  });

  const trackWidth = maxX - minX;
  const trackHeight = maxZ - minZ;
  const availableSize = mapData.size - 20; // leave some padding

  const scaleX = availableSize / trackWidth;
  const scaleZ = availableSize / trackHeight;
  mapData.scale = Math.min(scaleX, scaleZ) * 0.9;

  mapData.offsetX = mapData.size / 2 - ((minX + maxX) / 2) * mapData.scale;
  mapData.offsetY = mapData.size / 2 - ((minZ + maxZ) / 2) * mapData.scale;

  mapData.points = points;

  console.log("Minimap layout ready", {
    bounds: { minX, maxX, minZ, maxZ },
    scale: mapData.scale,
    offset: { x: mapData.offsetX, y: mapData.offsetY },
  });

  drawMap();
}

// converts a world x/z into a spot on the minimap canvas
function toMapCoords(x, z) {
  return {
    x: x * mapData.scale + mapData.offsetX,
    y: z * mapData.scale + mapData.offsetY,
  };
}

// draws the track outline on the minimap
function drawMap() {
  if (!mapData.ctx || !mapData.points) return;

  mapData.ctx.clearRect(0, 0, mapData.size, mapData.size);
  mapData.ctx.fillStyle = "#3c9a46";
  mapData.ctx.fillRect(0, 0, mapData.size, mapData.size);
  mapData.ctx.beginPath();

  let started = false;
  mapData.points.forEach((point) => {
    const { x, y } = toMapCoords(point.x, point.z);

    if (!started) {
      mapData.ctx.moveTo(x, y);
      started = true;
    } else {
      mapData.ctx.lineTo(x, y);
    }
  });

  if (mapData.points.length > 2) {
    const firstPoint = mapData.points[0];
    const lastPoint = mapData.points[mapData.points.length - 1];

    // close the loop if the start/end points are basically the same spot
    const gap = Math.hypot(
      firstPoint.x - lastPoint.x,
      firstPoint.z - lastPoint.z,
    );
    if (gap < 5) {
      mapData.ctx.closePath();
    }
  }

  mapData.ctx.lineJoin = "round";
  mapData.ctx.lineCap = "round";
  mapData.ctx.lineWidth = 14;
  mapData.ctx.strokeStyle = "#f3e0c4";
  mapData.ctx.stroke();
  mapData.ctx.lineWidth = 3;
  mapData.ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  mapData.ctx.stroke();
}

// traces the minimap route straight from the track mesh's geometry
// nothing calls this yet since there's no track model to hand it,
// but it's ready for whenever one exists
export function getTrackPoints(trackModel) {
  if (mapData.points) {
    return mapData.points;
  }

  if (trackModel) {
    const points = [];

    trackModel.traverse((node) => {
      if (node.isMesh && node.geometry) {
        const positions = node.geometry.getAttribute("position");

        // skip most points, we don't need every single one
        for (let i = 0; i < positions.count; i += 20) {
          const vertex = new THREE.Vector3();
          vertex.fromBufferAttribute(positions, i);
          vertex.applyMatrix4(node.matrixWorld);

          if (Math.abs(vertex.y) < 0.5) {
            points.push({ x: vertex.x, z: vertex.z });
          }
        }
      }
    });

    setupPoints(points);
    return points;
  }
}

// redraws the map and puts a dot where the car currently is
export function updateMinimapDot(carModel) {
  if (!mapData.ctx || !mapData.points) return;

  drawMap();

  if (carModel) {
    const { x, y } = toMapCoords(carModel.position.x, carModel.position.z);

    mapData.ctx.beginPath();
    mapData.ctx.arc(x, y, 5, 0, Math.PI * 2);
    mapData.ctx.fillStyle = "rgba(255, 255, 255, 1)";
    mapData.ctx.fill();
    mapData.ctx.beginPath();
    mapData.ctx.arc(x, y, 4, 0, Math.PI * 2);
    mapData.ctx.fillStyle = "rgba(43, 118, 199, 1)";
    mapData.ctx.fill();
  }
}
