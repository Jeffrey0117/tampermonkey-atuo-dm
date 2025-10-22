@echo off
echo Starting Chrome with remote debugging enabled...
echo.
echo Please login to Instagram in the opened Chrome browser
echo After login, run: python main.py
echo.

"C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="C:\selenium\ChromeProfile" https://www.instagram.com

pause