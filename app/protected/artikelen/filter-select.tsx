import type { ComponentProps } from "react";
import { Building2, CalendarDays, ChevronDown } from "lucide-react";

export function FilterSelect({ name, ...props }: ComponentProps<"select">) {
  const Icon = name === "branch" ? Building2 : CalendarDays;
  return (
    <span className="relative mt-2 block">
      <Icon aria-hidden="true" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#37765c]" />
      <select
        {...props}
        name={name}
        className="block h-[50px] w-full min-w-0 cursor-pointer appearance-none truncate rounded-xl border border-[#bfd1c5] bg-[#f7faf7] pl-10 pr-11 text-base font-normal text-[#143e30] shadow-sm transition-colors hover:border-[#6b9b84] hover:bg-[#eff7ef] focus:border-[#297453] focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-800/15"
      />
      <ChevronDown aria-hidden="true" size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#246148]" />
    </span>
  );
}
