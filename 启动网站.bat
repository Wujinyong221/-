@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0"
py -3 -c "import sys;sys.exit(sys.version_info < (3,7))" >nul 2>&1
if not errorlevel 1 (
  py -3 start.py
  goto done
)
python -c "import sys;sys.exit(sys.version_info < (3,7))" >nul 2>&1
if not errorlevel 1 (
  python start.py
  goto done
)
echo 请先安装 Python 3.7 或更高版本，并勾选 Add Python to PATH。
echo 安装后请重新双击本启动文件。
echo https://www.python.org/downloads/
pause
goto leave
:done
if errorlevel 1 pause
:leave
popd
endlocal
