@echo off
chcp 65001 >nul
title ChocoNick - RESET (NAO FECHE esta janela)
cd /d "C:\ChocoNick"

echo ============================================================
echo   ChocoNick - RESET COMPLETO
echo   Use este quando o layout quebrar ou der erro estranho.
echo   Demora ~30s a mais na primeira abertura (recompila tudo).
echo ============================================================
echo.
echo [1/4] Encerrando servidores antigos na porta 3000...
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":3000" ^| findstr LISTENING') do (
    taskkill /f /pid %%p >nul 2>&1
)
echo       ok.
echo.

echo [2/4] Limpando cache de build (.next)...
if exist ".next" rmdir /s /q ".next"
echo       ok.
echo.

echo [3/4] Abrindo o navegador (recarregue com F5 quando ficar pronto)...
start "" "http://localhost:3000"
echo.

echo [4/4] Subindo o servidor. Aguarde:  Ready in ...
echo.
echo   *** NAO FECHE ESTA JANELA enquanto usar o sistema. Ctrl+C encerra. ***
echo.
call npm run dev

echo.
pause
