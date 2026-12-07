@echo off
rem Programul de instalare pentru Gmail-ul secundar (optional): al doilea cont Gmail, citit de asistent. Dublu clic pe
rem acest fisier, dupa instaleaza-founderos.cmd. Porneste scriptul de alaturi, ocolind doar pentru el oprirea
rem scripturilor din Windows. Argumentele trec mai departe (de exemplu: instaleaza-gmail-secundar.cmd -DoarVerifica).
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0instaleaza-gmail-secundar.ps1" %*
echo.
pause
