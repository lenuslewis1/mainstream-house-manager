type CountRecord = { id: string; kind: string; status: string; source_lead_id?: string | null };

// Use the same completion rules as the order/lead progress tabs.
export function outstandingCounts(records: CountRecord[], allRecords = records): Record<string, number> {
  const converted = new Set(allRecords.filter(item => item.kind === "project" && item.source_lead_id).map(item => item.source_lead_id));
  return {
    lead: records.filter(item => item.kind === "lead" && !["Won", "Lost"].includes(item.status) && !converted.has(item.id)).length,
    order: records.filter(item => ["project", "booking"].includes(item.kind) && !["Delivered", "Completed", "Cancelled"].includes(item.status)).length,
    task: records.filter(item => item.kind === "task" && item.status !== "Done").length,
    finance: records.filter(item => item.kind === "finance" && item.status === "Pending").length,
  };
}
