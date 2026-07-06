export class StatusBar {
  readonly element = document.createElement("footer");

  constructor() {
    this.element.className = "status-bar";
  }

  render(status: string): void {
    this.element.textContent = `Status: ${status}`;
  }
}
