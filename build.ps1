$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
function Invoke-BuildStep($tool,[string[]]$paramsList){
 & $tool @paramsList
 if($LASTEXITCODE){throw "$tool failed"}
}
$sdk=if($env:ANDROID_HOME){$env:ANDROID_HOME}else{"$HOME\AppData\Local\Android\Sdk"}
$bt="$sdk\build-tools\36.1.0"
$jar="$sdk\platforms\android-36\android.jar"
Invoke-BuildStep npm.cmd @('run','check')
Invoke-BuildStep npm.cmd @('run','build')
Copy-Item node_modules/@fontsource/pixelify-sans/LICENSE dist/Pixelify-LICENSE.txt
Copy-Item node_modules/@fontsource/silkscreen/LICENSE dist/Silkscreen-LICENSE.txt
Invoke-BuildStep node @('host/cert.ts')
Invoke-BuildStep node @('host/config.ts')
New-Item -Force -ItemType Directory out/classes,out/res/raw,out/dex | Out-Null
Copy-Item android/res/* out/res -Recurse -Force
Copy-Item data/root.pem out/res/raw/
Invoke-BuildStep "$bt/aapt2.exe" @('compile','--dir','out/res','-o','out/res.zip')
Invoke-BuildStep "$bt/aapt2.exe" @('link','-I',$jar,'--manifest','android/AndroidManifest.xml','-A','dist','-o','out/app.apk','out/res.zip')
Invoke-BuildStep javac @('--release','8','-classpath',$jar,'-d','out/classes','android/Main.java')
Invoke-BuildStep jar @('cf','out/classes.jar','-C','out/classes','.')
Invoke-BuildStep "$bt/d8.bat" @('--min-api','26','--lib',$jar,'--output','out/dex','out/classes.jar')
Invoke-BuildStep jar @('uf','out/app.apk','-C','out/dex','classes.dex')
Invoke-BuildStep "$bt/zipalign.exe" @('-f','4','out/app.apk','out/aligned.apk')
if(!(Test-Path data/sign.jks)){
 $pass=[guid]::NewGuid().ToString()
 Set-Content data/pass $pass -Encoding ascii
 Invoke-BuildStep keytool @('-genkeypair','-keystore','data/sign.jks','-alias','pixel','-storepass:file','data/pass','-keypass:file','data/pass','-keyalg','RSA','-validity','10000','-dname','CN=Pixel Desk')
}
Invoke-BuildStep "$bt/apksigner.bat" @('sign','--ks','data/sign.jks','--ks-pass','file:data/pass','--out','PixelDesk.apk','out/aligned.apk')
Invoke-BuildStep "$bt/apksigner.bat" @('verify','--verbose','PixelDesk.apk')


$entries=jar tf PixelDesk.apk
foreach($asset in Get-ChildItem dist -File -Recurse){
 if($entries -cnotcontains "assets/$($asset.Name)"){throw "Invalid asset path $asset"}
}
