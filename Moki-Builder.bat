@echo off
title Moki-Builder
cd /d "%~dp0"
start "" http://127.0.0.1:8773
node tools\builder\server.mjs
pause
