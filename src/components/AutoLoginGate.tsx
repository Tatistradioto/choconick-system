"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Login automático SOMENTE para uso local em desenvolvimento (1 usuário).
 * ATENÇÃO: nunca configure NEXT_PUBLIC_AUTO_LOGIN_* na Vercel/produção:
 * variáveis NEXT_PUBLIC_* vão para o código do navegador e qualquer
 * visitante veria o e-mail e a senha. Em produção, use o login normal.
 * Ligado somente com NODE_ENV=development + NEXT_PUBLIC_AUTO_LOGIN=true
 * no .env.local. Não cria conta automaticamente: só tenta entrar.
 */
export function AutoLoginGate() {
  const [msg, setMsg] = useState("Entrando…");
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    (async () => {
      // Auto-login só em desenvolvimento. Em produção, nunca entra aqui:
      // o layout do dashboard redireciona para /login normal.
      const autoLoginEnabled =
        process.env.NODE_ENV === "development" &&
        process.env.NEXT_PUBLIC_AUTO_LOGIN === "true";
      if (!autoLoginEnabled) {
        setMsg("Auto-login desativado. Faça login com seu e-mail e senha.");
        return;
      }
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
