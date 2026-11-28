// little rotating car shown on the lobby screen
class CarPreview {
  constructor() {
    this.box = document.getElementById("car-model-container");
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.model = null;
    this.loaded = false;
    this.angle = 0;
    this.spinSpeed = 0.01;
    this.carColor = "pink";

    document.addEventListener("carColorChange", (event) => {
    this.changeCarColor(event.detail);
});

    this.setup();
  }
  
  // changing color method
  changeCarColor(color) {
    this.carColor = color;

    if (!this.model) return;

    const colorValues = {
      pink: 0xff6bb5,
      cyan: 0x00cfe8,
      blue: 0x0055ff,
      orange: 0xff7300,
      yellow: 0xffff00,
    };

    this.model.traverse((child) => {
      if (
        !child.isMesh ||
        (child.name !== "Cube" && child.name !== "Mirror")
      ) {
        return;
      }

      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      materials.forEach((material) => {
        if (
          material.name === "Material.001" ||
          material.name === "Material.006" ||
          material.name === "Material.011"
        ) {
          material.color.setHex(colorValues[color]);
          material.emissive.setHex(0x000000);
          material.emissiveIntensity = 0;
          material.metalness = 0;
          material.roughness = 0.8;
        }
      });
    });
  }

  setup() {
    if (!this.box) return;

    this.scene = new THREE.Scene();

    // softer, more balanced lighting for color display
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 8, 5);
    this.scene.add(directionalLight);

    const pointLight = new THREE.PointLight(0xffffff, 0.5, 50);
    pointLight.position.set(-5, 5, 5);
    this.scene.add(pointLight);

    const width = this.box.clientWidth;
    const height = this.box.clientHeight;
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    this.camera.position.set(0, 3, 8);
    this.camera.lookAt(0, 2, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(width, height);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.box.appendChild(this.renderer.domElement);

    this.loadCar();

    window.addEventListener("resize", this.resize.bind(this));

    this.loop();
  }

  loadCar() {
    const loader = new THREE.FBXLoader();

    if (this.model) {
      this.scene.remove(this.model);
      this.model = null;
    }

    loader.load(
      "/models/pickup_truck.fbx",
      (object) => {
        this.model = object;

    // give the body and mirror paint materials their own copies
    this.model.traverse((child) => {
      if (child.isMesh && (child.name === "Cube" || child.name === "Mirror")) {
        const materials = Array.isArray(child.material)
          ? child.material
          : [child.material];

        child.material = materials.map((material) => {
          if (
            material.name === "Material.001" ||
            material.name === "Material.006" ||
            material.name === "Material.011"
          ) {
            return material.clone();
          }

          return material;
        });
      }
    });

        const box = new THREE.Box3().setFromObject(this.model);

        const size = box.getSize(new THREE.Vector3());
        const longestSide = Math.max(size.x, size.y, size.z) || 1;
        const targetSize = 6;
        this.model.scale.setScalar(targetSize / longestSide);

        this.model.position.set(0, 2, 0);
        this.model.rotation.y = this.angle;

        this.scene.add(this.model);
        this.loaded = true;

        // apply the default selected color
        this.changeCarColor(this.carColor);

        console.log("Loaded preview car");
      },
      undefined,
      (error) => {
        console.error("Error loading pickup_truck.fbx:", error);
      },
    );
  }

  resize() {
    if (!this.camera || !this.renderer || !this.box) return;

    const width = this.box.clientWidth;
    const height = this.box.clientHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  loop() {
    requestAnimationFrame(this.loop.bind(this));

    if (this.model && this.loaded) {
      this.angle += this.spinSpeed;
      this.model.rotation.y = this.angle;
    }

    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  new CarPreview();
});
