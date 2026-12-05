@echo off
rem Programul de instalare al nivelului 2 (organizatia), pentru Windows 11. Dublu clic pe acest fisier.
rem Porneste scriptul de alaturi, ocolind doar pentru el oprirea scripturilor din Windows. Argumentele trec mai departe
rem (de exemplu: instaleaza-organizatie.cmd -DoarVerifica).
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0instaleaza-organizatie.ps1" %*
echo.
pause
