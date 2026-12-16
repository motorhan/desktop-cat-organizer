'use strict';
// Windows'a özel eylemler. Sabit PowerShell betikleri -EncodedCommand ile çalıştırılır.
// Betiklere kullanıcıdan gelen hiçbir metin girmez; yalnız doğrulanmış tamsayılar eklenir.
const { execFile } = require('child_process');
const path = require('path');

const BROWSERS = ['chrome', 'msedge', 'firefox', 'opera', 'brave', 'vivaldi', 'arc', 'zen', 'librewolf', 'yandex'];

const CSHARP = String.raw`
Add-Type -TypeDefinition @"
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic; using System.Diagnostics;
public static class PW {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int idx);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int hh, bool r);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll")] public static extern bool LockWorkStation();
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int attr, out int val, int size);
  static readonly string[] SkipClass = { "Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd" };
  public static List<IntPtr> Top() {
    var list = new List<IntPtr>();
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h) || GetWindowTextLength(h) == 0) return true;
      if (GetWindow(h, 4) != IntPtr.Zero) return true;
      if ((GetWindowLong(h, -20) & 0x80) != 0) return true;
      int cloaked; if (DwmGetWindowAttribute(h, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
      var sb = new StringBuilder(64); GetClassName(h, sb, 64);
      if (Array.IndexOf(SkipClass, sb.ToString()) >= 0) return true;
      if (Proc(h) == "pati") return true;
      list.Add(h); return true;
    }, IntPtr.Zero);
    return list;
  }
  public static string Proc(IntPtr h) {
    uint pid; GetWindowThreadProcessId(h, out pid);
    try { return Process.GetProcessById((int)pid).ProcessName.ToLowerInvariant(); } catch { return ""; }
  }
  public static void Key(byte vk, bool up) { keybd_event(vk, 0, up ? 2u : 0u, UIntPtr.Zero); }
  public static void Combo(byte[] mods, byte key) {
    foreach (var m in mods) Key(m, false);
    Key(key, false); Key(key, true);
    for (int i = mods.Length - 1; i >= 0; i--) Key(mods[i], true);
  }
  public static bool Focus(IntPtr h) {
    if (IsIconic(h)) ShowWindow(h, 9);
    if (SetForegroundWindow(h) && GetForegroundWindow() == h) return true;
    Key(0x12, false); Key(0x12, true);
    SetForegroundWindow(h);
    System.Threading.Thread.Sleep(80);
    return GetForegroundWindow() == h;
  }
}
"@
`;

const browserList = `@(${BROWSERS.map(b => `'${b}'`).join(',')})`;

function findBrowser() {
  return `$w = [PW]::Top() | Where-Object { ${browserList} -contains [PW]::Proc($_) } | Select-Object -First 1
if (-not $w) { 'NOBROWSER'; exit }
$p = [PW]::Proc($w)
if (-not [PW]::Focus($w)) { 'NOFOCUS'; exit }
Start-Sleep -Milliseconds 200
`;
}

const SCRIPTS = {
  closeTabs: n => CSHARP + findBrowser() + `
for ($i = 0; $i -lt ${n}; $i++) {
  if ([PW]::GetForegroundWindow() -ne $w) { "PARTIAL:$i"; exit }
  [PW]::Combo([byte[]]@(0x11), 0x57); Start-Sleep -Milliseconds 160
}
"OK:$p"`,
  reopenTab: () => CSHARP + findBrowser() + `
[PW]::Combo([byte[]]@(0x11,0x10), 0x54)
"OK:$p"`,
  tile: () => CSHARP + `
[PW]::SetProcessDPIAware() | Out-Null
Add-Type -AssemblyName System.Windows.Forms
$wa = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
$ws = @([PW]::Top() | Where-Object { -not [PW]::IsIconic($_) } | Select-Object -First 12)
$n = $ws.Count
if ($n -eq 0) { 'NONE'; exit }
$cols = [math]::Ceiling([math]::Sqrt($n)); $rows = [math]::Ceiling($n / $cols)
$cw = [math]::Floor($wa.Width / $cols); $ch = [math]::Floor($wa.Height / $rows)
for ($i = 0; $i -lt $n; $i++) {
  $h = $ws[$i]
  if ([PW]::IsZoomed($h)) { [PW]::ShowWindow($h, 9) | Out-Null }
  $c = $i % $cols; $r = [math]::Floor($i / $cols)
  [PW]::MoveWindow($h, $wa.X + $c * $cw, $wa.Y + $r * $ch, $cw, $ch, $true) | Out-Null
}
"OK:$n"`,
  toggleDesktop: () => `(New-Object -ComObject Shell.Application).ToggleDesktop(); 'OK'`,
  mute: () => CSHARP + `[PW]::Key(0xAD, $false); [PW]::Key(0xAD, $true); 'OK'`,
  lock: () => CSHARP + `[PW]::LockWorkStation() | Out-Null; 'OK'`,
  emptyRecycle: () => `$n = (New-Object -ComObject Shell.Application).NameSpace(10).Items().Count
if ($n -gt 0) { Clear-RecycleBin -Force -ErrorAction SilentlyContinue }
"OK:$n"`,
};

