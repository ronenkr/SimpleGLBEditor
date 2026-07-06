import type { EditorCommand } from "./types";

export class UndoService {
  private undoStack: EditorCommand[] = [];
  private redoStack: EditorCommand[] = [];

  constructor(private readonly onChange: () => void) {}

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  async run(command: EditorCommand): Promise<void> {
    await command.do();
    this.undoStack.push(command);
    if (this.undoStack.length > 20) {
      this.undoStack.shift();
    }
    this.redoStack = [];
    this.onChange();
  }

  async undo(): Promise<string | null> {
    const command = this.undoStack.pop();
    if (!command) {
      return null;
    }

    await command.undo();
    this.redoStack.push(command);
    this.onChange();
    return command.label;
  }

  async redo(): Promise<string | null> {
    const command = this.redoStack.pop();
    if (!command) {
      return null;
    }

    await command.do();
    this.undoStack.push(command);
    this.onChange();
    return command.label;
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
    this.onChange();
  }
}
