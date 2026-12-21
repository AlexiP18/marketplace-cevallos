"use client"

import * as React from "react"
import { Eye, EyeOff } from "lucide-react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

function PasswordInput({ className, disabled, ...props }: Omit<React.ComponentProps<"input">, "type">) {
    const t = useTranslations("Common")
    const [showPassword, setShowPassword] = React.useState(false)

    return (
        <div className="relative">
            <Input
                type={showPassword ? "text" : "password"}
                className={cn("pr-10 pointer-coarse:pr-12", className)}
                disabled={disabled}
                {...props}
            />
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                aria-pressed={showPassword}
                disabled={disabled}
                className="absolute inset-y-0 right-1 my-auto min-h-8 min-w-8 size-8 text-muted-foreground hover:text-foreground pointer-coarse:right-0 pointer-coarse:size-11"
            >
                {showPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                    <Eye className="size-4" aria-hidden="true" />
                )}
            </Button>
        </div>
    )
}

export { PasswordInput }
