import { Notice } from "@/components/forms";
import type { Result } from "./actions";

export function ResultNotice({ result, className = "mt-4" }: { result: Result; className?: string }) {
  if (result.error) return <Notice kind="error" className={className}>{result.error}</Notice>;
  return result.ok ? <Notice kind="success" className={className}>{result.ok}</Notice> : null;
}
