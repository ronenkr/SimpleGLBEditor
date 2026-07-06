import { GLTF2Export } from "@babylonjs/serializers/glTF";
import type { AbstractMesh, Node } from "@babylonjs/core";
import type { SceneController } from "./SceneController";
import type { TextureUsageService } from "./TextureUsageService";

type DetachedMesh = {
  mesh: AbstractMesh;
  parent: Node | null;
};

export class ExportService {
  constructor(
    private readonly sceneController: SceneController,
    private readonly textureUsageService: TextureUsageService,
  ) {}

  async saveGlb(originalFileName: string | null): Promise<{ outputName: string; method: "downloaded"; bytes: number }> {
    const outputName = this.getOutputName(originalFileName);

    this.log("save:start", {
      outputName,
      meshes: this.sceneController.scene.meshes.length,
      materials: this.sceneController.scene.materials.length,
      textures: this.sceneController.scene.textures.length,
    });

    this.log("cleanup:start");
    this.textureUsageService.cleanupUnused();
    this.log("cleanup:done", {
      meshes: this.sceneController.scene.meshes.length,
      materials: this.sceneController.scene.materials.length,
      textures: this.sceneController.scene.textures.length,
    });

    const meshState = this.sceneController.scene.meshes.map((mesh) => ({
      mesh,
      enabled: mesh.isEnabled(),
      visible: mesh.isVisible,
      pickable: mesh.isPickable,
    }));
    const removedMeshes = this.detachMeshesExcludedFromExport();
    this.log("export:detached-excluded-meshes", {
      removed: removedMeshes.length,
      remaining: this.sceneController.scene.meshes.length,
      removedNames: removedMeshes.map((entry) => entry.mesh.name),
    });

    const exportStart = performance.now();
    let progressLog: number | null = window.setInterval(() => {
      this.log("export:babylon:still-working", {
        elapsedSeconds: Math.round((performance.now() - exportStart) / 1000),
        sceneMeshes: this.sceneController.scene.meshes.length,
      });
    }, 5000);

    try {
      this.log("export:babylon:start", {
        exportWithoutWaitingForScene: true,
      });
      const glb = await GLTF2Export.GLBAsync(this.sceneController.scene, outputName.replace(/\.glb$/i, ""), {
        exportWithoutWaitingForScene: true,
        shouldExportNode: (node) => {
          const metadata = node.metadata;
          return !metadata?.editorHelper && !metadata?.deleted && !metadata?.hidden;
        },
      });
      if (progressLog !== null) {
        window.clearInterval(progressLog);
        progressLog = null;
      }
      this.log("export:babylon:done", {
        elapsedSeconds: Math.round((performance.now() - exportStart) / 100) / 10,
        files: Object.entries(glb.files).map(([name, value]) => ({
          name,
          size: value instanceof Blob ? value.size : value.length,
          type: value instanceof Blob ? value.type : "string",
        })),
      });

      const blob = this.getGlbBlob(glb.files);
      this.log("export:blob", {
        size: blob.size,
        type: blob.type,
      });

      await this.assertValidGlb(blob);
      this.log("export:glb-header-valid", {
        size: blob.size,
      });

      this.downloadBlob(blob, outputName);
      this.log("download:triggered", {
        outputName,
        size: blob.size,
      });

      return { outputName, method: "downloaded", bytes: blob.size };
    } catch (error) {
      console.error("[SimpleGLBEditor] save:error", error);
      throw error;
    } finally {
      if (progressLog !== null) {
        window.clearInterval(progressLog);
      }

      for (const entry of removedMeshes) {
        if (!entry.mesh.isDisposed() && !this.sceneController.scene.meshes.includes(entry.mesh)) {
          this.sceneController.scene.addMesh(entry.mesh, false);
        }
        if (!entry.mesh.isDisposed()) {
          entry.mesh.parent = entry.parent;
        }
      }

      for (const state of meshState) {
        if (!state.mesh.isDisposed()) {
          state.mesh.setEnabled(state.enabled);
          state.mesh.isVisible = state.visible;
          state.mesh.isPickable = state.pickable;
        }
      }
      this.log("export:scene-restored", {
        meshes: this.sceneController.scene.meshes.length,
      });
    }
  }

  private detachMeshesExcludedFromExport(): DetachedMesh[] {
    const removedMeshes: DetachedMesh[] = [];

    for (const mesh of [...this.sceneController.scene.meshes]) {
      const metadata = mesh.metadata;
      if (metadata?.editorHelper || metadata?.deleted || metadata?.hidden) {
        const parent = mesh.parent;
        mesh.parent = null;
        this.sceneController.scene.removeMesh(mesh, false);
        removedMeshes.push({ mesh, parent });
      }
    }

    return removedMeshes;
  }

  private getGlbBlob(files: Record<string, string | Blob>): Blob {
    const file = Object.entries(files).find(([name]) => name.toLowerCase().endsWith(".glb"));
    if (!file) {
      throw new Error("The GLB exporter did not create a GLB file.");
    }

    const data = file[1];
    return data instanceof Blob ? data : new Blob([data], { type: "model/gltf-binary" });
  }

  private async assertValidGlb(blob: Blob): Promise<void> {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const view = new DataView(bytes.buffer);

    if (bytes.byteLength < 20) {
      throw new Error("The GLB exporter created an empty or incomplete file.");
    }

    const magic = view.getUint32(0, true);
    const version = view.getUint32(4, true);
    const declaredLength = view.getUint32(8, true);

    if (magic !== 0x46546c67 || version !== 2 || declaredLength !== bytes.byteLength) {
      throw new Error("The GLB exporter created an invalid file header.");
    }

    let offset = 12;
    while (offset < bytes.byteLength) {
      if (offset + 8 > bytes.byteLength) {
        throw new Error("The GLB exporter created an invalid chunk table.");
      }

      const chunkLength = view.getUint32(offset, true);
      offset += 8 + chunkLength;

      if (chunkLength % 4 !== 0 || offset > bytes.byteLength) {
        throw new Error("The GLB exporter created an invalid chunk length.");
      }
    }
  }

  private downloadBlob(blob: Blob, outputName: string): void {
    const url = URL.createObjectURL(blob);
    (window as Window & { simpleGlbEditorLastDownload?: { fileName: string; url: string; size: number; blob: Blob } }).simpleGlbEditorLastDownload = {
      fileName: outputName,
      url,
      size: blob.size,
      blob,
    };

    const link = document.createElement("a");
    link.href = url;
    link.download = outputName;
    link.rel = "noopener";
    link.style.display = "none";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);
  }

  private getOutputName(fileName: string | null): string {
    const baseName = (fileName || "edited-model").replace(/\.glb$/i, "");
    return `${baseName}-edited.glb`;
  }

  private log(message: string, data?: unknown): void {
    if (data === undefined) {
      console.info(`[SimpleGLBEditor] ${message}`);
    } else {
      console.info(`[SimpleGLBEditor] ${message}`, data);
    }
  }
}
