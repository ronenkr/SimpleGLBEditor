import {
  Color3,
  Mesh,
  MeshBuilder,
  StandardMaterial,
  VertexBuffer,
  VertexData,
  Vector3,
} from "@babylonjs/core";
import type { EditorState } from "./EditorState";
import type { SceneController } from "./SceneController";
import type { EditableMesh, EditorCommand } from "./types";

type GeometrySnapshot = {
  positions: number[];
  indices: number[];
  normals?: number[];
  uvs?: number[];
  colors?: number[];
  tangents?: number[];
};

export class GeometryEditService {
  private pointMarkers: Mesh[] = [];
  private readonly markerMaterial: StandardMaterial;
  private readonly selectedMarkerMaterial: StandardMaterial;

  constructor(
    private readonly sceneController: SceneController,
    private readonly state: EditorState,
    private readonly getSelectedMesh: () => EditableMesh | null,
  ) {
    this.markerMaterial = new StandardMaterial("PointMarker", sceneController.scene);
    this.markerMaterial.diffuseColor = Color3.FromHexString("#ffffff");
    this.markerMaterial.emissiveColor = Color3.FromHexString("#1f7aff");
    this.markerMaterial.metadata = { editorHelper: true };

    this.selectedMarkerMaterial = new StandardMaterial("SelectedPointMarker", sceneController.scene);
    this.selectedMarkerMaterial.diffuseColor = Color3.FromHexString("#ffca3a");
    this.selectedMarkerMaterial.emissiveColor = Color3.FromHexString("#ff7a00");
    this.selectedMarkerMaterial.metadata = { editorHelper: true };
  }

  createDeleteMeshesCommand(meshes: EditableMesh[]): EditorCommand {
    const affected = [...meshes];

    return {
      label: affected.length === 1 ? `Delete ${affected[0].name}` : `Delete ${affected.length} objects`,
      do: () => {
        for (const mesh of affected) {
          mesh.metadata.deleted = true;
          mesh.setEnabled(false);
          mesh.isPickable = false;
        }
      },
      undo: () => {
        for (const mesh of affected) {
          mesh.metadata.deleted = false;
          mesh.setEnabled(!mesh.metadata.hidden);
          mesh.isPickable = !mesh.metadata.hidden && !mesh.metadata.locked;
        }
      },
    };
  }

  canPointEdit(mesh: EditableMesh | null): string | null {
    if (!mesh) {
      return "Select one object before using Point Edit.";
    }
    if (mesh.skeleton || mesh.morphTargetManager || mesh.instances.length > 0 || mesh.thinInstanceCount > 0) {
      return "Point editing is disabled for this mesh because it uses bones or advanced deformation.";
    }
    if (mesh.getTotalVertices() > 20000) {
      return "Point editing is disabled for this mesh because it has more than 20,000 points.";
    }
    return null;
  }

  refreshPointMarkers(): void {
    this.clearPointMarkers();

    if (this.state.snapshot.activeMode !== "point") {
      return;
    }

    const mesh = this.getSelectedMesh();
    if (!mesh || this.canPointEdit(mesh)) {
      return;
    }

    const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
    if (!positions) {
      return;
    }

    mesh.computeWorldMatrix(true);
    const world = mesh.getWorldMatrix();
    const selected = new Set(this.state.snapshot.selection.selectedPointIndices);
    const markerSize = Math.max(mesh.getBoundingInfo().boundingBox.extendSizeWorld.length() * 0.018, 0.015);

    for (let index = 0; index < positions.length / 3; index += 1) {
      const marker = MeshBuilder.CreateSphere(`Point ${index}`, { diameter: markerSize, segments: 8 }, this.sceneController.scene);
      const local = Vector3.FromArray(positions, index * 3);
      marker.position = Vector3.TransformCoordinates(local, world);
      marker.billboardMode = Mesh.BILLBOARDMODE_ALL;
      marker.material = selected.has(index) ? this.selectedMarkerMaterial : this.markerMaterial;
      marker.metadata = {
        editorHelper: true,
        pointMarker: true,
        pointIndex: index,
      };
      marker.isPickable = true;
      this.pointMarkers.push(marker);
    }
  }

  clearPointMarkers(): void {
    for (const marker of this.pointMarkers) {
      marker.dispose();
    }
    this.pointMarkers = [];
  }

  togglePoint(pointIndex: number): void {
    const selected = new Set(this.state.snapshot.selection.selectedPointIndices);
    if (selected.has(pointIndex)) {
      selected.delete(pointIndex);
    } else {
      selected.add(pointIndex);
    }
    this.state.setSelectedPointIndices([...selected].sort((a, b) => a - b));
    this.refreshPointMarkers();
  }

  clearPointSelection(): void {
    this.state.setSelectedPointIndices([]);
    this.refreshPointMarkers();
  }