const ACTIONS = Object.keys(SCRIPTS);

function clampCount(n) {
  if (n === undefined || n === null) return 1;
  if (typeof n !== 'number' || !Number.isInteger(n)) throw new Error('Geçersiz sayı');
  return Math.min(Math.max(n, 1), 10);
}

function buildScript(action, n) {
  if (!Object.prototype.hasOwnProperty.call(SCRIPTS, action)) throw new Error('Bilinmeyen eylem: ' + action);
  return "$ErrorActionPreference = 'Stop'\n" + SCRIPTS[action](clampCount(n));
}

function encode(script) {
  return Buffer.from(script, 'utf16le').toString('base64');
}

const NAMES = { chrome: 'Chrome', msedge: 'Edge', firefox: 'Firefox', opera: 'Opera', brave: 'Brave',
  vivaldi: 'Vivaldi', arc: 'Arc', zen: 'Zen', librewolf: 'LibreWolf', yandex: 'Yandex' };

/** PowerShell çıktısını kedinin cümlesine çevirir. */
function describe(action, out, n = 1) {
  const line = String(out || '').trim().split(/\r?\n/).pop() || '';
  const [code, arg = ''] = line.split(':');
  const br = NAMES[arg] || arg;
  if (code === 'NOBROWSER') return 'Açık bir tarayıcı bulamadım. 🧐';
  if (code === 'NOFOCUS') return 'Tarayıcıyı öne getiremedim. Bir kez tarayıcıya tıklayıp tekrar dene.';
  if (code === 'PARTIAL') return `${arg} sekmeyi kapattım, sonra tarayıcı arka plana geçti, durdum.`;
  if (code === 'NONE') return 'Dizecek açık pencere yok.';
  if (code !== 'OK') return 'Mıy… bunu yapamadım. 😿';
  switch (action) {
    case 'closeTabs': return n === 1 ? `${br} içindeki son sekmeyi kapattım. ✂️` : `${br} içinde ${n} sekmeyi kapattım. ✂️`;
    case 'reopenTab': return `${br} içinde kapattığın sekmeyi geri açtım. ↩️`;
    case 'tile': return `${arg} pencereyi yan yana dizdim. 🪟`;
    case 'toggleDesktop': return 'Tamam, masaüstü!';
    case 'mute': return 'Sesi değiştirdim. 🔇';
    case 'lock': return 'Ekranı kilitledim, ben de buradayım. 🔒';
    case 'emptyRecycle': return Number(arg) > 0 ? `Geri dönüşüm kutusundaki ${arg} öğeyi temizledim. 🗑️` : 'Geri dönüşüm kutusu zaten boş.';
    default: return 'Tamam!';
  }
}

function powershellPath(env = process.env) {
  const root = env.SystemRoot || env.windir || 'C:\\Windows';
  return path.win32.join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
}

function run(action, n, execFileImpl = execFile) {
  const script = buildScript(action, n);
  return new Promise(resolve => {
    execFileImpl(powershellPath(),
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-EncodedCommand', encode(script)],
      { windowsHide: true, timeout: 20000 },
      (err, stdout) => resolve(err && !stdout ? 'ERR' : String(stdout || '')));
  });
}

module.exports = { ACTIONS, BROWSERS, buildScript, encode, clampCount, describe, run, powershellPath };
