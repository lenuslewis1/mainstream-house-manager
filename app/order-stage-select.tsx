import { Select } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { orderStage, orderStages } from "../lib/order-stages";

export default function OrderStageSelect({ status, label, disabled, onChange }: {
  status: string;
  label: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const current = orderStage(status);
  return <Select.Root value={current?.value ?? status} disabled={disabled} onValueChange={onChange}>
    <Select.Trigger className="order-stage" data-tone={current?.tone} aria-label={label}>
      <Select.Value placeholder={status}/>
      <Select.Icon><ChevronDown size={15}/></Select.Icon>
    </Select.Trigger>
    <Select.Portal>
      <Select.Content className="stage-menu" position="popper" sideOffset={5} collisionPadding={10}
        onClick={event => event.stopPropagation()}>
        <Select.Viewport>
          {orderStages.map(stage => <Select.Item key={stage.value} value={stage.value}
            className="stage-option" data-tone={stage.tone}>
            <Select.ItemText>{stage.label}</Select.ItemText>
            <Select.ItemIndicator><Check size={16}/></Select.ItemIndicator>
          </Select.Item>)}
        </Select.Viewport>
      </Select.Content>
    </Select.Portal>
  </Select.Root>;
}
