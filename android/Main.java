package local.pixel.desk;
import android.app.*;
import android.content.*;
import android.view.*;
import android.webkit.*;
import android.os.*;
import android.net.Uri;
import java.io.*;
import android.security.keystore.*;
import javax.crypto.*;
import javax.crypto.spec.*;
import java.security.KeyStore;
import android.util.Base64;
public class Main extends Activity{
 WebView web;
 String origin="https://desk.invalid/";
 protected void onCreate(Bundle b){
 super.onCreate(b);web=new WebView(this);setContentView(web);
 WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);
 web.setWebChromeClient(new WebChromeClient());
 web.setWebViewClient(new WebViewClient(){
 public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
 public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
 String url=r.getUrl().toString();
 if(!url.startsWith(origin))return null;
 String p=r.getUrl().getPath().substring(1);
 String mime=p.endsWith(".js")?"application/javascript":p.endsWith(".css")?"text/css":p.endsWith(".woff2")?"font/woff2":"text/html";
 try{return new WebResourceResponse(mime,"UTF-8",getAssets().open(p));}catch(Exception e){return new WebResourceResponse("text/plain","UTF-8",null);}
 }});
 web.addJavascriptInterface(new Bridge(),"Phone");
 web.loadUrl(origin+"index.html");
 }
 public void onWindowFocusChanged(boolean f){super.onWindowFocusChanged(f);if(f)getWindow().getDecorView().setSystemUiVisibility(5894);}
 protected void onPause(){web.onPause();super.onPause();}
 protected void onResume(){super.onResume();web.onResume();}
 String export;
 protected void onActivityResult(int code,int result,Intent data){
 super.onActivityResult(code,result,data);
 if(result==RESULT_OK&&data!=null&&export!=null)try(OutputStream o=getContentResolver().openOutputStream(data.getData())){o.write(export.getBytes("UTF-8"));}catch(Exception e){android.widget.Toast.makeText(this,"Export failed",1).show();}export=null;
 }
 public class Bridge{
 @JavascriptInterface public void save(String json){export=json;runOnUiThread(()->startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").putExtra(Intent.EXTRA_TITLE,"pixel-desk.json"),1));}
 @JavascriptInterface public String battery(){
 Intent i=registerReceiver(null,new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
 if(i==null)return "";
 return (i.getIntExtra("health",0)==BatteryManager.BATTERY_HEALTH_OVERHEAT?"OVERHEAT ":"")+(i.getIntExtra("plugged",0)>0?"+ ":"")+i.getIntExtra("level",0)+"%";
 }
 @JavascriptInterface public void display(int level,boolean awake,int orientation){runOnUiThread(()->{
 WindowManager.LayoutParams a=getWindow().getAttributes();a.screenBrightness=level/100f;getWindow().setAttributes(a);
 web.setKeepScreenOn(awake);if(getRequestedOrientation()!=orientation)setRequestedOrientation(orientation);
 });}
 @JavascriptInterface public String vault(String value){
 try{
 KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
 if(!store.containsAlias("desk")){
 KeyGenerator gen=KeyGenerator.getInstance("AES","AndroidKeyStore");
 gen.init(new KeyGenParameterSpec.Builder("desk",3).setBlockModes("GCM").setEncryptionPaddings("NoPadding").build());gen.generateKey();}
 java.security.Key key=store.getKey("desk",null);
 Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
 SharedPreferences prefs=getSharedPreferences("desk",0);
 if(value.equals("?")){
 String[] parts=prefs.getString("token","").split(":");if(parts.length!=2)return "";
 c.init(Cipher.DECRYPT_MODE,key,new GCMParameterSpec(128,Base64.decode(parts[0],2)));return new String(c.doFinal(Base64.decode(parts[1],2)),"UTF-8");
 }
 c.init(Cipher.ENCRYPT_MODE,key);prefs.edit().putString("token",Base64.encodeToString(c.getIV(),2)+":"+Base64.encodeToString(c.doFinal(value.getBytes("UTF-8")),2)).commit();return value;
 }catch(Exception e){return "";}
 }
 }
}
