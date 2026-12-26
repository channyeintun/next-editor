import { createContext } from "react";

/** The viewer may dismiss a clip while its interval is still playing. */
export const ScreenClipOpenContext = createContext(false);
