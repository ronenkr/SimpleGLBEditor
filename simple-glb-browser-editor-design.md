# Simple Browser GLB Editor — Design Document

## 1. Product Goal

Build a **simple, browser-only GLB editor** based on Babylon.js.

The editor is not a Blender replacement. It is a focused cleanup tool for people who want to quickly:

- Load a `.glb` file.
- Navigate the model/scene with mouse and keyboard.
- Select whole meshes/objects.
- Select mesh vertices, shown to the user as **points**.
- Delete selected meshes or selected points.
- Remove materials/textures that are no longer used.
- Resize one selected mesh by real dimensions.
- Export a new `.glb` file with the remaining meshes, materials, and textures.

Everything runs locally in the browser. The user’s GLB file is never uploaded to a server.

---

## 2. Main Design Principle

**Simplicity and intuitiveness are the highest priority.**

The editor must feel like a small utility, not a 3D DCC application.

### UX rules

1. **One viewport. One obvious toolbar. One inspector.**
2. **No hidden expert workflow.** Every major action must be visible as a button.
3. **Use plain words.** The UI should say `Object`, `Point`, `Size`, `Delete`, `Save GLB` instead of technical terms like node, vertex buffer, or transform matrix.
4. **Destructive actions must be safe.** Deleting something should support undo and should show what will be removed.
5. **The user should always know what is selected.** Selected meshes get a strong outline. Selected points get visible markers.
6. **Do not delete shared textures by mistake.** Only remove textures that are not used anywhere else in the scene.
7. **Save creates a new GLB.** The original file is never modified directly.

---

## 3. Intended User Flow

### Basic flow

1. User opens the web page.
2. User drags a `.glb` file into the viewport, or clicks `Open GLB`.
3. The model appears in the viewport.
4. User navigates with mouse and arrow keys.
5. User clicks an object to select it.
6. User presses `Delete Object`, or presses the `Delete` key.
7. App deletes the object and removes unused textures/materials.
8. User selects another object and resizes it in the `Size` panel.
9. User clicks `Save GLB`.
10. Browser downloads a new edited `.glb` file.

### Point editing flow

1. User selects one mesh.
2. User clicks `Point Edit`.
3. The selected mesh shows clickable points.
4. User clicks one or more points.
5. User clicks `Delete Points`.
6. App removes all triangles/faces that use those points.
7. Mesh is rebuilt and remains textured where geometry remains valid.
8. User saves the edited GLB.

---

## 4. Scope

## 4.1 MVP Scope

The first useful version should support:

- Load local `.glb` files.
- Orbit/pan/zoom camera navigation.
- Arrow-key movement.
- Mesh/object selection by clicking.
- Object list panel.
- Delete selected mesh/object.
- Safe cleanup of unused materials and textures.
- Resize selected mesh by width, height, and depth.
- Export edited scene as `.glb`.
- Undo last operation.
- Basic point/vertex selection for one selected mesh.
- Delete selected points by removing connected triangles.

## 4.2 Explicit Non-Goals for MVP

Do **not** include these in the first version:

- Full material editor.
- UV editor.
- Texture painting.
- Animation editing.
- Bone/skeleton editing.
- Morph target editing.
- Boolean operations.
- Sculpting.
- Complex modifier stack.
- Multi-document tabs.
- Cloud storage.
- User accounts.

The editor should stay small and fast.

---

## 5. Recommended Technical Stack

### Frontend

- **Vite**
- **TypeScript**
- **Plain HTML/CSS first**
- Optional later: React/Svelte only if the UI grows

Plain TypeScript is recommended for the first version because the UI is intentionally simple.

### Babylon.js packages

Use official Babylon.js packages:

```bash
npm install @babylonjs/core @babylonjs/loaders @babylonjs/serializers
```

Required imports:

```ts
import {
  Engine,
  Scene,
  ArcRotateCamera,
  Vector3,
  HemisphericLight,
  HighlightLayer,
  UtilityLayerRenderer,
  GizmoManager,
  Mesh,
  VertexBuffer,
  VertexData,
} from "@babylonjs/core";

import "@babylonjs/loaders/glTF";
import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader";
import { GLTF2Export } from "@babylonjs/serializers/glTF";
```

