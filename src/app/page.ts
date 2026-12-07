import type { AppUser, Facility } from "../domain/types";

export interface PageContext {
  user: AppUser;
  /** Facility registry, kept live for the whole session. */
  facilities: Map<string, Facility>;
}

/** A page draws itself into `el` and returns a cleanup that stops its listeners. */
export type PageMount = (el: HTMLElement, ctx: PageContext) => (() => void) | void;
