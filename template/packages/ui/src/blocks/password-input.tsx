"use client"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@app/ui/components/input-group"
import { cn } from "@app/ui/lib/utils"
import { EyeIcon, EyeOffIcon } from "lucide-react"
import { useEffect, useState, type ComponentProps } from "react"
import { useTranslations } from "use-intl"

/**
 * Password box with a show/hide button.
 * For passwords people sign in with, pass autoComplete ("current-password" or "new-password").
 * For API keys, SMTP passwords and other secrets, pass `secret`: browsers and password managers then neither
 * fill in the person's own password nor offer to save the key. It is a text box whose characters are masked.
 */
export function PasswordInput({
  secret,
  className,
  autoComplete = "current-password",
  disabled,
  ...props
}: Omit<ComponentProps<"input">, "type"> & { secret?: boolean }) {
  const t = useTranslations("common")
  const [visible, setVisible] = useState(false)
  // Where masking isn't supported, a real password box is still better than showing the key
  const [masks, setMasks] = useState(true)
  useEffect(() => setMasks(CSS.supports("-webkit-text-security", "disc")), [])
  const text = secret && masks
  return (
    <InputGroup>
      <InputGroupInput
        type={visible || text ? "text" : "password"}
        autoComplete={secret ? "off" : autoComplete}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        disabled={disabled}
        className={cn(
          // The button lies on top of the box, so the browser's autofill color reaches the right edge too
          "pr-9!",
          text && !visible && "[-webkit-text-security:disc] placeholder:[-webkit-text-security:none]",
          className,
        )}
        {...(secret && {
          "data-1p-ignore": "",
          "data-bwignore": "",
          "data-lpignore": "true",
          "data-form-type": "other",
        })}
        {...props}
      />
      <InputGroupAddon align="inline-end" className="absolute inset-y-0 right-0">
        <InputGroupButton
          size="icon-xs"
          disabled={disabled}
          aria-label={t(visible ? "hidePassword" : "showPassword")}
          aria-pressed={visible}
          // Keep the cursor in the box
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}
