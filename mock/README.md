# Postfarm — M2 mock

Dependency-free interactive prototype for the Postfarm editor. It exists to
validate flow, hierarchy and interactions before the final React application.

## Run

Open `index.html` directly, or serve the folder for reliable local storage:

```bash
cd mock
python -m http.server 8123
```

Then open `http://localhost:8123/`.

Some browsers isolate `localStorage` for `file://` pages. If decks do not survive
a reload, use the local server.

## What is included

- Library with saved decks, new deck dialog and delete.
- Editor shell with slide rail, canvas, inspector and status bar.
- Left rail and inspector follow the selected **Quiet Rail** direction.
- Sidebar comparison mock in `sidebar-ideas.html`.
- Six themes with an app-specific theme picker and keyboard navigation.
- Text, image, chart and shape elements.
- Move, resize, duplicate, delete, layer order and text editing.
- Center guides with 8 px snap while dragging, plus Center H/V actions.
- Material Design icons across rail, tabs, layout and action menus.
- Layout presets: Cover, Statement, Bullets, Image + Text, Chart, Quote and CTA.
- Chart editor for bar, line, donut and stat.
- Local autosave in `localStorage`.
- Mock import/export using a `.postfarm.json` manifest.
- Simulated Unsplash results; no network requests.
- Desktop-first responsive layout.

## Fonts

The mock self-hosts Inter from `fonts/InterVariable.woff2`. The license is in
`fonts/OFL.txt` (SIL Open Font License). No external font requests are made.

## Mock boundaries

- This is not the final application.
- Export downloads a JSON manifest; the final app renders PNGs and uses a ZIP
  `.postfarm` file.
- Unsplash is visual only; the real integration needs a proxy and hotlinking.
- No accounts, cloud sync, publishing to LinkedIn or analytics.

## Reset

Clear the browser's local storage for the origin, or run:

```js
localStorage.removeItem("postfarm.mock.v1");
location.reload();
```
