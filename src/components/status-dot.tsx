const styles: Record<string, [string, string]> = { pending: ["Pending", "#2563c9"], overdue: ["Overdue", "#b45309"], missed: ["Missed", "#c62828"], completed: ["Completed", "#2e8b46"], cancelled: ["Cancelled", "#77777f"] };

export function StatusDot({ status }: { status: string }) {
  const [label, color] = styles[status] ?? [status, "#77777f"];
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><span className="size-[9px] shrink-0 rounded-full" style={{ background: color }} />{label}</span>;
}