### Why not use Babylon Lite for the editor?

The editor should use regular Babylon.js packages unless Babylon Lite includes the exact loader/exporter features needed. The editor needs:

- GLB loading.
- GLB exporting.
- Picking.
- Gizmos or transform helpers.
- Texture/material handling.
- Vertex buffer editing.

A runtime-only or game-focused subset may be too limited for an editor.

---

## 6. UI Layout

The UI should be intentionally boring and obvious.

```text
+--------------------------------------------------------------------------------+
| Open GLB | Save GLB | Undo | Redo | Navigate | Object | Point Edit | Size       |
+----------------------+---------------------------------------------------------+
| Objects              |                                                         |
|                      |                                                         |
| [ ] mesh_01          |                                                         |
| [x] mesh_02          |                  3D VIEWPORT                             |
| [ ] mesh_03          |                                                         |
|                      |                                                         |
+----------------------+---------------------------------------------------------+
| Selected: mesh_02    | Size X: [ 1.20 ]  Size Y: [ 0.80 ]  Size Z: [ 2.50 ]    |
| Delete Object        | [ ] Lock proportions   Apply Size                       |
+--------------------------------------------------------------------------------+
| Status: Deleted 1 mesh. Removed 2 unused textures. 1 shared texture was kept.   |
+--------------------------------------------------------------------------------+
```

## 6.1 Top Toolbar

Buttons:

- `Open GLB`
- `Save GLB`
- `Undo`
- `Redo`
- `Navigate`
- `Object`
- `Point Edit`
- `Size`

Only one mode is active at a time:

```ts
type EditMode = "navigate" | "object" | "point" | "size";
```

## 6.2 Left Panel: Objects

The object list should show only real user meshes, not Babylon helper objects.

Each row:

```text
👁  🔒  mesh_name
```

Controls:

- Click row: select object.
- Eye icon: show/hide object.
- Lock icon: prevent accidental selection/deletion.
- Right-click or small menu: `Rename`, `Delete`.

For simplicity, the first version can skip drag/reorder and hierarchy editing.

## 6.3 Viewport

The viewport is the main area.

Visual feedback:

- Hovered object: light outline.
- Selected object: strong outline.
- Locked object: cannot be selected.
- Hidden object: removed from viewport and picking.
- Point Edit mode: selected mesh displays point markers.

## 6.4 Bottom Inspector

The bottom inspector should show only actions relevant to the current selection.

### No selection

```text
No object selected. Click an object or choose one from the Objects panel.
```

### One object selected

```text
Selected: Chair_Leg_03
Size X: [0.12] Size Y: [1.40] Size Z: [0.12]
[ ] Lock proportions
[Apply Size]
[Delete Object]
```

### Point Edit mode

```text
Selected mesh: Wall_Damage
Selected points: 7
[Delete Points]
[Clear Point Selection]
```

---

## 7. Navigation Controls

Use an `ArcRotateCamera` for the first version because it is more intuitive for inspecting 3D models.

### Mouse

- Left mouse drag: orbit around model.
- Mouse wheel: zoom in/out.
- Right mouse drag or middle mouse drag: pan.
- Double-click object: focus camera on object.

### Keyboard

- Arrow keys: move camera target/pan view.
- `F`: focus selected object.
- `Delete`: delete selected object or selected points, depending on mode.
- `Esc`: clear selection or exit Point Edit mode.
- `Ctrl+Z`: undo.
- `Ctrl+Y`: redo.

Optional later:

- `WASD` walk mode.
- Shift = faster movement.
- First-person camera mode.

The default should remain simple orbit navigation.

---

## 8. Core Architecture

```text
src/
  main.ts
  app/AppShell.ts
  editor/EditorState.ts
  editor/SceneController.ts
  editor/CameraController.ts
  editor/ImportService.ts
  editor/ExportService.ts
  editor/SelectionService.ts
  editor/ObjectListService.ts
  editor/GeometryEditService.ts
  editor/TextureUsageService.ts
  editor/TransformService.ts
  editor/UndoService.ts
  ui/Toolbar.ts
  ui/ObjectPanel.ts
  ui/Inspector.ts
  ui/StatusBar.ts
  styles/editor.css
```

