import { useEffect } from "react";
import { ToastProvider } from "../components/Toast";
import { TooltipLayer } from "../components/TooltipLayer";
import { EditorScreen } from "./EditorScreen";
import { LibraryScreen } from "./LibraryScreen";
import { useRoute } from "./router";

export function App() {
  const route = useRoute();

  useEffect(() => {
    if (!window.location.hash) {
      window.location.replace("#/");
    }
  }, []);

  return (
    <ToastProvider>
      {route.name === "editor" ? (
        <EditorScreen key={route.deckId} deckId={route.deckId} />
      ) : (
        <LibraryScreen />
      )}
      <TooltipLayer />
    </ToastProvider>
  );
}
