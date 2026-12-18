// Preserve stored status values used by order automation and existing records.
export const orderStages = [
  { value: "Planning", label: "New", tone: "violet" },
  { value: "In progress", label: "In progress", tone: "blue" },
  { value: "On hold", label: "On hold", tone: "amber" },
  { value: "Delivered", label: "Completed", tone: "green" },
];

export function orderStage(status: string) {
  const value = status === "In review" ? "In progress" : status;
  return orderStages.find(stage => stage.value === value);
}

export function stageLabel(status: string) {
  return orderStage(status)?.label ?? status;
}
