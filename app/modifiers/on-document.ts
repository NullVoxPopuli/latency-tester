import { modifier } from "ember-modifier";

/**
 * Listens on the whole document while the element is in the page,
 * so that a key works without focus on any one element.
 */
export const onDocumentKeydown = modifier(
  (_element: Element, [handler]: [(event: KeyboardEvent) => void]) => {
    document.addEventListener("keydown", handler);

    return () => document.removeEventListener("keydown", handler);
  },
);
