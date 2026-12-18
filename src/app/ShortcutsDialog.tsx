import { Dialog } from "../components/Dialog";
import { Button } from "../components/Button";
import { en } from "../i18n/en";

const SHORTCUT_GROUPS: Array<{ title: string; items: Array<[string, string]> }> = [
  {
    title: "Essentials",
    items: [
      ["Command palette", "Ctrl/Cmd + K"],
      ["Keyboard shortcuts", "?"],
      ["Toggle panels", "Ctrl/Cmd + \\"],
      ["Undo", "Ctrl/Cmd + Z"],
      ["Redo", "Ctrl/Cmd + Shift + Z"],
      ["Copy / Paste", "Ctrl/Cmd + C / V"],
      ["Duplicate", "Ctrl/Cmd + D"],
      ["Delete", "Delete / Backspace"],
      ["Select all", "Ctrl/Cmd + A"],
      ["Deselect", "Esc"],
    ],
  },
  {
    title: "Canvas & elements",
    items: [
      ["Move selection", "Arrow keys"],
      ["Move faster", "Shift + Arrow keys"],
      ["Edit text", "Enter / double-click"],
      ["Confirm text", "Ctrl/Cmd + Enter"],
      ["Cancel text", "Esc"],
      ["Next / previous element", "Tab / Shift + Tab"],
      ["Layer forward / backward", "Ctrl/Cmd + ] / ["],
      ["Toggle grid view", "G"],
      ["Cycle slides", "Page Up / Page Down"],
      ["Move slide in rail", "Alt + ↑ / ↓"],
      ["Zoom", "Ctrl/Cmd + wheel / + / −"],
      ["Fit canvas", "Ctrl/Cmd + 0"],
    ],
  },
  {
    title: "Pointers",
    items: [
      ["Pan canvas", "Space + drag / middle drag"],
      ["Marquee select", "Drag empty canvas"],
      ["Add to selection", "Shift + click"],
      ["Duplicate while dragging", "Alt + drag"],
      ["Disable snapping", "Alt while dragging"],
      ["Keep aspect ratio", "Shift while resizing"],
      ["Lock axis", "Shift while moving"],
    ],
  },
];

type ShortcutsDialogProps = {
  open: boolean;
  onClose: () => void;
};

export function ShortcutsDialog({ open, onClose }: ShortcutsDialogProps) {
  return (
    <Dialog
      open={open}
      title={en.editor.shortcutsButton}
      description="Work faster in the editor."
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="shortcuts-grid">
        {SHORTCUT_GROUPS.map((group) => (
          <section key={group.title}>
            <h3>{group.title}</h3>
            <dl>
              {group.items.map(([label, keys]) => (
                <div key={label} className="shortcut-row">
                  <dt>{label}</dt>
                  <dd>
                    <kbd>{keys}</kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
