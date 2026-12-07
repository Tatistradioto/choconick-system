"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Login automático para uso local (1 usuário).
 * Se não houver sessão, entra com as credenciais de NEXT_PUBLIC_AUTO_LOGIN_*.
 * Se a conta não existir ainda, cria e entra.
 * Ligado por NEXT_PUBLIC_AUTO_LOGIN=true no .env.local.
 */
export function AutoLoginGate() {
  const [msg, setMsg] = useState("Entrando…");
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    (async () => {
      const email = process.env.NEXT_PUBLIC_AUTO_LOGIN_EMAIL;
      const password = process.env.NEXT_PUBLIC_AUTO_LOGIN_PASSWORD;
      if (!email || !password) {
        setMsg("Auto-login não configurado. Preencha NEXT_PUBLIC_AUTO_LOGIN_EMAIL e _PASSWORD no .env.local.");
        return;
      }

      let supabase;
      try {
        supabase = createClient();
      } catch (e) {
        setMsg(e instanceof Error ? e.message : "Supabase não configurado.");
        return;
      }

      // 1) tenta entrar
      let { error } = await supabase.auth.signInWithPassword({ email, password });

      // 2) se falhou, tenta criar a conta e entrar de novo
      if (error) {
        const { error: signUpErr } = await supabase.auth.signUp({ email, password });
        const jaExiste = signUpErr && /registered|already|exists/i.test(signUpErr.message);
        if (signUpErr && !jaExiste) {
          setMsg("Não consegui criar a conta automaticamente: " + signUpErr.message);
          return;
        }
        ({ error } = await supabase.auth.signInWithPassword({ email, password }));
      }

      if (error) {
        setMsg(
          "Não consegui entrar automaticamente (" +
            error.message +
            "). No Supabase: Authentication → Users → " +
            email +
            " → redefina a senha para o valor de NEXT_PUBLIC_AUTO_LOGIN_PASSWORD (não apague o usuário, isso apaga os dados) e recarregue."
        );
        return;
      }

      window.location.href = "/dashboard";
    })();
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 text-center text-sm text-foreground/70">
      {msg}
    </div>
  );
}
