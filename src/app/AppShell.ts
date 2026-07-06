import { EditorState } from "../editor/EditorState";
import { ExportService } from "../editor/ExportService";
import { GeometryEditService } from "../editor/GeometryEditService";
import { ImportService } from "../editor/ImportService";
import { ObjectListService } from "../editor/ObjectListService";
import { SceneController } from "../editor/SceneController";
import { SelectionService } from "../editor/SelectionService";
import { TextureUsageService } from "../editor/TextureUsageService";
import { TransformService } from "../editor/TransformService";
import { UndoService } from "../editor/UndoService";
import type { EditMode, EditableMesh, ResizeDimensions } from "../editor/types";
import { Inspector } from "../ui/Inspector";
import { ObjectPanel } from "../ui/ObjectPanel";
import { StatusBar } from "../ui/StatusBar";
import { Toolbar } from "../ui/Toolbar";

export class AppShell {
  private readonly state = new EditorState();
  private readonly fileInput = document.createElement("input");
  private readonly canvas = document.createElement("canvas");
  private readonly viewport = document.createElement("main");
  private readonly sceneController = new SceneController(this.canvas);
  private readonly importService = new ImportService(this.sceneController);
  private readonly objectListService = new ObjectListService(this.sceneController);
  private readonly textureUsageService = new TextureUsageService(this.sceneController);
  private readonly transformService = new TransformService();
  private readonly exportService = new ExportService(this.sceneController, this.textureUsageService);
  private readonly undoService = new UndoService(() => this.syncUndoRedo());
  private readonly geometryService: GeometryEditService;
  private selectionService!: SelectionService;
  private readonly toolbar: Toolbar;
  private readonly objectPanel: ObjectPanel;
  private readonly inspector: Inspector;
  private readonly statusBar = new StatusBar();
  private lockProportions = false;

  constructor(root: HTMLElement) {
    this.geometryService = new GeometryEditService(this.sceneController, this.state, () => this.selectionService.selectedMesh);
    this.selectionService = new SelectionService(this.sceneController, this.state, () => this.geometryService);

    this.toolbar = new Toolbar({
      open: () => this.fileInput.click(),
      save: () => void this.save(),
      undo: () => void this.undo(),
      redo: () => void this.redo(),
      setMode: (mode) => this.setMode(mode),
    });

    this.objectPanel = new ObjectPanel({
      select: (id) => this.selectionService.selectMeshById(id),
      toggleVisible: (id, visible) => this.toggleVisible(id, visible),
      toggleLocked: (id, locked) => this.toggleLocked(id, locked),
    });

    this.inspector = new Inspector({
      deleteObject: () => void this.deleteSelectedObject(),
      deletePoints: () => void this.deleteSelectedPoints(),
      clearPoints: () => this.geometryService.clearPointSelection(),
      focus: () => this.sceneController.focusMesh(this.selectionService.selectedMesh),
      applySize: (dimensions, lock) => void this.applySize(dimensions, lock),
      setLockProportions: (value) => (this.lockProportions = value),
    });

    this.buildLayout(root);
    this.bindEvents();
    this.state.subscribe(() => this.render());
  }

  private buildLayout(root: HTMLElement): void {
    this.fileInput.type = "file";
    this.fileInput.accept = ".glb,model/gltf-binary";
    this.fileInput.className = "visually-hidden";

    this.viewport.className = "viewport";
    this.canvas.className = "viewport-canvas";
    this.viewport.append(this.canvas);

    const editor = document.createElement("div");
    editor.className = "editor-shell";
    editor.append(this.toolbar.element, this.objectPanel.element, this.viewport, this.inspector.element, this.statusBar.element, this.fileInput);
    root.append(editor);
  }

  private bindEvents(): void {
    this.fileInput.addEventListener("change", () => {
      const file = this.fileInput.files?.[0];
      if (file) {
        void this.openFile(file);
      }
      this.fileInput.value = "";
    });

    this.viewport.addEventListener("dragover", (event) => {
      event.preventDefault();
      this.viewport.classList.add("is-dragging");
    });

    this.viewport.addEventListener("dragleave", () => this.viewport.classList.remove("is-dragging"));

    this.viewport.addEventListener("drop", (event) => {
      event.preventDefault();
      this.viewport.classList.remove("is-dragging");
      const file = [...(event.dataTransfer?.files ?? [])].find((candidate) => candidate.name.toLowerCase().endsWith(".glb"));
      if (file) {
        void this.openFile(file);
      }
    });

    this.canvas.addEventListener("pointerdown", (event) => {
      if (event.button === 0 && this.state.snapshot.activeMode !== "navigate") {
        this.selectionService.handlePointerPick(event.offsetX, event.offsetY);
      }
    });

    this.canvas.addEventListener("pointermove", (event) => this.selectionService.handlePointerHover(event.offsetX, event.offsetY));

    this.canvas.addEventListener("dblclick", () => this.sceneController.focusMesh(this.selectionService.selectedMesh));

    window.addEventListener("keydown", (event) => void this.handleKeyDown(event));
  }

