"use client"

import * as React from "react"
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import { Info } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * Ayuda contextual (ECOMM-160, ECOMM-161): un disparador que abre una explicación breve al pasar el cursor, al
 * enfocarlo con el teclado o al tocarlo en un celular (un tooltip no se abre con el dedo). Sin `children`, el disparador
 * es un icono de información de 24 × 24 px como mínimo.
 */
function InfoHint({
  label,
  content,
  children,
  className,
  triggerClassName,
  side = "top",
}: {
  /** Nombre accesible del disparador. */
  label: string
  content: React.ReactNode
  /** Disparador propio (por ejemplo, un badge); por defecto, el icono de información. */
  children?: React.ReactNode
  className?: string
  triggerClassName?: string
  side?: "top" | "bottom" | "left" | "right"
}) {
  return (
    <PopoverPrimitive.Root>
      <PopoverPrimitive.Trigger
        openOnHover
        delay={150}
        aria-label={label}
        data-slot="info-hint-trigger"
        className={cn(
          "inline-flex min-h-6 min-w-6 cursor-help items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          triggerClassName
        )}
      >
        {children ?? <Info className="size-4" aria-hidden="true" />}
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner side={side} sideOffset={6} className="isolate z-50">
          <PopoverPrimitive.Popup
            data-slot="info-hint-content"
            className={cn(
              "z-50 max-w-[min(18rem,calc(100vw-2rem))] origin-(--transform-origin) rounded-md bg-popover px-3 py-2 text-xs leading-relaxed text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-hidden duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none",
              className
            )}
          >
            {content}
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

export { InfoHint }
