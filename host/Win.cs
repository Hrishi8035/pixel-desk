using System;
using System.Runtime.InteropServices;
[ComImport,Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]class Enumerator{}
[ComImport,Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]interface Devices{
void Skip();void GetDefaultAudioEndpoint(int flow,int role,out Device d);}
[ComImport,Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]interface Device{
void Activate(ref Guid id,int ctx,IntPtr p,[MarshalAs(UnmanagedType.IUnknown)]out object o);}
[ComImport,Guid("5CDF2C82-841E-4546-9722-0CF74078229A"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]interface Volume{
void A();void B();void C();void D();void SetMasterVolumeLevelScalar(float value,ref Guid id);void F();void GetMasterVolumeLevelScalar(out float value);void H();void I();void J();void K();
void SetMute(bool mute,ref Guid id);void GetMute(out bool mute);}
public class Win{
[DllImport("user32.dll")]public static extern bool LockWorkStation();
[DllImport("user32.dll")]static extern void keybd_event(byte k,byte scan,uint flags,UIntPtr extra);
static void Key(byte k,bool up){keybd_event(k,0,(uint)((up?2:0)|(k==17?0:1)),UIntPtr.Zero);}
public static void Send(byte k){bool desktop=k==37||k==39;
if(desktop){Key(91,false);Key(17,false);}Key(k,false);Key(k,true);if(desktop){Key(17,true);Key(91,true);}}
public static string Speaker(int delta=0){
Device d;((Devices)new Enumerator()).GetDefaultAudioEndpoint(0,1,out d);
Guid id=typeof(Volume).GUID;object o;d.Activate(ref id,23,IntPtr.Zero,out o);
Volume v=(Volume)o;bool muted;float value;v.GetMute(out muted);v.GetMasterVolumeLevelScalar(out value);
if(delta!=0){Guid zero=Guid.Empty;v.SetMasterVolumeLevelScalar((float)Math.Max(0,Math.Min(1,(Math.Round(value*100)+delta)/100.0)),ref zero);v.GetMasterVolumeLevelScalar(out value);v.GetMute(out muted);}return Math.Round(value*100)+"%"+(muted?" muted":"");}
public static string Mic(bool toggle){
Device d;((Devices)new Enumerator()).GetDefaultAudioEndpoint(1,1,out d);
Guid id=typeof(Volume).GUID;object o;d.Activate(ref id,23,IntPtr.Zero,out o);
Volume v=(Volume)o;bool muted;v.GetMute(out muted);
if(toggle){Guid zero=Guid.Empty;v.SetMute(!muted,ref zero);v.GetMute(out muted);}
return muted?"Mic muted":"Mic on";}
}
