param([string]$Action)
$ErrorActionPreference='Stop'
Add-Type -Path "$PSScriptRoot\Win.cs"
switch($Action){
 'Louder' {[Win]::Speaker(2);return}
 'Quieter' {[Win]::Speaker(-2);return}
 'Lock' {if(![Win]::LockWorkStation()){throw 'Failed'}; 'Locked';return}
 'Screenshot' {
 Add-Type -AssemblyName System.Drawing,System.Windows.Forms
 $folder=if($env:DESK_SHOTS){$env:DESK_SHOTS}else{"$PSScriptRoot\..\data\shots"}
 [IO.Directory]::CreateDirectory($folder)|Out-Null
 $b=[Windows.Forms.SystemInformation]::VirtualScreen
 $img=New-Object Drawing.Bitmap $b.Width,$b.Height
 $g=[Drawing.Graphics]::FromImage($img)
 $g.CopyFromScreen($b.Location,[Drawing.Point]::Empty,$b.Size)
 $file=(Get-Date -Format 'yyyyMMdd-HHmmss-fff')+'.png'
 $img.Save((Join-Path $folder $file),[Drawing.Imaging.ImageFormat]::Png)
 $g.Dispose();$img.Dispose(); "Saved $file";return}
 'Microphone' {[Win]::Mic($true);return}
 'Mic state' {& "$PSScriptRoot\media.ps1";return}
}
if($Action -in 'Previous','Next','Play / pause'){& "$PSScriptRoot\media.ps1" -Command $Action;return}
if($Action -eq 'Mute'){[Win]::Send(173);Start-Sleep -Milliseconds 160;[Win]::Speaker(0);return}
throw 'Unsupported'
