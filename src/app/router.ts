import { useEffect, useState } from "react";

export type Route = { name: "library" } | { name: "editor"; deckId: string };

export function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, "");
  const parts = clean.split("/").filter(Boolean);
  if (parts[0] === "deck" && parts[1]) {
    return { name: "editor", deckId: decodeURIComponent(parts[1]) };
  }
  return { name: "library" };
}

export function routeToHash(route: Route): string {
  return route.name === "editor" ? `#/deck/${encodeURIComponent(route.deckId)}` : "#/";
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));

  useEffect(() => {
    function handleChange() {
      setRoute(parseHash(window.location.hash));
    }
    window.addEventListener("hashchange", handleChange);
    return () => window.removeEventListener("hashchange", handleChange);
  }, []);

  return route;
}

export function navigate(route: Route): void {
  const next = routeToHash(route);
  if (window.location.hash !== next) {
    window.location.hash = next;
  }
}
