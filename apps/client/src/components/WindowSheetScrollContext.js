import { createContext, use } from "react";

// Lets nested components reset the sheet's scroll when content swaps in place.
// Kept out of WindowSheet.jsx so that file only exports components (fast refresh).
export const WindowSheetScrollContext = createContext({
  scrollToTop: () => {},
});

export const useWindowSheetScroll = () => use(WindowSheetScrollContext);