## 8.1 AppShell

Owns the HTML layout and wires UI events to editor services.

Responsibilities:

- Create canvas.
- Create toolbar.
- Create object panel.
- Create inspector.
- Create status bar.
- Forward user actions to services.

## 8.2 SceneController

Owns Babylon engine and scene.

Responsibilities:

- Create `Engine`.
- Create `Scene`.
- Create camera.
- Create basic light.
- Run render loop.
- Resize canvas with browser window.
- Clear current model when loading a new file.
- Keep editor helper visuals separate from exportable scene data.

## 8.3 ImportService

Loads GLB files.

Responsibilities:

- Accept a local `File` object.
- Create an object URL.
- Import all meshes into the scene.
- Assign stable editor IDs to meshes.
- Build the object list.
- Set reasonable camera framing.
- Mark helper meshes as non-exportable or keep helpers outside the export scene.

Implementation outline:

```ts
async function loadGlbFile(file: File, scene: Scene) {
  const objectUrl = URL.createObjectURL(file);

  try {
    const result = await ImportMeshAsync(objectUrl, scene);

    for (const mesh of result.meshes) {
      if (mesh instanceof Mesh) {
        mesh.metadata ??= {};
        mesh.metadata.editorId = crypto.randomUUID();
        mesh.isPickable = true;
      }
    }

    return result;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
```

## 8.4 SelectionService

Handles object and point selection.

Responsibilities:

- Pick mesh under pointer.
- Select mesh.
- Multi-select meshes with Shift.
- Highlight selected mesh.
- Clear selection.
- In Point Edit mode, create selectable point markers for the selected mesh.
- Track selected point indices.

Object selection outline:

```ts
function pickObject(scene: Scene, x: number, y: number): Mesh | null {
  const pick = scene.pick(x, y, mesh => {
    return mesh.isPickable && !mesh.metadata?.editorHelper && !mesh.metadata?.locked;
  });

  return pick?.pickedMesh instanceof Mesh ? pick.pickedMesh : null;
}
```

## 8.5 GeometryEditService

Handles mesh and vertex/point edits.

Responsibilities:

- Delete selected meshes.
- Delete selected points.
- Rebuild edited mesh geometry.
- Recompute normals after point deletion.
- Refresh bounding boxes.

## 8.6 TextureUsageService

Responsible for safe material and texture cleanup.

Important rule:

> A texture should only be disposed/removed if no remaining material uses it.

Responsibilities:

- Find materials used by remaining meshes.
- Find textures used by remaining materials.
- Dispose unused materials.
- Dispose unused textures.
- Report what was removed and what was kept.

User-facing example:

```text
Deleted 1 mesh.
Removed 1 unused material.
Removed 2 unused textures.
Kept 1 shared texture because another mesh still uses it.
```

## 8.7 TransformService

Handles resize operations.

Responsibilities:

- Read selected mesh bounding dimensions.
- Let user enter target X/Y/Z dimensions.
- Apply scale to match dimensions.
- Optionally lock proportions.
- Optionally bake scale into geometry later.

## 8.8 ExportService

Exports edited scene as a new GLB.

Responsibilities:

- Hide/remove editor helper visuals before export.
- Clean unused materials/textures before export.
- Export scene using Babylon’s GLB exporter.
- Trigger browser download.
- Restore editor helper visuals after export if needed.

Implementation outline:

```ts
async function saveGlb(scene: Scene, outputName: string) {
  await cleanupUnusedMaterialsAndTextures(scene);

  const glb = await GLTF2Export.GLBAsync(scene, outputName);
  glb.downloadFiles();
}
```

## 8.9 UndoService

Keep undo simple but reliable.

MVP recommendation:

- Support undo for the last 20 actions.
- Use command objects.
- Each command knows how to `do()` and `undo()`.

Command types:

```ts
type EditorCommand = {
  label: string;
  do(): void | Promise<void>;
  undo(): void | Promise<void>;
};
```

Initial commands:

- `DeleteMeshCommand`
- `DeletePointsCommand`
- `ResizeMeshCommand`
- `RenameMeshCommand`
- `HideMeshCommand`

