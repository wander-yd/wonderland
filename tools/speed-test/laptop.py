# python3 laptop.py <test copy folder with server.ps1 and phone/> <folder made by build.sh> <zip to write>
# A folder for Windows: double-click, scan the code with a phone, film, read the result. It uses the small web server of the laptop test copy.
import pathlib, shutil, sys, tempfile, zipfile
copy, built, out = map(pathlib.Path, sys.argv[1:]); crlf = lambda s: s.replace('\r\n', '\n').replace('\n', '\r\n')
def swap(text, pairs):
  for a, b in pairs:
    if a not in text: sys.exit(f'not found any more: {a}')
    text = text.replace(a, b)
  return text
with tempfile.TemporaryDirectory() as d:
  t = pathlib.Path(d); shutil.copytree(copy / 'phone', t / 'phone'); shutil.copytree(built, t / 'house'); help_page = t / 'phone/index.html'
  help_page.write_text(swap(help_page.read_text('utf-8'), [('用手機玩 Wonderland', '動捕速度測試：用手機或平板打開'), ('雙擊「用手機玩 Phone」', '雙擊「速度測試 Speed test」'), ('在這台電腦也打開 Wonderland', '也測試這台電腦'),
    ('玩的時候，電腦要開着，黑色視窗也不要關。手機第一次打開要等久一點。手機和電腦的角色存檔是分開的。', '測試的時候，電腦要開着，黑色視窗也不要關。第一次打開要下載約 25 MB，會等久一點。拍的影片只留在手機或平板上，不會傳到這台電腦。'), ('但只看得到遊戲', '但只看得到測試頁')]), 'utf-8')
  server = swap((copy / 'server.ps1').read_text('utf-8-sig'), [('Wonderland 測試版已啟動 / is running', '動捕速度測試已啟動 / speed test is running'), ('玩的時候不要關這個視窗', '測試的時候不要關這個視窗'), ('while playing', 'while testing')])
  (t / 'server.ps1').write_bytes(b'\xef\xbb\xbf' + crlf(server).encode())
  (t / '速度測試 Speed test.bat').write_bytes(crlf('@echo off\ntitle Speed test\npowershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Phone\nif errorlevel 1 pause\n').encode('ascii'))
  with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(t.rglob('*')):
      if f.is_file(): z.write(f, f.relative_to(t).as_posix())
