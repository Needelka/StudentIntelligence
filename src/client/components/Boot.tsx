import { createContext } from "react";

/** The first page waits for this before it animates. There is no loading screen any more, so it is always true. */
export const Booted = createContext(true);
