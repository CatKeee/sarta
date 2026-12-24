"use client"

import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "@app/ui/components/field"
import { Input } from "@app/ui/components/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@app/ui/components/select"
import { Switch } from "@app/ui/components/switch"
import { Textarea } from "@app/ui/components/textarea"
import { PasswordInput } from "./password-input.tsx"
import { useId, type ComponentProps, type ReactNode } from "react"

export interface FieldProps {
  label: ReactNode
  hint?: ReactNode
  error?: string
}

/** Label, hint and error around a control. Give the control the same id */
export function FieldShell({
  id,
  label,
  hint,
  error,
  children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <Field data-invalid={!!error || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children}
      {error ? <FieldError>{error}</FieldError> : hint && <FieldDescription>{hint}</FieldDescription>}
    </Field>
  )
}

export function TextField({
  label,
  hint,
  error,
  value,
  onChange,
  ...props
}: FieldProps & { value: string; onChange: (value: string) => void } & Omit<
    ComponentProps<typeof Input>,
    "value" | "onChange"
  >) {
  const id = useId()
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error || undefined}
        {...props}
      />
    </FieldShell>
  )
}

/** Pass `secret` for API keys and other secrets that aren't the person's own password */
export function PasswordField({
  label,
  hint,
  error,
  value,
  onChange,
  ...props
}: FieldProps & { value: string; onChange: (value: string) => void } & Omit<
    ComponentProps<typeof PasswordInput>,
    "value" | "onChange"
  >) {
  const id = useId()
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <PasswordInput
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error || undefined}
        {...props}
      />
    </FieldShell>
  )
}

export function NumberField({
  value,
  onChange,
  ...props
}: FieldProps & { value: number; onChange: (value: number) => void }) {
  return (
    <TextField
      type="number"
      inputMode="numeric"
      value={Number.isNaN(value) ? "" : String(value)}
      onChange={(v) => onChange(v === "" ? Number.NaN : Number(v))}
      {...props}
    />
  )
}

export function TextareaField({
  label,
  hint,
  error,
  value,
  onChange,
  ...props
}: FieldProps & { value: string; onChange: (value: string) => void } & Omit<
    ComponentProps<typeof Textarea>,
    "value" | "onChange"
  >) {
  const id = useId()
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <Textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error || undefined}
        {...props}
      />
    </FieldShell>
  )
}

export interface Option<T extends string> {
  value: T
  label: string
}

export function SimpleSelect<T extends string>({
  id,
  value,
  options,
  onChange,
  className,
  "aria-label": ariaLabel,
}: {
  id?: string
  value: T
  options: Option<T>[]
  onChange: (value: T) => void
  className?: string
  "aria-label"?: string
}) {
  return (
    <Select items={options} value={value} onValueChange={(v) => v !== null && onChange(v as T)}>
      <SelectTrigger id={id} className={className} aria-label={ariaLabel}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function SelectField<T extends string>({
  label,
  hint,
  error,
  ...props
}: FieldProps & { value: T; options: Option<T>[]; onChange: (value: T) => void }) {
  const id = useId()
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <SimpleSelect id={id} className="w-full" {...props} />
    </FieldShell>
  )
}

export function SwitchField({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: FieldProps & { checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  const id = useId()
  return (
    <Field orientation="horizontal">
      <FieldContent>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {hint && <FieldDescription>{hint}</FieldDescription>}
      </FieldContent>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </Field>
  )
}