For deleted meshes, keep a temporary clone/snapshot until the undo stack drops the command.

---

## 9. Data Model

## 9.1 Editor State

```ts
type EditMode = "navigate" | "object" | "point" | "size";

type SelectionState = {
  selectedMeshIds: string[];
  selectedPointIndices: number[];
};

type EditorState = {
  fileName: string | null;
  activeMode: EditMode;
  selection: SelectionState;
  dirty: boolean;
  canUndo: boolean;
  canRedo: boolean;
};
```

## 9.2 Mesh Metadata

Each loaded mesh gets editor metadata:

```ts
type EditorMeshMetadata = {
  editorId: string;
  originalName: string;
  locked?: boolean;
  hidden?: boolean;
  editorHelper?: boolean;
};
```

## 9.3 Object List Item

```ts
type ObjectListItem = {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  selected: boolean;
  vertexCount: number;
  triangleCount: number;
};
```

---

## 10. Mesh/Object Deletion

## 10.1 User Experience

When the user selects a mesh and clicks `Delete Object`, show a small confirmation only when needed.

For one object:

```text
Delete “chair_leg_03”?

This will remove:
- 1 object
- 1 unused material
- 2 unused textures

[Cancel] [Delete]
```

If the deletion is simple and undo is available, the first version can skip the dialog and show an undo status:

```text
Deleted chair_leg_03. Undo
```

## 10.2 Deletion Algorithm

```text
deleteSelectedMeshes(meshes):
  1. Create undo snapshot.
  2. Collect materials used by selected meshes.
  3. Dispose selected meshes.
  4. Scan all remaining meshes.
  5. Find materials still used.
  6. Dispose materials that are no longer used.
  7. Scan all remaining materials.
  8. Find textures still used.
  9. Dispose textures that are no longer used.
  10. Refresh object list.
  11. Mark document dirty.
  12. Show status summary.
```

## 10.3 Shared Texture Rule

If a selected mesh uses `wood_basecolor.png`, but another mesh still uses the same texture, the texture must remain.

Correct behavior:

```text
Mesh deleted.
Texture wood_basecolor.png was kept because it is still used by Table_Top.
```

---

## 11. Texture Cleanup Design

## 11.1 Important Concept

Deleting “associated textures” does **not** mean blindly deleting every texture used by the deleted mesh.

It means:

> Delete textures that became unused because the mesh was deleted.

This avoids breaking other meshes that share the same material or texture.

## 11.2 Texture Reference Counting

Use remaining materials as the source of truth.

Pseudo-code:

```ts
function collectUsedTextures(scene: Scene): Set<BaseTexture> {
  const used = new Set<BaseTexture>();

  for (const material of scene.materials) {
    for (const texture of material.getActiveTextures()) {
      used.add(texture);
    }
  }

  return used;
}

function disposeUnusedTextures(scene: Scene) {
  const used = collectUsedTextures(scene);

  for (const texture of [...scene.textures]) {
    if (!used.has(texture)) {
      texture.dispose();
    }
  }
}
```

## 11.3 Export Behavior

When exporting a new GLB, only still-referenced scene data should be included.

This is why the app exports a new file instead of trying to surgically edit the original binary GLB.

---

## 12. Point / Vertex Editing

## 12.1 UI Naming

The UI should call vertices **points**.

Reason:

- “Point” is easier for non-technical users.
- “Vertex” is technically correct but less intuitive.

The code can still use `vertex`, `vertexIndex`, and `VertexData`.

## 12.2 Point Edit Mode

Point Edit mode only works after one mesh is selected.

Behavior:

1. Select object.
2. Click `Point Edit`.
3. Camera remains usable.
4. App overlays small point markers on the selected mesh.
5. User clicks points to select/deselect them.
6. User clicks `Delete Points`.

## 12.3 Important Geometry Rule

A GLB mesh is made of triangles. Deleting a point directly would create broken triangles.

Therefore, MVP behavior should be:

> Deleting selected points removes all triangles that use those points, then rebuilds the mesh.

This is predictable and avoids invalid geometry.

## 12.4 Point Delete Algorithm

