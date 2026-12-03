import { BarcodeIcon, BoxesIcon, PackageIcon, TagIcon, TrendingUpIcon } from "lucide-react"

import { Pill } from "@/components/common/Pill"
import { CURRENCY, LOW_STOCK_LEVEL } from "@/config/app"
import { formatMoney, formatNumber } from "@/lib/format"

import type { SheetColumn } from "@/components/sheet/DataSheet"
import type { Product } from "@/types/api"

function StockPill({ stock }: { stock: number }) {
  if (stock === 0) return <Pill dot="destructive">Out of stock</Pill>
  if (stock <= LOW_STOCK_LEVEL) return <Pill dot="warning">{formatNumber(stock)} left</Pill>
  return <Pill dot="success">{formatNumber(stock)}</Pill>
}

export const PRODUCT_COLUMNS: SheetColumn<Product>[] = [
  {
    key: "name",
    header: "Product",
    icon: PackageIcon,
    className: "min-w-52",
    cell: (p) => (
      <span className="flex items-center gap-2.5 font-medium">
        <span className="flex size-6 items-center justify-center rounded-md bg-muted text-muted-foreground">
          <PackageIcon className="size-3.5" />
        </span>
        <span className="truncate">{p.name}</span>
      </span>
    ),
  },
  {
    key: "sku",
    header: "SKU",
    icon: BarcodeIcon,
    className: "w-32",
    cell: (p) => <span className="font-mono text-xs text-muted-foreground">{p.sku}</span>,
  },
  {
    key: "price",
    header: "Price",
    icon: TagIcon,
    className: "w-36 text-right",
    cell: (p) => <span className="tabular-nums">{formatMoney(p.price, CURRENCY)}</span>,
  },
  {
    key: "stock",
    header: "Stock",
    icon: BoxesIcon,
    className: "w-36",
    cell: (p) => <StockPill stock={p.stock} />,
  },
  {
    key: "sold_30d",
    header: "Sold · 30d",
    icon: TrendingUpIcon,
    className: "w-28 text-right",
    cell: (p) => <span className="tabular-nums text-muted-foreground">{formatNumber(p.sold_30d)}</span>,
  },
]
