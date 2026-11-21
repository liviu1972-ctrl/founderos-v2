@echo off
rem Programul de instalare founderOS pentru Windows 11 (nivelul 1). Dublu clic pe acest fisier.
rem Porneste scriptul de alaturi, ocolind doar pentru el oprirea scripturilor din Windows. Argumentele trec mai departe
rem (de exemplu: instaleaza-founderos.cmd -DoarVerifica).
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0instaleaza-founderos.ps1" %*
echo.
pause
