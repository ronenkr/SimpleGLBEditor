import type { SceneController } from "./SceneController";
import type { ObjectListItem } from "./types";

export class ObjectListService {
  constructor(private readonly sceneController: SceneController) {}

  getItems(selectedMeshIds: string[]): ObjectListItem[] {
    const selected = new Set(selectedMeshIds);

    return this.sceneController.getEditableMeshes().map((mesh) => ({
      id: mesh.metadata.editorId,
      name: mesh.name || mesh.metadata.originalName || "Object",
      visible: mesh.isVisible && mesh.isEnabled() && !mesh.metadata.hidden,
      locked: Boolean(mesh.metadata.locked),
      selected: selected.has(mesh.metadata.editorId),
      vertexCount: mesh.getTotalVertices(),
      triangleCount: Math.floor((mesh.getTotalIndices() || 0) / 3),
    }));
  }

  setVisible(id: string, visible: boolean): void {
    const mesh = this.sceneController.getMeshById(id);
    if (!mesh) {
      return;
    }
    mesh.metadata.hidden = !visible;
    mesh.isVisible = visible;
    mesh.isPickable = visible && !mesh.metadata.locked;
  }

  setLocked(id: string, locked: boolean): void {
    const mesh = this.sceneController.getMeshById(id);
    if (!mesh) {
      return;
    }
    mesh.metadata.locked = locked;
    mesh.isPickable = !locked && !mesh.metadata.hidden;
  }
}
