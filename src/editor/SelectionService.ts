import { Mesh } from "@babylonjs/core";
import type { EditorState } from "./EditorState";
import type { GeometryEditService } from "./GeometryEditService";
import type { SceneController } from "./SceneController";
import type { EditableMesh } from "./types";

export class SelectionService {
  constructor(
    private readonly sceneController: SceneController,
    private readonly state: EditorState,
    private readonly getGeometryService: () => GeometryEditService,
  ) {}

  get selectedMesh(): EditableMesh | null {
    const id = this.state.snapshot.selection.selectedMeshIds[0];
    return id ? this.sceneController.getMeshById(id) : null;
  }

  selectMesh(mesh: EditableMesh | null): void {
    if (!mesh || mesh.metadata.locked || mesh.metadata.hidden) {
      this.clearSelection();
      return;
    }

    this.state.setSelectedMeshIds([mesh.metadata.editorId]);
    this.state.setSelectedPointIndices([]);
    this.sceneController.setSelectedMesh(mesh);
    this.getGeometryService().refreshPointMarkers();
  }

  selectMeshById(id: string): void {
    this.selectMesh(this.sceneController.getMeshById(id));
  }

  clearSelection(): void {
    this.state.setSelectedMeshIds([]);
    this.state.setSelectedPointIndices([]);
    this.sceneController.setSelectedMesh(null);
    this.getGeometryService().clearPointMarkers();
  }

  handlePointerPick(x: number, y: number): void {
    const pick = this.sceneController.scene.pick(x, y, (mesh) => {
      if (!(mesh instanceof Mesh)) {
        return false;
      }

      if (mesh.metadata?.pointMarker) {
        return true;
      }

      return Boolean(mesh.metadata?.editorId) && !mesh.metadata.editorHelper && !mesh.metadata.locked && !mesh.metadata.hidden;
    });

    const pickedMesh = pick?.pickedMesh;

    if (pickedMesh?.metadata?.pointMarker && typeof pickedMesh.metadata.pointIndex === "number") {
      this.getGeometryService().togglePoint(pickedMesh.metadata.pointIndex);
      return;
    }

    if (pickedMesh instanceof Mesh && pickedMesh.metadata?.editorId) {
      this.selectMesh(pickedMesh as EditableMesh);
      return;
    }

    this.clearSelection();
  }

  handlePointerHover(x: number, y: number): void {
    const pick = this.sceneController.scene.pick(x, y, (mesh) => {
      return mesh instanceof Mesh && Boolean(mesh.metadata?.editorId) && !mesh.metadata.editorHelper && !mesh.metadata.locked && !mesh.metadata.hidden;
    });
    this.sceneController.setHoveredMesh(pick?.pickedMesh instanceof Mesh ? pick.pickedMesh : null);
  }
}
