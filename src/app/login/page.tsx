"use client";
import { useActionState } from "react";
import { login } from "./actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form action={action} className="card w-full max-w-sm space-y-4">
        <div className="text-center">
          <div className="text-2xl font-bold text-indigo-600">ФФ Ассистент</div>
          <div className="text-sm text-slate-500">Вход в систему</div>
        </div>
        <div>
          <label className="label">Логин</label>
          <input name="login" className="input" autoComplete="username" autoCapitalize="none" required />
        </div>
        <div>
          <label className="label">Пароль</label>
          <input name="password" type="password" className="input" autoComplete="current-password" required />
        </div>
        {state?.error && <div className="text-sm text-red-600">{state.error}</div>}
        <button className="btn-primary w-full" disabled={pending}>{pending ? "Вход…" : "Войти"}</button>
      </form>
    </main>
  );
}
