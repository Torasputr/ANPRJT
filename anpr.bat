@echo off
call "C:\ProgramData\anaconda3\Scripts\activate.bat" anpr

pushd backend
start "ANPR Backend" cmd /k python main.py popd

start "ANPR Frontend" cmd /k npm start