"use client";
import { useActionState } from "react";
import { CLIENT_FIELDS } from "@/lib/clientFields";
import { saveClient } from "@/app/(app)/clients/actions";

export function ClientForm({ client, returnTo, readOnly }: {
  client?: Record<string, unknown> & { id: string };
  returnTo?: string;
  readOnly?: boolean;
}) {
  const [state, action, pending] = useActionState(saveClient, null);
  return (
    <form action={action} className="card grid gap-3 sm:grid-cols-2">
      {client && <input type="hidden" name="id" value={client.id} />}
      {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}
      {CLIENT_FIELDS.map((f) => (
        <div key={f.name} className={"wide" in f && f.wide ? "sm:col-span-2" : ""}>
          <label className="label">{f.label}{"required" in f && f.required ? " *" : ""}</label>
          <input name={f.name} className="input" defaultValue={(client?.[f.name] as string) ?? ""}
            required={"required" in f && f.required} readOnly={readOnly} />
        </div>
      ))}
      {state?.error && <div className="text-sm text-red-600 sm:col-span-2">{state.error}</div>}
      {!readOnly && (
        <div className="sm:col-span-2">
          <button className="btn-primary" disabled={pending}>{pending ? "Сохранение…" : "Сохранить"}</button>
        </div>
      )}
    </form>
  );
}
