import { BaseTexture, Material, MultiMaterial } from "@babylonjs/core";
import type { SceneController } from "./SceneController";
import type { CleanupSummary } from "./types";

export class TextureUsageService {
  constructor(private readonly sceneController: SceneController) {}

  getCleanupSummary(): CleanupSummary {
    const usedMaterials = this.collectUsedMaterials();
    const usedTextures = this.collectTexturesFromMaterials(usedMaterials);
    const selectedByActiveMeshes = this.collectTextureUseCounts();

    return {
      unusedMaterials: this.sceneController.scene.materials.filter((material) => !material.metadata?.editorHelper && !usedMaterials.has(material)).length,
      unusedTextures: this.sceneController.scene.textures.filter((texture) => !usedTextures.has(texture)).length,
      keptSharedTextures: [...selectedByActiveMeshes.values()].filter((count) => count > 1).length,
    };
  }

  cleanupUnused(): CleanupSummary {
    const referencedMaterials = this.collectReferencedMaterials();
    const referencedTextures = this.collectTexturesFromMaterials(referencedMaterials);
    const summary = this.getCleanupSummary();

    for (const material of [...this.sceneController.scene.materials]) {
      if (!material.metadata?.editorHelper && !referencedMaterials.has(material)) {
        material.dispose(false, false);
      }
    }

    for (const texture of [...this.sceneController.scene.textures]) {
      if (!referencedTextures.has(texture)) {
        texture.dispose();
      }
    }

    return summary;
  }

  private collectUsedMaterials(): Set<Material> {
    const used = new Set<Material>();

    for (const mesh of this.sceneController.getEditableMeshes()) {
      if (!mesh.isEnabled() || mesh.metadata.hidden || !mesh.material) {
        continue;
      }

      if (mesh.material instanceof MultiMaterial) {
        for (const subMaterial of mesh.material.subMaterials) {
          if (subMaterial) {
            used.add(subMaterial);
          }
        }
      } else {
        used.add(mesh.material);
      }
    }

    return used;
  }

  private collectReferencedMaterials(): Set<Material> {
    const used = new Set<Material>();

    for (const mesh of this.sceneController.scene.meshes) {
      if (mesh.metadata?.editorHelper || !mesh.material) {
        continue;
      }

      if (mesh.material instanceof MultiMaterial) {
        for (const subMaterial of mesh.material.subMaterials) {
          if (subMaterial) {
            used.add(subMaterial);
          }
        }
      } else {
        used.add(mesh.material);
      }
    }

    return used;
  }

  private collectTexturesFromMaterials(materials: Set<Material>): Set<BaseTexture> {
    const used = new Set<BaseTexture>();

    for (const material of materials) {
      for (const texture of material.getActiveTextures()) {
        used.add(texture);
      }
    }

    return used;
  }

  private collectTextureUseCounts(): Map<BaseTexture, number> {
    const counts = new Map<BaseTexture, number>();

    for (const mesh of this.sceneController.getEditableMeshes()) {
      if (!mesh.isEnabled() || mesh.metadata.hidden || !mesh.material) {
        continue;
      }

      const materials = mesh.material instanceof MultiMaterial ? mesh.material.subMaterials : [mesh.material];
      const seenForMesh = new Set<BaseTexture>();

      for (const material of materials) {
        if (!material) {
          continue;
        }
        for (const texture of material.getActiveTextures()) {
          seenForMesh.add(texture);
        }
      }

      for (const texture of seenForMesh) {
        counts.set(texture, (counts.get(texture) ?? 0) + 1);
      }
    }

    return counts;
  }
}
