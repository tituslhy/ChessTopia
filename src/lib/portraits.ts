/** Painted portraits by bot id. The build gives each picture a name that changes with it. */
const files = import.meta.glob<string>("../assets/bots/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

export const PORTRAITS: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.match(/([^/]+)\.webp$/)![1], url]),
);
