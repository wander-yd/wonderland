# Tries the character on the desktop with a real window, a real mouse and a real full screen. Run from the top folder after the app was built into out\.
# Needs WONDERLAND_HOME and WONDERLAND_BROWSER with a debug port, as in .github/workflows/apps.yml.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -ReferencedAssemblies System.Drawing.Primitives -TypeDefinition @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Drawing;
public static class Win {
  public struct Box { public int L, T, R, B; }
  delegate bool Each(IntPtr w, IntPtr l);
  [DllImport("user32")] static extern bool EnumWindows(Each f, IntPtr l);
  [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr w, out int p);
  [DllImport("user32")] static extern int GetWindowLong(IntPtr w, int i);
  [DllImport("user32")] static extern bool IsWindowVisible(IntPtr w);
  [DllImport("user32")] public static extern bool GetWindowRect(IntPtr w, out Box b);
  [DllImport("user32")] public static extern IntPtr WindowFromPoint(Point p);
  [DllImport("user32")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32")] public static extern void mouse_event(int f, int x, int y, int d, IntPtr e);
  // The window of the character: see-through, and not in the taskbar.
  public static IntPtr Pet(int process, bool seen) { var found = IntPtr.Zero; EnumWindows((w, l) => { int p; GetWindowThreadProcessId(w, out p); if (p == process && (GetWindowLong(w, -20) & 0x80088) == 0x80088 && (GetWindowLong(w, -20) & 0x8000000) != 0 && (!seen || IsWindowVisible(w))) found = w; return true; }, IntPtr.Zero); return found; }
  // The window of the house, an ordinary one with a title.
  public static IntPtr House(int process) { var found = IntPtr.Zero; EnumWindows((w, l) => { int p; GetWindowThreadProcessId(w, out p); if (p == process && IsWindowVisible(w) && (GetWindowLong(w, -20) & 0x80) == 0 && (GetWindowLong(w, -16) & 0xC00000) == 0xC00000) found = w; return true; }, IntPtr.Zero); return found; }
  [DllImport("user32")] static extern bool PostMessage(IntPtr w, int m, IntPtr a, IntPtr b);
  public static void Close(IntPtr w) { PostMessage(w, 0x10, IntPtr.Zero, IntPtr.Zero); }
  public static Box At(IntPtr w) { Box b; GetWindowRect(w, out b); return b; }
}
'@
function Until($what, $seconds, [scriptblock]$is) { $t = Get-Date; while (-not (& $is)) { if (((Get-Date) - $t).TotalSeconds -gt $seconds) { throw "not within $seconds s: $what" }; [System.Windows.Forms.Application]::DoEvents(); Start-Sleep -Milliseconds 100 }; "ok: $what ($([int]((Get-Date) - $t).TotalSeconds) s)" }
function Wait($ms) { $t = Get-Date; while (((Get-Date) - $t).TotalMilliseconds -lt $ms) { [System.Windows.Forms.Application]::DoEvents(); Start-Sleep -Milliseconds 20 } }
function Mouse($flags) { [Win]::mouse_event($flags, 0, 0, 0, [IntPtr]::Zero); Wait 120 }
function Picture($name) {      # also into the log, small: whoever reads it there may not be able to open the kept files
  $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save("$pwd\pictures\$name.png")
  $r = [Win]::At($pet); $w = [Math]::Min(420, $b.Width); $h = 320; $x = [Math]::Max(0, [Math]::Min($b.Width - $w, $r.L - 100)); $y = [Math]::Max(0, [Math]::Min($b.Height - $h, $r.T - 20))
  $c = $i.Clone((New-Object System.Drawing.Rectangle $x, $y, $w, $h), $i.PixelFormat); $m = New-Object System.IO.MemoryStream; $c.Save($m, [System.Drawing.Imaging.ImageFormat]::Jpeg); "PICTURE $name $([Convert]::ToBase64String($m.ToArray()))"
}
# Which points of the window take the mouse. '#' does, '.' lets it through.
function Map { $r = [Win]::At($pet); $script:on = @(); $script:off = @(); for ($y = $r.T + 4; $y -lt $r.B; $y += 10) { $line = ''; for ($x = $r.L + 3; $x -lt $r.R; $x += 6) { $p = New-Object System.Drawing.Point $x, $y; if ([Win]::WindowFromPoint($p) -eq $pet) { $script:on += $p; $line += '#' } else { $script:off += $p; $line += '.' } }; $line } }
function Middle { [void](Map); $script:on[[int]($script:on.Count / 2)] }
function CloseHouse { [Win]::Close([Win]::House($p.Id)); Until 'the house is closed' 20 { [Win]::House($p.Id) -eq [IntPtr]::Zero }; Wait 4000; if ($p.HasExited) { throw 'the app ended with the house' }; 'ok: the app goes on without the house' }

$p = Start-Process out\Wonderland.exe -PassThru
node apps/windows/pet.mjs 9333; if ($LASTEXITCODE) { throw 'the house could not send her out' }
$pet = [IntPtr]::Zero; Until 'she is on the desktop' 120 { $script:pet = [Win]::Pet($p.Id, $true); $script:pet -ne [IntPtr]::Zero }
CloseHouse

$screen = [System.Windows.Forms.Screen]::PrimaryScreen; $r = [Win]::At($pet); "window $($r.L),$($r.T) to $($r.R),$($r.B); screen $($screen.Bounds) without the taskbar $($screen.WorkingArea)"
Map; Picture 'pet'
$all = $on.Count + $off.Count; if ($on.Count -lt $all * 0.05 -or $on.Count -gt $all * 0.6) { throw "$($on.Count) of $all points take the mouse" }; "ok: $($on.Count) of $all points take the mouse"

# Real clicks, on a window under her that counts them.
$under = New-Object System.Windows.Forms.Form -Property @{ StartPosition = 'Manual'; Bounds = $screen.WorkingArea; Text = 'under her' }; $script:hits = 0; $under.Add_MouseDown({ $script:hits++ }); $under.Show(); $under.Activate(); Wait 1500
[void](Map); $rows = $off | Where-Object { $_.Y -gt [Win]::At($pet).T + 30 -and $_.Y -lt $screen.WorkingArea.Bottom - 10 }; $empty = $rows[0]; [void][Win]::SetCursorPos($empty.X, $empty.Y); Mouse 2; Mouse 4; Wait 300; if ($script:hits -ne 1) { throw "a click on an empty part arrived $($script:hits) times below" }; 'ok: a click on an empty part goes to the window below'
$q = Middle; [void][Win]::SetCursorPos($q.X, $q.Y); Mouse 2; Mouse 4; Wait 1500; if ($script:hits -ne 1) { throw 'a click on her went through' }; 'ok: a click on her stays with her'; Picture 'pet-wave'
Wait 4000; $q = Middle; $r = [Win]::At($pet); [void][Win]::SetCursorPos($q.X, $q.Y); Mouse 2; for ($i = 1; $i -le 20; $i++) { [void][Win]::SetCursorPos($q.X - 10 * $i, $q.Y - 10 * $i); Wait 60 }; Wait 1500; $s = [Win]::At($pet); Picture 'pet-held'
"dragged by $($s.L - $r.L),$($s.T - $r.T)"; if ([Math]::Abs($s.L - $r.L + 200) -gt 12 -or [Math]::Abs($s.T - $r.T + 200) -gt 12) { throw 'she does not follow the mouse' }
Mouse 4; Until 'she is back on the taskbar' 10 { [Math]::Abs([Win]::At($pet).B - $r.B) -le 2 }

# A window over the whole screen, then back.
$under.FormBorderStyle = 'None'; $under.Bounds = $screen.Bounds; $under.Activate(); $q = $under.PointToScreen((New-Object System.Drawing.Point 20, 20)); [void][Win]::SetCursorPos($q.X, $q.Y); Mouse 2; Mouse 4
Until 'she hides from a full screen' 6 { [Win]::Pet($p.Id, $true) -eq [IntPtr]::Zero }
$under.Close(); Until 'she comes back' 6 { [Win]::Pet($p.Id, $true) -ne [IntPtr]::Zero }

# What it costs with the house closed.
Wait 5000; $family = @($p.Id); do { $n = $family.Count; $family = @($family + (Get-CimInstance Win32_Process | Where-Object { $family -contains $_.ParentProcessId } | ForEach-Object ProcessId) | Sort-Object -Unique) } while ($family.Count -gt $n)
Get-Process -Id $family | ForEach-Object { "$($_.ProcessName) $([int]($_.PrivateMemorySize64 / 1MB)) MB private, $([int]($_.WorkingSet64 / 1MB)) MB in use" }
$a = (Get-Process -Id $family | Measure-Object CPU -Sum).Sum; Wait 20000; "processor: $([Math]::Round(((Get-Process -Id $family | Measure-Object CPU -Sum).Sum - $a) / 20 * 100)) % of one core, drawn without a graphics card"

# The app opened again shows the house, and she stays.
$again = Start-Process out\Wonderland.exe -PassThru; if (-not $again.WaitForExit(20000)) { throw 'the second one does not end' }
Until 'the house opens again' 30 { [Win]::House($p.Id) -ne [IntPtr]::Zero }
node apps/windows/pet.mjs 9333 out; if ($LASTEXITCODE) { throw 'the house does not know that she is out' }
CloseHouse

# Home, by the menu.
$q = Middle; [void][Win]::SetCursorPos($q.X, $q.Y); Mouse 8; Mouse 16; Wait 800; Picture 'pet-menu'; [void][Win]::SetCursorPos($q.X + 30, $q.Y + 14)
$menu = [Win]::WindowFromPoint((New-Object System.Drawing.Point ($q.X + 30), ($q.Y + 14))); if ($menu -eq $pet) { $f = [Win]::At($pet); "menu not below the mouse at $($q.X),$($q.Y), her window ends at $($f.B)"; [void][Win]::SetCursorPos($q.X + 30, $q.Y - 34) }
Mouse 2; Mouse 4; if (-not $p.WaitForExit(20000)) { throw 'the app goes on after she went home and the house is closed' }; 'ok: she went home, and the app ended'
