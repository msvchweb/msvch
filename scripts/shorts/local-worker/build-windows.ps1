param(
  [Parameter(Mandatory=$true)][string]$RuntimeKit,
  [Parameter(Mandatory=$true)][string]$Output,
  [Parameter(Mandatory=$true)][ValidatePattern('^[0-9.]+$')][string]$Version
)
$ErrorActionPreference = 'Stop'
$kit = (Resolve-Path -LiteralPath $RuntimeKit).Path
$target = [IO.Path]::GetFullPath($Output)
if ([IO.Path]::GetExtension($target) -ne '.exe' -or (Test-Path -LiteralPath $target)) {
  throw 'Specify a new .exe path.'
}
foreach ($item in @('node.exe','python\python.exe','ffmpeg.exe','ffprobe.exe','python\Lib\site-packages\yt_dlp\__main__.py',
    'whisper-medium\model.bin','hyperframes\bin\hyperframes.mjs','chrome\chrome-headless-shell.exe',
    'font.ttf','gsap.min.js','THIRD-PARTY-NOTICES.txt')) {
  if (-not (Test-Path -LiteralPath (Join-Path $kit $item) -PathType Leaf)) { throw "Runtime kit is missing $item" }
}
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $compiler)) { throw 'Windows .NET Framework compiler is unavailable.' }
$parent = [IO.Path]::GetDirectoryName($target)
[void][IO.Directory]::CreateDirectory($parent)
$stage = Join-Path $parent ('msvch-package-' + [Guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($stage)
$stub = Join-Path $stage 'stub.exe'
try {
  & $compiler /nologo /codepage:65001 /target:winexe /platform:x64 /out:$stub /reference:System.Windows.Forms.dll /reference:System.IO.Compression.dll /reference:System.IO.Compression.FileSystem.dll (Join-Path $PSScriptRoot 'Setup.cs')
  if ($LASTEXITCODE -ne 0) { throw 'Setup launcher compilation failed.' }
  & python (Join-Path $PSScriptRoot 'write-installer.py') $PSScriptRoot $kit $stub $stage $target $Version
  if ($LASTEXITCODE -ne 0) { throw 'Setup archive build failed.' }
  Get-FileHash -LiteralPath $target -Algorithm SHA256
} finally {
  $resolved = (Resolve-Path -LiteralPath $stage).Path
  if ([IO.Path]::GetDirectoryName($resolved) -eq $parent -and
      [IO.Path]::GetFileName($resolved) -match '^msvch-package-[0-9a-f]{32}$') {
    Remove-Item -LiteralPath $resolved -Recurse -Force
  }
}
