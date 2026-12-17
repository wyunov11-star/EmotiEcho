Set WshShell = CreateObject("WScript.Shell")
Set FSO = CreateObject("Scripting.FileSystemObject")

projectPath = FSO.GetParentFolderName(WScript.ScriptFullName)
batPath = FSO.BuildPath(projectPath, "start_emotiecho.bat")

WshShell.Run Chr(34) & batPath & Chr(34), 0, False
