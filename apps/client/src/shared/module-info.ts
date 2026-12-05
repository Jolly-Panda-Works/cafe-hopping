export type ModulePath = `/${string}`;

/** Lightweight module contract: title, path and direct children only; no scene code. */
export interface ModuleInfo {
  readonly title: string;
  readonly path: ModulePath;
  readonly children?: readonly ModuleInfo[];
}

export function defineModule<const T extends ModuleInfo>(info: T): T {
  return info;
}

/** Real parent derived from the URL; top-level sections (`/home`, `/cities`) have none. */
export function parentPath(path: ModulePath): ModulePath | null {
  const segments = path.split("/").filter(Boolean);
  if (segments.length <= 1) return null;
  return `/${segments.slice(0, -1).join("/")}`;
}
