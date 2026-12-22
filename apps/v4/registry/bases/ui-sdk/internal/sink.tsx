import ButtonExample from "@/registry/bases/ui-sdk/examples/button-example"
import DialogExample from "@/registry/bases/ui-sdk/examples/dialog-example"
import DropdownMenuExample from "@/registry/bases/ui-sdk/examples/dropdown-menu-example"
import SelectExample from "@/registry/bases/ui-sdk/examples/select-example"
import TabsExample from "@/registry/bases/ui-sdk/examples/tabs-example"
import TooltipExample from "@/registry/bases/ui-sdk/examples/tooltip-example"

export default function Page() {
  return (
    <div className="flex flex-col gap-12">
      <ButtonExample />
      <DialogExample />
      <DropdownMenuExample />
      <SelectExample />
      <TabsExample />
      <TooltipExample />
    </div>
  )
}
