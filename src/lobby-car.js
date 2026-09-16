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

    this.setup();
  }

  setup() {
    if (!this.box) return;

    this.scene = new THREE.Scene();

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
    directionalLight.position.set(1, 1, 1);
    this.scene.add(directionalLight);

    const pointLight = new THREE.PointLight(0xffffff, 2, 50);
    pointLight.position.set(0, 10, 5);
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

        const box = new THREE.Box3().setFromObject(this.model);
        const size = box.getSize(new THREE.Vector3());
        const longestSide = Math.max(size.x, size.y, size.z) || 1;
        const targetSize = 6;
        this.model.scale.setScalar(targetSize / longestSide);

        this.model.position.set(0, 2, 0);
        this.model.rotation.y = this.angle;

        this.scene.add(this.model);
        this.loaded = true;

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