```text
deleteSelectedPoints(mesh, selectedPointIndices):
  1. Create undo snapshot of mesh geometry.
  2. Read positions, indices, normals, UVs, tangents, colors, skin data if supported.
  3. Build a set of selected vertex indices.
  4. For every triangle:
       - If triangle uses any selected vertex, remove the triangle.
       - Otherwise keep it.
  5. Build a list of vertices still used by remaining triangles.
  6. Reindex vertex buffers.
  7. Rebuild positions/UVs/colors/etc.
  8. Recompute normals.
  9. Apply new VertexData to the mesh.
  10. Refresh bounding info.
  11. Clear selected points.
  12. Show status.
```

## 12.5 MVP Restrictions for Point Editing

Disable point deletion for:

- Skinned meshes.
- Meshes with skeletons.
- Morph target meshes.
- Instances.
- Thin instances.
- Very high vertex-count meshes unless the user confirms.

User-facing message:

```text
Point editing is disabled for this mesh because it uses bones or advanced deformation.
You can still delete or resize the whole object.
```

This keeps the editor predictable.

---

## 13. Resize Design

## 13.1 User Experience

When one object is selected, show real dimensions:

```text
Selected: Door_Frame
Width X: 1.20
Height Y: 2.40
Depth Z: 0.18
[ ] Lock proportions
[Apply Size]
```

Use dimension words, not just scale:

- `Width X`
- `Height Y`
- `Depth Z`

## 13.2 Resize Behavior

Default behavior:

- Resize by changing mesh scale.
- Do not rewrite vertex positions unless the user later chooses `Apply/Bake Scale`.

This is simpler, safer, and exports correctly as a transform.

## 13.3 Resize Formula

```ts
function resizeMeshToDimensions(mesh: Mesh, target: Vector3, lockProportions: boolean) {
  const current = mesh.getBoundingInfo().boundingBox.extendSizeWorld.scale(2);

  if (lockProportions) {
    const ratioX = target.x / current.x;
    const ratioY = target.y / current.y;
    const ratioZ = target.z / current.z;
    const ratio = Math.min(ratioX, ratioY, ratioZ);
    mesh.scaling.multiplyInPlace(new Vector3(ratio, ratio, ratio));
  } else {
    mesh.scaling.multiplyInPlace(new Vector3(
      target.x / current.x,
      target.y / current.y,
      target.z / current.z,
    ));
  }

  mesh.refreshBoundingInfo();
}
```

## 13.4 Optional Gizmo

For users who prefer visual editing, add a scale gizmo later.

But the main resizing method should remain numeric dimensions because it is simpler and exact.

---

## 14. Helper Visuals

The editor needs helper visuals:

- Selection outline.
- Hover outline.
- Point markers.
- Optional transform gizmo.

These helpers must not be exported into the final GLB.

Recommended approaches:

1. Use Babylon utility layers for editor-only visuals.
2. Mark helper meshes with `metadata.editorHelper = true`.
3. Remove or exclude helper objects before export.

The safest MVP approach:

- Keep point markers and gizmos outside the exportable scene whenever possible.
- Before export, call `clearEditorHelpers()`.
- After export, recreate helpers if the user continues editing.

---

## 15. Save / Export GLB

## 15.1 Save Button

Button text:

```text
Save GLB
```

Not:

```text
Export Scene
Serialize glTF
Bake Asset
```

The app should download:

```text
original-name-edited.glb
```

## 15.2 Save Steps

```text
saveGlb():
  1. Clear hover/selection helper visuals.
  2. Clean unused materials and textures.
  3. Export current scene to GLB.
  4. Trigger browser download.
  5. Restore helper visuals.
  6. Show status: Saved original-name-edited.glb
```

## 15.3 Export Options

MVP can export the whole edited scene.

Later versions may add:

- Export selected only.
- Compress textures.
- Draco mesh compression.
- Keep/remove cameras.
- Keep/remove lights.
- Bake transforms.

Do not add these options until the core workflow is comfortable.

---

## 16. Error Handling

Errors must be written in plain language.

Examples:

```text
Could not open this GLB file.
The file may be damaged or use features this editor does not support.
```

