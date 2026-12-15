$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Security
$shortsInstallRoot = Join-Path $env:LOCALAPPDATA 'MsvchShorts'
$shortsBuild = (Get-Content -LiteralPath (Join-Path $PSScriptRoot 'build-id.txt') -Raw).Trim()
if ($shortsBuild -notmatch '^[0-9.]+$') { throw 'Invalid build version.' }

$form = [Windows.Forms.Form]::new()
$form.Text = '명성비전교회 쇼츠 제작 설치'
$form.ClientSize = [Drawing.Size]::new(530, 240)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.Font = [Drawing.Font]::new('Malgun Gothic', 10)

function Add-Label([string]$Text, [int]$Y) {
  $label = [Windows.Forms.Label]::new()
  $label.Text = $Text
  $label.SetBounds(22, $Y, 486, 25)
  $form.Controls.Add($label)
}
function Add-Field([int]$Y) {
  $field = [Windows.Forms.TextBox]::new()
  $field.SetBounds(24, $Y, 480, 28)
  $form.Controls.Add($field)
  return $field
}
Add-Label 'msvch.org 쇼츠 관리 화면에서 발급한 등록 코드' 23
$code = Add-Field 51
$code.MaxLength = 12
Add-Label 'OpenAI API 키' 90
$key = Add-Field 118
$key.UseSystemPasswordChar = $true
Add-Label '홈페이지에서 선택한 설교 영상을 YouTube에서 가져옵니다.' 159
$button = [Windows.Forms.Button]::new()
$button.Text = 'PC 사전 점검'
$code.Enabled = $key.Enabled = $false
$button.SetBounds(350, 191, 154, 32)
$form.AcceptButton = $button
$form.Controls.Add($button)
$status = [Windows.Forms.Label]::new()
$status.SetBounds(24, 191, 310, 36)
$form.Controls.Add($status)
$status.Text = '등록 정보 없이 먼저 점검하세요.'

function Write-Protected([string]$Name, [string]$Value, [string]$Folder) {
  $clear = [Text.Encoding]::UTF8.GetBytes($Value)
  try {
    $encrypted = [Security.Cryptography.ProtectedData]::Protect(
      $clear, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser
    )
    [IO.File]::WriteAllBytes((Join-Path $Folder ($Name + '.dpapi')), $encrypted)
  } finally { [Array]::Clear($clear, 0, $clear.Length) }
}

