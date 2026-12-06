"use client";

import { useState } from "react";

import { Switch } from "@/apiway-kit/design-system";

/** A switch inside a plain form: it posts `name=on` while it is on. */
export function SwitchField({ name, on, label }: { name: string; on: boolean; label: string }) {
  const [value, setValue] = useState(on);
  return (
    <>
      <Switch on={value} onToggle={setValue} ariaLabel={label} />
      {value ? <input type="hidden" name={name} value="on" /> : null}
    </>
  );
}
