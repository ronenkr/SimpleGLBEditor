import type { ObjectListItem } from "../editor/types";

type ObjectPanelActions = {
  select(id: string): void;
  toggleVisible(id: string, visible: boolean): void;
  toggleLocked(id: string, locked: boolean): void;
};

export class ObjectPanel {
  readonly element = document.createElement("aside");
  private readonly list = document.createElement("div");

  constructor(private readonly actions: ObjectPanelActions) {
    this.element.className = "object-panel";
    const title = document.createElement("h2");
    title.textContent = "Objects";
    this.list.className = "object-list";
    this.element.append(title, this.list);
  }

  render(items: ObjectListItem[]): void {
    this.list.replaceChildren();

    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "No objects loaded.";
      this.list.append(empty);
      return;
    }

    for (const item of items) {
      const row = document.createElement("div");
      row.className = "object-row";
      row.classList.toggle("is-selected", item.selected);
      row.addEventListener("click", () => this.actions.select(item.id));

      const visible = document.createElement("button");
      visible.type = "button";
      visible.textContent = item.visible ? "Hide" : "Show";
      visible.title = item.visible ? "Hide" : "Show";
      visible.addEventListener("click", (event) => {
        event.stopPropagation();
        this.actions.toggleVisible(item.id, !item.visible);
      });

      const lock = document.createElement("button");
      lock.type = "button";
      lock.textContent = item.locked ? "Unlock" : "Lock";
      lock.title = item.locked ? "Unlock" : "Lock";
      lock.addEventListener("click", (event) => {
        event.stopPropagation();
        this.actions.toggleLocked(item.id, !item.locked);
      });

      const name = document.createElement("span");
      name.className = "object-name";
      name.textContent = item.name;
      name.title = `${item.vertexCount} points, ${item.triangleCount} triangles`;

      row.append(visible, lock, name);
      this.list.append(row);
    }
  }
}
