param([string]$Command="")
function Read-Media {
 Add-Type -AssemblyName System.Runtime.WindowsRuntime
 $manager=[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]
 $props=[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime]
 function Wait-WinRT($operation,$resultType){
 $asTask=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetGenericArguments().Length -eq 1 -and $_.GetParameters().Length -eq 1 } | Select-Object -First 1
 $task=$asTask.MakeGenericMethod($resultType).Invoke($null,@($operation))
 if($task.Wait(1500)){return $task.Result}
 }
 $service=Wait-WinRT ($manager::RequestAsync()) $manager
 $session=$service.GetCurrentSession()
 if(!$session){if($Command){return "No active media player"};return ""}
 if($Command){
 $caps=$session.GetPlaybackInfo().Controls
 switch($Command){
 'Next' {if(!$caps.IsNextEnabled){return "Next track unavailable"};$request=$session.TrySkipNextAsync()}
 'Previous' {if(!$caps.IsPreviousEnabled){return "Previous track unavailable"};$request=$session.TrySkipPreviousAsync()}
 'Play / pause' {
 if($caps.IsPlayPauseToggleEnabled){$request=$session.TryTogglePlayPauseAsync()}
 elseif($caps.IsPauseEnabled){$request=$session.TryPauseAsync()}
 elseif($caps.IsPlayEnabled){$request=$session.TryPlayAsync()}
 else{return 'Playback unavailable'}
 }
 default{throw 'Unsupported media command'}
 }
 if(Wait-WinRT $request ([bool])){return "$Command accepted by player"}
 return 'Player did not accept command'
 }
 if($session){
 $meta=Wait-WinRT ($session.TryGetMediaPropertiesAsync()) $props
 return (@($meta.Title,$meta.Artist) | Where-Object {$_}) -join ' - '
 }
}
if($Command){try{Read-Media}catch{'Media control unavailable'};return}
$media='';$volume='';$mic='Unknown'
try{$media=Read-Media}catch{}
try{$volume=[Win]::Speaker(0)}catch{}
try{$mic=[Win]::Mic($false)}catch{}
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
@{mic=$mic;volume=$volume;media=[string]$media}|ConvertTo-Json -Compress
