import { Vector3 } from "@babylonjs/core";
import type { EditableMesh, EditorCommand, ResizeDimensions } from "./types";

export class TransformService {
  getDimensions(mesh: EditableMesh): ResizeDimensions {
    mesh.computeWorldMatrix(true);
    const size = mesh.getBoundingInfo().boundingBox.extendSizeWorld.scale(2);

    return {
      widthX: this.round(size.x),
      heightY: this.round(size.y),
      depthZ: this.round(size.z),
    };
  }

  createResizeCommand(mesh: EditableMesh, target: ResizeDimensions, lockProportions: boolean): EditorCommand {
    const previousScaling = mesh.scaling.clone();
    const previousDimensions = this.getDimensions(mesh);

    return {
      label: `Resize ${mesh.name}`,
      do: () => this.resizeMeshToDimensions(mesh, target, lockProportions),
      undo: () => {
        mesh.scaling.copyFrom(previousScaling);
        mesh.refreshBoundingInfo();
      },
    };
  }

  resizeMeshToDimensions(mesh: EditableMesh, target: ResizeDimensions, lockProportions: boolean): void {
    const current = this.getDimensions(mesh);
    const ratios = new Vector3(
      this.safeRatio(target.widthX, current.widthX),
      this.safeRatio(target.heightY, current.heightY),
      this.safeRatio(target.depthZ, current.depthZ),
    );

    if (lockProportions) {
      const ratio = Math.min(ratios.x, ratios.y, ratios.z);
      mesh.scaling.multiplyInPlace(new Vector3(ratio, ratio, ratio));
    } else {
      mesh.scaling.multiplyInPlace(ratios);
    }

    mesh.refreshBoundingInfo();
  }

  private safeRatio(target: number, current: number): number {
    if (!Number.isFinite(target) || target <= 0 || current <= 0) {
      return 1;
    }
    return target / current;
  }

  private round(value: number): number {
    return Math.round(value * 1000) / 1000;
  }
}
