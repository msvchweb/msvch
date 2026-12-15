Dim fso, shell, base, env, cmd
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
base = fso.GetParentFolderName(WScript.ScriptFullName)
Set env = shell.Environment("PROCESS")
env("SHORTS_PC_STATE") = base
cmd = "cmd.exe /d /s /c " & Chr(34) & Chr(34) & base & "\runtime\node.exe" & Chr(34) & " " & Chr(34) & base & "\worker.mjs" & Chr(34) & " >> " & Chr(34) & base & "\worker.log" & Chr(34) & " 2>&1" & Chr(34)
shell.Run cmd, 0, False
