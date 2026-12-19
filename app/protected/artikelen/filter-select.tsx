"use client";

import { useState } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Building2, CalendarDays, Check, ChevronDown } from "lucide-react";

type Props = {
  name: "branch" | "period";
  options: { value: string; label: string; disabled?: boolean }[];
  initial: string;
  onChange?: (value: string) => void;
};

export function FilterSelect({ name, options, initial, onChange }: Props) {
  const [value, setValue] = useState(initial);
  const Icon = name === "branch" ? Building2 : CalendarDays;
  const label = name === "branch" ? "Filiaal" : "Pakbondatum";
  const selected = options.find(option => option.value === value);
  return (
    <>
      <input type="hidden" name={name} value={value}/>
      <Menu.Root modal={false}>
        <Menu.Trigger type="button" aria-label={label + ", " + selected?.label}
          className="group mt-2 flex h-[50px] w-full min-w-0 items-center gap-2 rounded-xl border border-[#bfd1c5] bg-[#f7faf7] pl-3.5 pr-4 text-left text-base font-normal text-[#143e30] shadow-sm hover:border-[#6b9b84] focus-visible:ring-2 focus-visible:ring-green-700/30 data-[state=open]:border-[#297453] data-[state=open]:bg-white">
          <Icon aria-hidden size={18} className="shrink-0 text-[#37765c]"/>
          <span className="flex-1 truncate">{selected?.label}</span>
          <ChevronDown aria-hidden size={18} className="shrink-0 text-[#246148] motion-safe:transition-transform group-data-[state=open]:rotate-180"/>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content align="start" sideOffset={6} collisionPadding={12} aria-label={label}
            className="z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] w-[var(--radix-dropdown-menu-trigger-width)] overflow-y-auto rounded-2xl border border-[#d6e4da] bg-white p-1.5 shadow-[0_8px_26px_-6px_#0c382c38]">
            <Menu.RadioGroup value={value} onValueChange={next => { setValue(next); onChange?.(next); }}>
              {options.map(option => (
                <Menu.RadioItem key={option.value} value={option.value} disabled={option.disabled}
                  className="flex min-h-11 cursor-pointer select-none items-center justify-between gap-2 rounded-xl px-3 py-2 text-[15px] text-[#213d33] outline-none data-[highlighted]:bg-[#f0f5f1] data-[state=checked]:bg-[#def2e5] data-[state=checked]:font-semibold data-[state=checked]:text-[#155338] data-[disabled]:opacity-50 data-[highlighted]:ring-1 data-[highlighted]:ring-inset data-[highlighted]:ring-[#b5d4c2]">
                  <span className="break-words [overflow-wrap:anywhere]">{option.label}</span>
                  <Menu.ItemIndicator className="shrink-0"><Check size={18} strokeWidth={2.5}/></Menu.ItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
    </>
  );
}
