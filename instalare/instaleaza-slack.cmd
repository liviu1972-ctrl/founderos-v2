@echo off
rem Programul de instalare pentru Slack (optional), in spatiul personal. Dublu clic pe acest fisier, dupa
rem instaleaza-founderos.cmd. Porneste scriptul de alaturi, ocolind doar pentru el oprirea scripturilor din Windows.
rem Argumentele trec mai departe (de exemplu: instaleaza-slack.cmd -DoarVerifica).
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0instaleaza-slack.ps1" %*
echo.
pause
