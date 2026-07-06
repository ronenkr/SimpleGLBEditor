import {
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  HighlightLayer,
  ImageProcessingConfiguration,
  Mesh,
  Scene,
  Vector3,
} from "@babylonjs/core";
import type { EditableMesh } from "./types";

export class SceneController {
  readonly engine: Engine;
  readonly scene: Scene;
  readonly camera: ArcRotateCamera;
  private readonly selectedLayer: HighlightLayer;
  private readonly hoverLayer: HighlightLayer;
  private selectedMesh: Mesh | null = null;
  private hoveredMesh: Mesh | null = null;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true,
      antialias: true,
      powerPreference: "high-performance",
    }, true);
    this.engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2));

    this.scene = new Scene(this.engine);
    this.scene.clearColor = Color4.FromHexString("#f2f5f8ff");
    this.scene.imageProcessingConfiguration.isEnabled = true;
    this.scene.imageProcessingConfiguration.toneMappingEnabled = true;
    this.scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    this.scene.imageProcessingConfiguration.exposure = 1.15;
    this.scene.imageProcessingConfiguration.contrast = 1.08;

    this.camera = new ArcRotateCamera("EditorCamera", Math.PI / 4, Math.PI / 3, 8, Vector3.Zero(), this.scene);
    this.camera.attachControl(canvas, true);
    this.camera.lowerRadiusLimit = 0.05;
    this.camera.wheelPrecision = 45;
    this.camera.panningSensibility = 120;
    this.camera.useAutoRotationBehavior = false;
    this.camera.minZ = 0.01;
    this.camera.maxZ = 100000;

    const ambientLight = new HemisphericLight("EditorAmbientLight", new Vector3(0.25, 1, 0.35), this.scene);
    ambientLight.intensity = 1.15;
    ambientLight.groundColor = Color3.FromHexString("#c8d2dc");

    const keyLight = new DirectionalLight("EditorKeyLight", new Vector3(-0.45, -0.85, -0.35), this.scene);
    keyLight.intensity = 1.35;

    const fillLight = new DirectionalLight("EditorFillLight", new Vector3(0.7, -0.35, 0.55), this.scene);
    fillLight.intensity = 0.45;

    this.selectedLayer = new HighlightLayer("SelectedObject", this.scene);
    this.hoverLayer = new HighlightLayer("HoveredObject", this.scene);

    this.engine.runRenderLoop(() => this.scene.render());
    window.addEventListener("resize", () => this.engine.resize());
  }

  getEditableMeshes(): EditableMesh[] {
    return this.scene.meshes.filter((mesh): mesh is EditableMesh => {
      const metadata = mesh.metadata;
      return mesh instanceof Mesh && Boolean(metadata?.editorId) && !metadata.editorHelper && !metadata.deleted;
    });
  }

  getMeshById(id: string): EditableMesh | null {
    return this.getEditableMeshes().find((mesh) => mesh.metadata.editorId === id) ?? null;
  }

  clearModel(): void {
    this.clearHighlights();
    for (const mesh of [...this.scene.meshes]) {
      if (!mesh.metadata?.editorHelper) {
        mesh.dispose(false, true);
      }
    }
  }

  setSelectedMesh(mesh: Mesh | null): void {
    if (this.selectedMesh) {
      this.selectedLayer.removeMesh(this.selectedMesh);
    }

    this.selectedMesh = mesh;

    if (mesh) {
      this.selectedLayer.addMesh(mesh, Color3.FromHexString("#1f7aff"));
    }
  }

  setHoveredMesh(mesh: Mesh | null): void {
    if (this.hoveredMesh === mesh) {
      return;
    }

    if (this.hoveredMesh) {
      this.hoverLayer.removeMesh(this.hoveredMesh);
    }

    this.hoveredMesh = mesh;

    if (mesh && mesh !== this.selectedMesh) {
      this.hoverLayer.addMesh(mesh, Color3.FromHexString("#ffbf47"));
    }
  }

  clearHighlights(): void {
    if (this.selectedMesh) {
      this.selectedLayer.removeMesh(this.selectedMesh);
    }
    if (this.hoveredMesh) {
      this.hoverLayer.removeMesh(this.hoveredMesh);
    }
    this.selectedMesh = null;
    this.hoveredMesh = null;
  }

  focusMesh(mesh: Mesh | null): void {
    if (!mesh) {
      this.frameAll();
      return;
    }

    mesh.computeWorldMatrix(true);
    const boundingBox = mesh.getBoundingInfo().boundingBox;
    const center = boundingBox.centerWorld.clone();
    const size = boundingBox.extendSizeWorld.length() * 2;

    this.camera.setTarget(center);
    this.camera.radius = Math.max(size * 1.8, 0.35);
  }

  frameAll(): void {
    const meshes = this.getEditableMeshes().filter((mesh) => mesh.isEnabled());
    if (meshes.length === 0) {
      this.camera.setTarget(Vector3.Zero());
      this.camera.radius = 8;
      return;
    }

    let min = new Vector3(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
    let max = new Vector3(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY);

    for (const mesh of meshes) {
      mesh.computeWorldMatrix(true);
      const box = mesh.getBoundingInfo().boundingBox;
      min = Vector3.Minimize(min, box.minimumWorld);
      max = Vector3.Maximize(max, box.maximumWorld);
    }

    const center = min.add(max).scale(0.5);
    const size = max.subtract(min).length();
    this.camera.setTarget(center);
    this.camera.radius = Math.max(size * 1.2, 1);
  }

  panTarget(x: number, y: number): void {
    const right = this.camera.getDirection(Vector3.Right());
    const up = this.camera.getDirection(Vector3.Up());
    const speed = Math.max(this.camera.radius * 0.025, 0.02);
    this.camera.target.addInPlace(right.scale(x * speed));
    this.camera.target.addInPlace(up.scale(y * speed));
  }
}
