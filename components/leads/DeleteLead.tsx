"use client";

import { useState, useTransition } from "react";

import { btnDangerGhost, ConfirmDialog } from "@/apiway-kit/design-system";
import { deleteLeadAction } from "@/lib/leads/actions";

export function DeleteLead({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  const remove = () =>
    start(() => {
      const form = new FormData();
      form.set("id", id);
      return deleteLeadAction(form);
    });
  return (
    <>
      <button type="button" className={btnDangerGhost} onClick={() => setOpen(true)}>Delete lead</button>
      <ConfirmDialog open={open} title={`Delete ${name}?`} description="The lead and its delivery log are removed from this app. Rows already in Google Sheets stay." confirmLabel="Delete" onConfirm={remove} onClose={() => setOpen(false)} />
    </>
  );
}
