import type { EditMode, EditorStateSnapshot } from "../editor/types";

type ToolbarActions = {
  open(): void;
  save(): void;
  undo(): void;
  redo(): void;
  setMode(mode: EditMode): void;
};

export class Toolbar {
  readonly element = document.createElement("header");
  private readonly buttons = new Map<string, HTMLButtonElement>();

  constructor(private readonly actions: ToolbarActions) {
    this.element.className = "toolbar";
    this.addButton("Open GLB", () => actions.open());
    this.addButton("Save GLB", () => actions.save());
    this.addButton("Undo", () => actions.undo());
    this.addButton("Redo", () => actions.redo());
    this.addModeButton("Navigate", "navigate");
    this.addModeButton("Object", "object");
    this.addModeButton("Point Edit", "point");
    this.addModeButton("Size", "size");
  }

  render(state: EditorStateSnapshot): void {
    this.buttons.get("Undo")!.disabled = !state.canUndo;
    this.buttons.get("Redo")!.disabled = !state.canRedo;
    this.buttons.get("Save GLB")!.disabled = !state.fileName;

    for (const mode of ["navigate", "object", "point", "size"] as EditMode[]) {
      const button = this.buttons.get(mode);
      if (button) {
        button.classList.toggle("is-active", state.activeMode === mode);
      }
    }
  }

  private addModeButton(label: string, mode: EditMode): void {
    const button = this.addButton(label, () => this.actions.setMode(mode));
    button.title = label;
    this.buttons.set(mode, button);
  }

  private addButton(label: string, onClick: () => void): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", onClick);
    this.element.append(button);
    this.buttons.set(label, button);
    return button;
  }
}