```text
This mesh cannot be point-edited because it uses bones.
You can still delete or resize it as a whole object.
```

```text
Save failed.
Try deleting hidden helper objects or reducing the file size.
```

---

## 17. Performance Rules

## 17.1 First Version Targets

Target files:

- Small: under 25 MB.
- Normal: 25–100 MB.
- Heavy: 100–250 MB.

The app should warn on very large files:

```text
This file is large and may be slow in the browser.
Continue?
```

## 17.2 Point Marker Performance

Do not create thousands of normal mesh spheres for vertices.

Better options:

1. For small meshes: small billboard markers are acceptable.
2. For medium meshes: use thin instances or a point cloud overlay.
3. For large meshes: show points only near the mouse or require box/lasso selection later.

MVP simplification:

- If mesh has more than 20,000 vertices, disable point markers by default.
- Let the user enable them manually with a warning.

---

## 18. Accessibility and Ease of Use

- Large buttons.
- Clear selected state.
- Keyboard shortcuts visible in tooltips.
- Status bar always explains the last action.
- Undo button visible after destructive actions.
- No tiny icon-only controls for dangerous actions.
- Confirmation for deleting many objects.
- Object list search can be added later.

---

## 19. Implementation Milestones

## Milestone 1 — Viewer and Loader

Deliver:

- Empty editor page.
- Canvas viewport.
- Load GLB by file picker.
- Drag/drop GLB.
- Camera navigation.
- Basic light.
- Object list.

Done when:

- A GLB can be loaded and inspected.
- User can orbit, pan, zoom, and use arrow keys.

## Milestone 2 — Object Selection and Deletion

Deliver:

- Click mesh to select.
- Object list selection.
- Highlight selected mesh.
- Delete selected mesh.
- Undo delete.
- Refresh object list.

Done when:

- Deleted object disappears.
- Undo brings it back.
- No helper objects appear in object list.

## Milestone 3 — Texture Cleanup

Deliver:

- Material usage scan.
- Texture usage scan.
- Dispose unused materials.
- Dispose unused textures.
- User-facing cleanup summary.

Done when:

- Deleting a mesh removes textures that only belonged to that mesh.
- Shared textures remain.

## Milestone 4 — Resize by Dimensions

Deliver:

- Bottom inspector shows dimensions.
- User can type X/Y/Z dimensions.
- Lock-proportions checkbox.
- Apply resize.
- Undo resize.

Done when:

- Mesh exports with the new size.
- Reloading the exported GLB preserves the size.

## Milestone 5 — Save GLB

Deliver:

- Save GLB button.
- Export current edited scene.
- Download new `.glb` file.
- Reload exported file for validation.

Done when:

- Exported GLB opens in Babylon Sandbox or the editor itself.
- Deleted objects are gone.
- Remaining textures still work.

## Milestone 6 — Point Edit Mode

Deliver:

- Point Edit mode button.
- Show points on selected mesh.
- Select/deselect points.
- Delete selected points by removing connected triangles.
- Undo point deletion.

Done when:

- Mesh remains valid after point deletion.
- Remaining faces keep UVs/textures.
- Normals are recalculated.

## Milestone 7 — Polish for Simplicity

Deliver:

- Better status messages.
- Better empty states.
- Better warnings.
- Keyboard shortcut help.
- Better file-size handling.
- Remember last UI layout in local storage.

Done when:

- A non-expert can load, delete, resize, and save without reading documentation.

---

## 20. Testing Plan

## 20.1 Test Assets

Prepare GLB files with:

1. One mesh, one material, one texture.
2. Multiple meshes sharing one texture.
3. Multiple meshes with separate textures.
4. Nested transform nodes.
5. Mesh with no texture.
6. Mesh with multiple materials.
7. Large mesh.
8. Skinned mesh.
9. Morph target mesh.
10. GLB exported by Blender.
11. GLB exported by Babylon.
12. GLB from a photogrammetry source.

## 20.2 Required Tests

### Load

- Load GLB.
- Object list is populated.
- Mesh names are readable.
- Textures are visible.

### Select

- Click object selects it.
- Object list selection matches viewport selection.
- Clicking empty space clears selection.
- Locked object cannot be selected.

