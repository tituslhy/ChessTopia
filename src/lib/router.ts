import { useSyncExternalStore } from "react";

const subscribe = (l: () => void) => {
  window.addEventListener("hashchange", l);
  return () => window.removeEventListener("hashchange", l);
};
export const useRoute = (): string[] => {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  return hash.replace(/^#\/?/, "").split("/").filter(Boolean);
};
export const go = (path: string) => {
  location.hash = `#/${path}`;
  window.scrollTo(0, 0);
};
