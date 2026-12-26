# python3 laptop.py <zip to write> : the earbuds test as a folder for Windows, to start with a double-click.
import pathlib, sys, zipfile
me = pathlib.Path(__file__).parent; crlf = lambda s: s.replace('\r\n', '\n').replace('\n', '\r\n').encode()
with zipfile.ZipFile(sys.argv[1], 'w', zipfile.ZIP_DEFLATED) as z:
  z.writestr('buds.ps1', b'\xef\xbb\xbf' + crlf((me / 'buds.ps1').read_text('utf-8')))             # Windows PowerShell needs the mark to read Chinese
  z.write(me / 'page.html', 'page.html')
  z.writestr('耳機測試 Buds test.bat', crlf('@echo off\ntitle Buds test\npowershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0buds.ps1"\nif errorlevel 1 pause\n'))
