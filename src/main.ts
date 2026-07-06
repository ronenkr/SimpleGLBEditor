import { AppShell } from "./app/AppShell";
import "./styles/editor.css";

const root = document.querySelector<HTMLDivElement>("#app");

if (!root) {
  throw new Error("App root was not found.");
}

new AppShell(root);