  private async openFile(file: File): Promise<void> {
    console.info("[SimpleGLBEditor] open:start", {
      name: file.name,
      size: file.size,
      type: file.type,
    });

    if (file.size > 100 * 1024 * 1024 && !confirm("This file is large and may be slow in the browser. Continue?")) {
      console.info("[SimpleGLBEditor] open:canceled-large-file");
      return;
    }

    try {
      this.state.setStatus("Opening GLB...");
      const objectCount = await this.importService.loadGlbFile(file);
      this.state.setFileName(file.name);
      this.state.setDirty(false);
      this.selectionService.clearSelection();
      this.undoService.clear();
      this.state.setStatus(`Opened ${file.name}. Found ${objectCount} objects.`);
      console.info("[SimpleGLBEditor] open:done", {
        name: file.name,
        objects: objectCount,
        meshes: this.sceneController.scene.meshes.length,
        materials: this.sceneController.scene.materials.length,
        textures: this.sceneController.scene.textures.length,
      });
    } catch (error) {
      console.error("[SimpleGLBEditor] open:error", error);
      this.state.setStatus("Could not open this GLB file. The file may be damaged or use features this editor does not support.");
    }
  }

  private setMode(mode: EditMode): void {
    if (mode === "point") {
      const problem = this.geometryService.canPointEdit(this.selectionService.selectedMesh);
      if (problem) {
        this.state.setStatus(problem);
        return;
      }
    }

    this.state.setMode(mode);
    if (mode === "point") {
      this.geometryService.refreshPointMarkers();
    } else {
      this.geometryService.clearPointMarkers();
    }
  }

  private async deleteSelectedObject(): Promise<void> {
    const mesh = this.selectionService.selectedMesh;
    if (!mesh || mesh.metadata.locked) {
      this.state.setStatus("No unlocked object is selected.");
      return;
    }

    console.info("[SimpleGLBEditor] delete-object:start", {
      name: mesh.name,
      id: mesh.metadata.editorId,
      vertices: mesh.getTotalVertices(),
      indices: mesh.getTotalIndices(),
    });

    await this.undoService.run(this.geometryService.createDeleteMeshesCommand([mesh]));
    this.selectionService.clearSelection();
    this.state.setDirty(true);

    const summary = this.textureUsageService.getCleanupSummary();
    this.state.setStatus(
      `Deleted ${mesh.name}. ${summary.unusedMaterials} unused materials and ${summary.unusedTextures} unused textures will be left out when you save.`,
    );
    console.info("[SimpleGLBEditor] delete-object:done", summary);
  }

  private async deleteSelectedPoints(): Promise<void> {
    const mesh = this.selectionService.selectedMesh;
    const points = this.state.snapshot.selection.selectedPointIndices;
    if (!mesh || points.length === 0) {
      this.state.setStatus("Select points before deleting them.");
      return;
    }

    const problem = this.geometryService.canPointEdit(mesh);
    if (problem) {
      this.state.setStatus(problem);
      return;
    }

    await this.undoService.run(this.geometryService.createDeletePointsCommand(mesh, points));
    this.state.setDirty(true);
    this.state.setStatus(`Deleted ${points.length} selected points and their connected triangles.`);
  }

  private async applySize(dimensions: ResizeDimensions, lockProportions: boolean): Promise<void> {
    const mesh = this.selectionService.selectedMesh;
    if (!mesh) {
      this.state.setStatus("Select one object before applying size.");
      return;
    }

    if (Object.values(dimensions).some((value) => !Number.isFinite(value) || value <= 0)) {
      this.state.setStatus("Enter positive size values before applying size.");
      return;
    }

    await this.undoService.run(this.transformService.createResizeCommand(mesh, dimensions, lockProportions));
    this.geometryService.refreshPointMarkers();
    this.state.setDirty(true);
    this.state.setStatus(`Resized ${mesh.name}.`);
  }

