/** Finds markup owned by the active ColorSort scene. */
export function requireElement<T extends HTMLElement = HTMLElement>(root: HTMLElement, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error("ColorSort markup is missing " + selector);
  return element;
}
