import type { EditMode, ResizeDimensions } from "../editor/types";

type InspectorState = {
  mode: EditMode;
  selectedName: string | null;
  selectedPointCount: number;
  dimensions: ResizeDimensions | null;
  lockProportions: boolean;
};

type InspectorActions = {
  deleteObject(): void;
  deletePoints(): void;
  clearPoints(): void;
  focus(): void;
  applySize(dimensions: ResizeDimensions, lockProportions: boolean): void;
  setLockProportions(value: boolean): void;
};

export class Inspector {
  readonly element = document.createElement("section");
  private readonly sizeInputs = {
    widthX: document.createElement("input"),
    heightY: document.createElement("input"),
    depthZ: document.createElement("input"),
  };
  private readonly lockProportions = document.createElement("input");

  constructor(private readonly actions: InspectorActions) {
    this.element.className = "inspector";
    this.lockProportions.type = "checkbox";
    this.lockProportions.addEventListener("change", () => actions.setLockProportions(this.lockProportions.checked));

    for (const input of Object.values(this.sizeInputs)) {
      input.type = "number";
      input.step = "0.001";
      input.min = "0.001";
    }
  }

  render(state: InspectorState): void {
    this.element.replaceChildren();

    if (!state.selectedName) {
      const empty = document.createElement("p");
      empty.textContent = "No object selected. Click an object or choose one from the Objects panel.";
      this.element.append(empty);
      return;
    }

    const selected = document.createElement("strong");
    selected.textContent = state.mode === "point" ? `Selected mesh: ${state.selectedName}` : `Selected: ${state.selectedName}`;
    this.element.append(selected);

    if (state.mode === "point") {
      this.renderPointTools(state.selectedPointCount);
      return;
    }

    this.renderSizeTools(state.dimensions, state.lockProportions);
  }

  private renderPointTools(selectedPointCount: number): void {
    const count = document.createElement("span");
    count.textContent = `Selected points: ${selectedPointCount}`;

    const deletePoints = this.button("Delete Points", () => this.actions.deletePoints());
    deletePoints.disabled = selectedPointCount === 0;

    const clear = this.button("Clear Point Selection", () => this.actions.clearPoints());
    clear.disabled = selectedPointCount === 0;

    this.element.append(count, deletePoints, clear);
  }

  private renderSizeTools(dimensions: ResizeDimensions | null, lockProportions: boolean): void {
    if (dimensions) {
      this.sizeInputs.widthX.value = String(dimensions.widthX);
      this.sizeInputs.heightY.value = String(dimensions.heightY);
      this.sizeInputs.depthZ.value = String(dimensions.depthZ);
    }

    const width = this.field("Width X", this.sizeInputs.widthX);
    const height = this.field("Height Y", this.sizeInputs.heightY);
    const depth = this.field("Depth Z", this.sizeInputs.depthZ);

    this.lockProportions.checked = lockProportions;
    const lockLabel = document.createElement("label");
    lockLabel.className = "checkbox-field";
    lockLabel.append(this.lockProportions, document.createTextNode("Lock proportions"));

    const apply = this.button("Apply Size", () => {
      this.actions.applySize(
        {
          widthX: Number(this.sizeInputs.widthX.value),
          heightY: Number(this.sizeInputs.heightY.value),
          depthZ: Number(this.sizeInputs.depthZ.value),
        },
        this.lockProportions.checked,
      );
    });

    const focus = this.button("Focus", () => this.actions.focus());
    const deleteObject = this.button("Delete Object", () => this.actions.deleteObject());
    deleteObject.classList.add("danger");

    this.element.append(width, height, depth, lockLabel, apply, focus, deleteObject);
  }

  private field(labelText: string, input: HTMLInputElement): HTMLLabelElement {
    const label = document.createElement("label");
    label.textContent = labelText;
    label.append(input);
    return label;
  }

  private button(label: string, action: () => void): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", action);
    return button;
  }
}
