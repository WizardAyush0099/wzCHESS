/** Base URL of the app, always ending with "/". */
export const BASE_URL = import.meta.env.BASE_URL || '/';

/** Resolve a public asset path (for example "pieces/cburnett/wK.svg") under the app base URL. */
export function asset(path: string): string {
  return `${BASE_URL}${path.replace(/^\/+/, '')}`;
}