  createDeletePointsCommand(mesh: EditableMesh, pointIndices: number[]): EditorCommand {
    const before = this.takeGeometrySnapshot(mesh);
    const selected = new Set(pointIndices);
    const label = pointIndices.length === 1 ? "Delete 1 point" : `Delete ${pointIndices.length} points`;

    return {
      label,
      do: () => {
        this.applyPointDeletion(mesh, selected);
        this.state.setSelectedPointIndices([]);
        this.refreshPointMarkers();
      },
      undo: () => {
        this.restoreGeometrySnapshot(mesh, before);
        this.state.setSelectedPointIndices(pointIndices);
        this.refreshPointMarkers();
      },
    };
  }

  private takeGeometrySnapshot(mesh: Mesh): GeometrySnapshot {
    return {
      positions: [...(mesh.getVerticesData(VertexBuffer.PositionKind) ?? [])],
      indices: [...(mesh.getIndices() ?? [])],
      normals: this.cloneVertexBuffer(mesh, VertexBuffer.NormalKind),
      uvs: this.cloneVertexBuffer(mesh, VertexBuffer.UVKind),
      colors: this.cloneVertexBuffer(mesh, VertexBuffer.ColorKind),
      tangents: this.cloneVertexBuffer(mesh, VertexBuffer.TangentKind),
    };
  }

  private restoreGeometrySnapshot(mesh: Mesh, snapshot: GeometrySnapshot): void {
    const vertexData = new VertexData();
    vertexData.positions = snapshot.positions;
    vertexData.indices = snapshot.indices;
    if (snapshot.normals) {
      vertexData.normals = snapshot.normals;
    }
    if (snapshot.uvs) {
      vertexData.uvs = snapshot.uvs;
    }
    if (snapshot.colors) {
      vertexData.colors = snapshot.colors;
    }
    if (snapshot.tangents) {
      vertexData.tangents = snapshot.tangents;
    }
    vertexData.applyToMesh(mesh, true);
    mesh.refreshBoundingInfo();
  }

  private applyPointDeletion(mesh: Mesh, selected: Set<number>): void {
    const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
    const indices = mesh.getIndices() ?? [];

    if (!positions || indices.length < 3) {
      return;
    }

    const keptTriangles: number[] = [];
    const usedVertices = new Set<number>();

    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i];
      const b = indices[i + 1];
      const c = indices[i + 2];

      if (selected.has(a) || selected.has(b) || selected.has(c)) {
        continue;
      }

      keptTriangles.push(a, b, c);
      usedVertices.add(a);
      usedVertices.add(b);
      usedVertices.add(c);
    }

    const sortedVertices = [...usedVertices].sort((a, b) => a - b);
    const remap = new Map<number, number>();
    sortedVertices.forEach((oldIndex, newIndex) => remap.set(oldIndex, newIndex));

    const newPositions = this.rebuildAttribute(positions, sortedVertices, 3);
    const newIndices = keptTriangles.map((oldIndex) => remap.get(oldIndex) ?? 0);
    const newNormals: number[] = [];

    VertexData.ComputeNormals(newPositions, newIndices, newNormals);

    const vertexData = new VertexData();
    vertexData.positions = newPositions;
    vertexData.indices = newIndices;
    vertexData.normals = newNormals;
    const uvs = this.rebuildOptionalAttribute(mesh, VertexBuffer.UVKind, sortedVertices, 2);
    const colors = this.rebuildOptionalAttribute(mesh, VertexBuffer.ColorKind, sortedVertices, 4);
    const tangents = this.rebuildOptionalAttribute(mesh, VertexBuffer.TangentKind, sortedVertices, 4);

    if (uvs) {
      vertexData.uvs = uvs;
    }
    if (colors) {
      vertexData.colors = colors;
    }
    if (tangents) {
      vertexData.tangents = tangents;
    }

    vertexData.applyToMesh(mesh, true);
    mesh.refreshBoundingInfo();
  }

  private cloneVertexBuffer(mesh: Mesh, kind: string): number[] | undefined {
    const source = mesh.getVerticesData(kind);
    return source ? [...source] : undefined;
  }

  private rebuildOptionalAttribute(mesh: Mesh, kind: string, vertices: number[], stride: number): number[] | undefined {
    const source = mesh.getVerticesData(kind);
    if (!source) {
      return undefined;
    }
    return this.rebuildAttribute(source, vertices, stride);
  }

  private rebuildAttribute(source: ArrayLike<number>, vertices: number[], stride: number): number[] {
    const output: number[] = [];
    for (const vertexIndex of vertices) {
      const offset = vertexIndex * stride;
      for (let component = 0; component < stride; component += 1) {
        output.push(source[offset + component]);
      }
    }
    return output;
  }
}