$button.Add_Click({
  if (-not $code.Enabled) {
    $form.Enabled = $false
    $status.Text = '한국어 전사와 렌더링 점검 중…'
    $form.Refresh()
    try {
      $env:SHORTS_PC_STATE = $PSScriptRoot
      $checkLog = Join-Path $shortsInstallRoot 'check.log'
      $device = & (Join-Path $PSScriptRoot 'runtime\node.exe') (Join-Path $PSScriptRoot 'check.mjs') (Join-Path $PSScriptRoot 'check') auto $checkLog
      if ($LASTEXITCODE -ne 0 -or $device -notin 'cpu','cuda') { throw "점검 실패. 로그를 확인하세요. $checkLog" }
      $script:checkedDevice = $device
      $status.Text = "점검 통과 ($device) · 등록 정보 입력"
      if ($device -eq 'cpu') {
        [Windows.Forms.MessageBox]::Show($form, "GPU 전사 시험이 실패해 CPU를 사용합니다. 자세한 내용은 $checkLog 에서 확인하세요.", 'CPU 전사') | Out-Null
      }
      $button.Text = '연결하고 설치'
      $code.Enabled = $key.Enabled = $true
    } catch {
      $status.Text = 'PC 점검 실패'
      [Windows.Forms.MessageBox]::Show($form, $_.Exception.Message, '쇼츠 점검') | Out-Null
    } finally { $form.Enabled = $true }
    return
  }
  if ($code.Text.Trim() -notmatch '^[a-fA-F0-9]{12}$' -or $key.Text.Trim() -notmatch '^sk-[A-Za-z0-9_-]+$') {
    $status.Text = '등록 코드와 OpenAI 키를 확인하세요.'
    return
  }
  $form.Enabled = $false
  $status.Text = '도구와 연결을 확인하는 중…'
  $form.Refresh()
  try {
    $installVersion = $shortsBuild + '-' + [Guid]::NewGuid().ToString('N').Substring(0, 8)
    $installApp = Join-Path $shortsInstallRoot ('versions\' + $installVersion)
    $runtimeSource = Join-Path $PSScriptRoot 'runtime'
    $runtimeTarget = Join-Path $installApp 'runtime'
    [void][IO.Directory]::CreateDirectory($installApp)
    Move-Item -LiteralPath $runtimeSource -Destination $runtimeTarget
    Get-ChildItem -LiteralPath $PSScriptRoot -File |
      Where-Object { $_.Extension -in '.mjs','.py','.ps1','.vbs','.txt','.wav' } |
      Copy-Item -Destination $installApp

    $env:SHORTS_PC_STATE = $installApp
    $settings = @{ site = 'https://msvch.org'; speechMode = 'auto'; checkedDevice = $script:checkedDevice } | ConvertTo-Json
    [IO.File]::WriteAllText((Join-Path $installApp 'settings.json'), $settings, [Text.UTF8Encoding]::new($false))
    $node = Join-Path $runtimeTarget 'node.exe'
    Write-Protected 'openai' $key.Text.Trim() $installApp
    & $node (Join-Path $installApp 'check.mjs') --api
    if ($LASTEXITCODE -ne 0) { throw 'OpenAI 키와 모델 사용 권한을 확인하세요.' }
    $token = & $node (Join-Path $installApp 'worker.mjs') register $code.Text.Trim().ToUpperInvariant()
    if ($LASTEXITCODE -ne 0 -or $token -notmatch '^[a-f0-9]{64}$') { throw '연결 실패. 새 등록 코드를 발급받아 다시 시도하세요.' }
    Write-Protected 'device' $token $installApp

    $startup = [Environment]::GetFolderPath([Environment+SpecialFolder]::Startup)
    $linkPath = Join-Path $startup 'MsvchShorts.lnk'
    $oldLink = if (Test-Path -LiteralPath $linkPath) { [IO.File]::ReadAllBytes($linkPath) }
    $link = (New-Object -ComObject WScript.Shell).CreateShortcut($linkPath)
    $link.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
    $link.Arguments = '"' + (Join-Path $installApp 'launch.vbs') + '"'
    $link.WorkingDirectory = $installApp
    try {
      $link.Save()
      Start-Process -FilePath $link.TargetPath -ArgumentList $link.Arguments -WindowStyle Hidden
    } catch {
      if ($oldLink) { [IO.File]::WriteAllBytes($linkPath, $oldLink) }
      elseif (Test-Path -LiteralPath $linkPath) { Remove-Item -LiteralPath $linkPath }
      throw
    }
    [Windows.Forms.MessageBox]::Show($form, "설치 완료 ($script:checkedDevice) · 로그 위치 $installApp\worker.log", '쇼츠 설치') | Out-Null
    $form.Close()
  } catch {
    $status.Text = '설치 실패. 등록 코드·도구 점검을 확인하세요.'
    [Windows.Forms.MessageBox]::Show($form, $_.Exception.Message, '쇼츠 설치 오류') | Out-Null
    if ($installApp -and (Test-Path -LiteralPath $runtimeTarget) -and -not (Test-Path -LiteralPath $runtimeSource)) {
      Move-Item -LiteralPath $runtimeTarget -Destination $runtimeSource -ErrorAction SilentlyContinue
      Remove-Item -LiteralPath (Join-Path $installApp 'openai.dpapi') -ErrorAction SilentlyContinue
    }
  } finally {
    $form.Enabled = $true
  }
})
[void]$form.ShowDialog()
$key.Clear()
