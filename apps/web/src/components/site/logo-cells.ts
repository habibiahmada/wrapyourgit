/**
 * Six contribution cells, two rows of three: the product is the graph. The same colours and
 * layout as app/icon.svg (the favicon), so the tab, the header and the README images carry one
 * mark. A plain module, not logo-mark.tsx: route handlers (the README badge) import it, and
 * Next 16.5 cannot load the JSX runtime in a route handler's module graph.
 */
export const LOGO_CELLS = ["#0e4429", "#26a641", "#39d353", "#006d32", "#39d353", "#26a641"];
