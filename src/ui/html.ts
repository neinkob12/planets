export const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector<T>(q)!;
export const esc = (x: unknown) => String(x).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