  private async save(): Promise<void> {
    if (!this.state.snapshot.fileName) {
      this.state.setStatus("Open a GLB file before saving.");
      return;
    }

    console.info("[SimpleGLBEditor] save-click", {
      fileName: this.state.snapshot.fileName,
      meshes: this.sceneController.scene.meshes.length,
      editableMeshes: this.sceneController.getEditableMeshes().length,
    });

    try {
      this.geometryService.clearPointMarkers();
      const result = await this.exportService.saveGlb(this.state.snapshot.fileName);
      this.state.setDirty(false);
      this.state.setStatus(`Downloaded ${result.outputName} (${this.formatBytes(result.bytes)}).`);
      console.info("[SimpleGLBEditor] save:done", result);
      this.geometryService.refreshPointMarkers();
    } catch (error) {
      console.error("[SimpleGLBEditor] save:error", error);
      if (error instanceof DOMException && error.name === "AbortError") {
        this.state.setStatus("Save was canceled.");
      } else if (error instanceof Error && error.message) {
        this.state.setStatus(error.message);
      } else {
        this.state.setStatus("Save failed. Try reducing the file size or removing unsupported scene data.");
      }
      this.geometryService.refreshPointMarkers();
    }
  }

  private async undo(): Promise<void> {
    const label = await this.undoService.undo();
    if (label) {
      this.state.setDirty(true);
      this.state.setStatus(`Undid ${label}.`);
      this.geometryService.refreshPointMarkers();
    }
  }

  private async redo(): Promise<void> {
    const label = await this.undoService.redo();
    if (label) {
      this.state.setDirty(true);
      this.state.setStatus(`Redid ${label}.`);
      this.geometryService.refreshPointMarkers();
    }
  }

  private toggleVisible(id: string, visible: boolean): void {
    this.objectListService.setVisible(id, visible);
    const selectedMesh = this.selectionService.selectedMesh;
    if (selectedMesh?.metadata.editorId === id && !visible) {
      this.selectionService.clearSelection();
    }
    this.state.setDirty(true);
    this.state.setStatus(visible ? "Object is visible." : "Object is hidden.");
    this.render();
  }

  private toggleLocked(id: string, locked: boolean): void {
    this.objectListService.setLocked(id, locked);
    const selectedMesh = this.selectionService.selectedMesh;
    if (selectedMesh?.metadata.editorId === id && locked) {
      this.selectionService.clearSelection();
    }
    this.state.setStatus(locked ? "Object is locked." : "Object is unlocked.");
    this.render();
  }

  private async handleKeyDown(event: KeyboardEvent): Promise<void> {
    if (event.ctrlKey && event.key.toLowerCase() === "z") {
      event.preventDefault();
      await this.undo();
      return;
    }
    if (event.ctrlKey && event.key.toLowerCase() === "y") {
      event.preventDefault();
      await this.redo();
      return;
    }
    if (event.key === "Delete") {
      event.preventDefault();
      if (this.state.snapshot.activeMode === "point") {
        await this.deleteSelectedPoints();
      } else {
        await this.deleteSelectedObject();
      }
      return;
    }
    if (event.key === "Escape") {
      if (this.state.snapshot.activeMode === "point") {
        this.setMode("object");
      } else {
        this.selectionService.clearSelection();
      }
      return;
    }
    if (event.key.toLowerCase() === "f") {
      this.sceneController.focusMesh(this.selectionService.selectedMesh);
      return;
    }

    const arrowPan = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
    } as const;
    const pan = arrowPan[event.key as keyof typeof arrowPan];
    if (pan) {
      event.preventDefault();
      this.sceneController.panTarget(pan[0], pan[1]);
    }
  }

  private syncUndoRedo(): void {
    this.state.setUndoRedo(this.undoService.canUndo, this.undoService.canRedo);
  }

  private render(): void {
    const snapshot = this.state.snapshot;
    const selectedMesh = this.selectionService.selectedMesh;
    const items = this.objectListService.getItems(snapshot.selection.selectedMeshIds);

    this.toolbar.render(snapshot);
    this.objectPanel.render(items);
    this.inspector.render({
      mode: snapshot.activeMode,
      selectedName: selectedMesh?.name ?? null,
      selectedPointCount: snapshot.selection.selectedPointIndices.length,
      dimensions: selectedMesh ? this.transformService.getDimensions(selectedMesh) : null,
      lockProportions: this.lockProportions,
    });
    this.statusBar.render(snapshot.status);
  }

  private formatBytes(bytes: number): string {
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;
  }
}
