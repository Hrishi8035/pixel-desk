param([switch]$Once,[int]$Owner=0)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$listener=[Windows.UI.Notifications.Management.UserNotificationListener, Windows.UI.Notifications, ContentType=WindowsRuntime]::Current
$kind=[Windows.UI.Notifications.NotificationKinds, Windows.UI.Notifications, ContentType=WindowsRuntime]::Toast
$type=[Windows.UI.Notifications.UserNotification, Windows.UI.Notifications, ContentType=WindowsRuntime]
$collection=[System.Collections.Generic.IReadOnlyList`1].MakeGenericType($type)
$convert=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetGenericArguments().Length -eq 1 -and $_.GetParameters().Length -eq 1 } | Select-Object -First 1
$await=$convert.MakeGenericMethod($collection)
function Read-DeskToasts {
 $task=$await.Invoke($null,@($listener.GetNotificationsAsync($kind)))
 if(!$task.Wait(6000)){throw "timeout"}
 foreach($item in $task.Result){
  $id=$item.AppInfo.AppUserModelId
  $agent=switch -Regex ($id) {
   '^OpenAI\.Codex_[\w]+!App$' {'Codex';break}
   '^Google\.Antigravity(IDE)?$' {'Antigravity';break}
   '^(Brave\._crx_fmpnliohjhlpbfagaolkdacoja|com\.squirrel\.Claude\.Claude|Claude|Claude_[\w]+!App|com\.anthropic\.claude)$' {'Claude';break}
   '^(ai\.opencode\.desktop|opencode)$' {'OpenCode';break}
  }
  if(!$agent){continue}
  $at=$item.CreationTime.ToUnixTimeMilliseconds()
  $key="$agent-$($item.Id)-$at"
  if($seen.ContainsKey($key)){continue}
  $event='Notification'
  try{
   $binding=$item.Notification.Visual.GetBinding('ToastGeneric')
   $message=($binding.GetTextElements() | ForEach-Object {$_.Text}) -join ' '
   if($message -match '\b(?:task|turn|response|agent|work|request|run|conversation)\s+(?:is |has )?(?:completed|complete|finished|done|ready)\b|\b(?:finished|completed) (?:working|the task|your task)\b|^\s*(?:done|completed|finished)[.!\s]*$'){$event='Completed'}
   if($message -match '\b(?:permission required|approval (?:required|needed)|needs (?:your )?(?:input|approval|attention)|waiting for (?:your )?(?:input|approval))\b'){$event='Attention'}
   if($message -match '\b(?:failed|error|not completed|incomplete|cancelled|canceled)\b'){$event='Notification'}
  }catch{}
  $seen[$key]=$at
  if($at -ge $start){[Console]::WriteLine((@{agent=$agent;at=$at;key=$key;event=$event}|ConvertTo-Json -Compress))}
 }
}
$seen=@{}
$start=[DateTimeOffset]::Now.AddMinutes(-5).ToUnixTimeMilliseconds()
$state=''
do {
 try{
 if($listener.GetAccessStatus().ToString() -ne 'Allowed'){$next='Permission needed'}
 else{Read-DeskToasts;$next='Listening'}
 }catch{if($Once){throw};$next='Unavailable'}
 if($next -ne $state){$state=$next;[Console]::WriteLine((@{state=$state}|ConvertTo-Json -Compress))}
 if($Once){break}
 if($seen.Count -gt 2048){$seen.Clear();$start=[DateTimeOffset]::Now.ToUnixTimeMilliseconds()}
 Start-Sleep -Milliseconds 2000
}while(!$Owner -or (Get-Process -Id $Owner -ErrorAction SilentlyContinue))
