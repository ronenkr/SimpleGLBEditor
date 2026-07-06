import type { EditMode, EditorStateSnapshot } from "./types";

type StateListener = (state: EditorStateSnapshot) => void;

export class EditorState {
  private state: EditorStateSnapshot = {
    fileName: null,
    activeMode: "object",
    selection: {
      selectedMeshIds: [],
      selectedPointIndices: [],
    },
    dirty: false,
    canUndo: false,
    canRedo: false,
    status: "Open a GLB file to begin.",
  };

  private listeners = new Set<StateListener>();

  get snapshot(): EditorStateSnapshot {
    return {
      ...this.state,
      selection: {
        selectedMeshIds: [...this.state.selection.selectedMeshIds],
        selectedPointIndices: [...this.state.selection.selectedPointIndices],
      },
    };
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => this.listeners.delete(listener);
  }

  setFileName(fileName: string | null): void {
    this.patch({ fileName });
  }

  setMode(activeMode: EditMode): void {
    this.patch({ activeMode });
  }

  setSelectedMeshIds(selectedMeshIds: string[]): void {
    this.patch({
      selection: {
        ...this.state.selection,
        selectedMeshIds,
      },
    });
  }

  setSelectedPointIndices(selectedPointIndices: number[]): void {
    this.patch({
      selection: {
        ...this.state.selection,
        selectedPointIndices,
      },
    });
  }

  setDirty(dirty: boolean): void {
    this.patch({ dirty });
  }

  setUndoRedo(canUndo: boolean, canRedo: boolean): void {
    this.patch({ canUndo, canRedo });
  }

  setStatus(status: string): void {
    this.patch({ status });
  }

  private patch(partial: Partial<EditorStateSnapshot>): void {
    this.state = {
      ...this.state,
      ...partial,
    };
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }
}
