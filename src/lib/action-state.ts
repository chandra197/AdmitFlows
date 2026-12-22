/** What a form gets back after it is submitted. */
export type FormState = { error?: string; ok?: string; at?: number; pin?: { name: string; pin: string } } | null;

/** Turns a database error into words. Our own rules already raise plain messages. */
export function plainError(error: { message: string; code?: string }): string {
  if (error.code === "23505") {
    if (/code_prefix/.test(error.message)) return "Another college already uses this code. Choose a different one.";
    if (/login_id/.test(error.message)) return "Another college already uses this Login ID.";
    return "That name is already in use.";
  }
  if (error.code === "P0001" || error.code === "42501" && !/row-level|permission denied/.test(error.message)) return error.message;
  console.error("Database error", error.code, error.message);
  return "Something went wrong and nothing was saved. Please try again.";
}
