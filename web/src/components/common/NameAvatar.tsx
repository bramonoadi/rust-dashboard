import { cn } from "@/lib/utils"
import { hashIndex, initials } from "@/lib/format"

const TONES = [
  "bg-chart-1/20 text-chart-1",
  "bg-chart-2/20 text-chart-2",
  "bg-chart-3/20 text-chart-3",
  "bg-chart-4/20 text-chart-4",
  "bg-chart-5/20 text-chart-5",
] as const

interface NameAvatarProps {
  name: string
  size?: "sm" | "md" | "lg"
  className?: string
}

const SIZES = {
  sm: "size-6 rounded-md text-[10px]",
  md: "size-7 rounded-md text-xs",
  lg: "size-9 rounded-full text-sm",
} as const

/** Square initials badge, coloured per name — the row icons of the data sheet. */
export function NameAvatar({ name, size = "md", className }: NameAvatarProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-semibold",
        SIZES[size],
        TONES[hashIndex(name, TONES.length)],
        className,
      )}
    >
      {initials(name)}
    </span>
  )
}
