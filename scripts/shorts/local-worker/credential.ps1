param(
  [Parameter(Mandatory=$true)][string]$State,
  [Parameter(Mandatory=$true)][ValidateSet('device','openai')][string]$Name
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$protected = [IO.File]::ReadAllBytes((Join-Path $State ($Name + '.dpapi')))
$clear = [Security.Cryptography.ProtectedData]::Unprotect(
  $protected, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser
)
try { [Console]::Write([Text.Encoding]::UTF8.GetString($clear)) }
finally { [Array]::Clear($clear, 0, $clear.Length) }
