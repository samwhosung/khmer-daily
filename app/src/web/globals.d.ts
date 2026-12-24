/** Short build id of the client (day and git commit, "1223-2fa365e", or the build date outside git): vite.config.ts `define`. */
declare const __APP_BUILD__: string

/** The phone's Back button and Escape for what's open on a page (components/ui/useModal). Only in some browsers, and not in TypeScript's list yet. */
declare class CloseWatcher extends EventTarget {
  onclose: (() => void) | null
  destroy(): void
}
