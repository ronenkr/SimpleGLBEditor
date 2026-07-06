import { Mesh } from "@babylonjs/core";
import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader";
import "@babylonjs/loaders/glTF";
import type { SceneController } from "./SceneController";

export class ImportService {
  constructor(private readonly sceneController: SceneController) {}

  async loadGlbFile(file: File): Promise<number> {
    this.sceneController.clearModel();

    const result = await ImportMeshAsync(file, this.sceneController.scene);
    let count = 0;

    for (const mesh of result.meshes) {
      if (mesh instanceof Mesh && mesh.getTotalVertices() > 0) {
        mesh.metadata = {
          ...(mesh.metadata ?? {}),
          editorId: crypto.randomUUID(),
          originalName: mesh.name || "Object",
          hidden: false,
          locked: false,
          deleted: false,
        };
        mesh.isPickable = true;
        count += 1;
      }
    }

    this.sceneController.frameAll();
    return count;
  }
}
