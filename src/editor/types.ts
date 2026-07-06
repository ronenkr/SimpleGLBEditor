import type { Mesh } from "@babylonjs/core";

export type EditMode = "navigate" | "object" | "point" | "size";

export type EditorMeshMetadata = {
  editorId: string;
  originalName: string;
  locked?: boolean;
  hidden?: boolean;
  deleted?: boolean;
  editorHelper?: boolean;
  pointMarker?: boolean;
  pointIndex?: number;
};

export type SelectionState = {
  selectedMeshIds: string[];
  selectedPointIndices: number[];
};

export type EditorStateSnapshot = {
  fileName: string | null;
  activeMode: EditMode;
  selection: SelectionState;
  dirty: boolean;
  canUndo: boolean;
  canRedo: boolean;
  status: string;
};

export type ObjectListItem = {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  selected: boolean;
  vertexCount: number;
  triangleCount: number;
};

export type EditorCommand = {
  label: string;
  do(): void | Promise<void>;
  undo(): void | Promise<void>;
};

export type CleanupSummary = {
  unusedMaterials: number;
  unusedTextures: number;
  keptSharedTextures: number;
};

export type ResizeDimensions = {
  widthX: number;
  heightY: number;
  depthZ: number;
};

export type EditableMesh = Mesh & {
  metadata: EditorMeshMetadata;
};