### Delete Mesh

- Delete selected mesh.
- Mesh disappears.
- Object list updates.
- Undo restores mesh.
- Shared texture is kept.
- Unused texture is removed.

### Resize

- Resize selected mesh by X/Y/Z.
- Lock proportions works.
- Undo restores previous size.
- Exported GLB keeps resized object.

### Point Edit

- Point markers appear on selected mesh.
- Selected points are visually clear.
- Delete points removes connected triangles.
- UVs remain on remaining faces.
- Normals are recalculated.
- Undo restores original geometry.

### Save

- Save GLB downloads file.
- Exported file reloads in the editor.
- No editor helper markers are exported.
- Deleted objects are absent.
- Remaining textures render correctly.

---

## 21. Suggested MVP UI Text

Use these exact labels for the first version:

```text
Open GLB
Save GLB
Undo
Redo
Navigate
Object
Point Edit
Size
Delete Object
Delete Points
Apply Size
Lock proportions
Focus
Hide
Lock
```

Avoid these labels in the UI:

```text
Serialize
TransformNode
VertexData
Dispose
BoundingInfo
PBRMaterial
BaseTexture
```

Those are developer terms and should stay inside code.

---

## 22. Key Technical Risks

## 22.1 Vertex Editing Can Break Advanced Meshes

Skinned meshes, morph targets, and instances are risky for point deletion.

Decision:

- Disable point editing for those meshes in MVP.
- Allow whole-object deletion and resize.

## 22.2 Texture Cleanup Can Break Shared Materials

Risk:

- Deleting a mesh could remove a texture still used elsewhere.

Decision:

- Use reference counting.
- Never delete textures still used by remaining materials.

## 22.3 Helper Objects Can Be Accidentally Exported

Risk:

- Point markers/gizmos appear in saved GLB.

Decision:

- Keep helper visuals in a utility layer or remove them before export.

## 22.4 Browser Memory Limits

Risk:

- Large GLBs can crash or freeze the tab.

Decision:

- Warn for large files.
- Avoid unnecessary full-scene clones.
- Limit undo stack.
- Disable point markers on very large meshes by default.

---

## 23. Recommended First Implementation Order

Implement in this exact order:

1. Canvas + Babylon scene.
2. Camera navigation.
3. Open GLB.
4. Object list.
5. Click-to-select mesh.
6. Highlight selected mesh.
7. Delete selected mesh.
8. Save GLB.
9. Texture cleanup.
10. Resize by dimensions.
11. Undo.
12. Point Edit mode.

This gives a useful tool early, before the harder vertex-editing work begins.

---

## 24. Minimal MVP Acceptance Criteria

The MVP is successful when the user can:

1. Open a `.glb` file in the browser.
2. Rotate/zoom/pan around it.
3. Select a mesh by clicking.
4. Delete that mesh.
5. Resize another mesh by dimensions.
6. Save a new `.glb` file.
7. Reopen the saved `.glb` and see the correct result.
8. Confirm unused textures from deleted meshes are not included.
9. Confirm shared textures are not broken.

Point editing can be considered MVP+ if object deletion, resize, and save are already solid.

---

## 25. Future Features

Only add these after the core editor feels simple:

- Box select objects.
- Lasso select points.
- Delete faces directly.
- Merge meshes.
- Split selected faces into a new mesh.
- Rename objects.
- Recenter pivot.
- Apply/bake transforms.
- Export selected object only.
- Texture compression.
- Draco compression.
- Mobile/tablet layout.
- PWA offline install.

---

## 26. References

- Babylon.js GLTF2Export API: https://doc.babylonjs.com/typedoc/classes/BABYLON.GLTF2Export
- Babylon.js SceneLoader / ImportMeshAsync API: https://doc.babylonjs.com/typedoc/classes/BABYLON.SceneLoader
- Babylon.js Gizmos documentation: https://doc.babylonjs.com/features/featuresDeepDive/mesh/gizmo
- Babylon.js Camera Introduction: https://doc.babylonjs.com/features/featuresDeepDive/cameras/camera_introduction
- Babylon.js ES6 packages: https://doc.babylonjs.com/setup/frameworkPackages/es6Support
