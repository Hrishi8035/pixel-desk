$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$folder='out/PixelDesk'
New-Item -Type Directory -Force $folder | Out-Null
Copy-Item host,shared,package.json,package-lock.json,start.cmd,start-usb.cmd,README.md,DECISIONS.md,PROJECT_PROGRESS.md -Destination $folder -Recurse -Force
foreach($name in 'node-forge','ws'){
 New-Item -Type Directory -Force "$folder/node_modules" | Out-Null
 Copy-Item "node_modules/$name" "$folder/node_modules" -Recurse -Force
}
Compress-Archive -Path "$folder/*" -DestinationPath PixelDesk-Windows.zip -Force
