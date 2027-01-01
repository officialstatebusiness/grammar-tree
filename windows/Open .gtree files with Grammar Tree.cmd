@echo off
start "" /wait "%~dp0GrammarTree.exe" --file-types on
if errorlevel 1 (echo That did not work.) else (echo Done: double-clicking a .gtree file now opens Grammar Tree. If you move this folder, run this again.)
pause
