@echo off
chcp 65001 >nul
title ChocoNick - servidor (NAO FECHE esta janela)
cd /d "C:\ChocoNick"

echo ============================================================
echo   ChocoNick - iniciando
echo ============================================================
echo.
echo [1/3] Encerrando qualquer servidor antigo na porta 3000...
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":3000" ^| findstr LISTENING') do (
    taskkill /f /pid %%p >nul 2>&1
)
echo       ok.
echo.

echo [2/3] Abrindo o navegador (recarregue com F5 quando o servidor ficar pronto)...
start "" "http://localhost:3000"
echo.

echo [3/3] Subindo o servidor. Aguarde a linha:  Ready in ...
echo.
echo   *** NAO FECHE ESTA JANELA enquanto estiver usando o sistema. ***
echo   *** Para encerrar: clique nesta janela e aperte Ctrl+C.      ***
echo.
call npm run dev

echo.
echo ------------------------------------------------------------
echo  Servidor encerrado.
echo ------------------------------------------------------------
pause
