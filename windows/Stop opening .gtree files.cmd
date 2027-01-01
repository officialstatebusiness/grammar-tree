@echo off
start "" /wait "%~dp0GrammarTree.exe" --file-types off
if errorlevel 1 (echo That did not work.) else (echo Done: .gtree files no longer open with Grammar Tree.)
pause
