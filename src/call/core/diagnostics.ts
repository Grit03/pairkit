// Diagnostic lines for the log file. They go to the console as
// `[scope] {json}`, and the main process copies the call window's console
// into the log file (see main/diagnostics.ts), so the same line is readable
// in DevTools and in a report a user sends. JSON, because the console hands
// objects over as "[object Object]".
export const logDiagnostic = (scope: string, data?: unknown) =>
  console.info(`[${scope}]`, data === undefined ? '' : JSON.stringify(data));

// Track ids are long UUIDs; the first characters are enough to match the
// same track across lines.
export const shortId = (id: string) => id.slice(0, 8);
