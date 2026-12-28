import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

/**
 * A hook, run by React itself: its state, its effects and their cleanups as they are in
 * the app. There is no page here, so React is given as much of one as it asks for before
 * it will draw nothing.
 */
export async function runHook<T>(hook: () => T) {
  const g = globalThis as Record<string, unknown>;
  g.window ??= globalThis;
  g.HTMLIFrameElement ??= class {};
  g.IS_REACT_ACT_ENVIRONMENT = true;
  const nobody = { addEventListener() {}, removeEventListener() {} };
  const box = { nodeType: 1, nodeName: "DIV", tagName: "DIV", firstChild: null, lastChild: null, textContent: "", ownerDocument: { nodeType: 9, activeElement: null, ...nobody }, ...nobody };
  let now!: T;
  const One = () => { now = hook(); return null; };
  const root = createRoot(box as unknown as HTMLElement);
  await act(async () => root.render(createElement(One)));
  return {
    /** what it says at this moment */
    get now() { return now; },
    /** something happens, and everything that comes of it */
    does: (what: () => unknown) => act(async () => { await what(); }),
    /** the screen it is on goes */
    leave: () => act(async () => root.unmount()),
  };
}
