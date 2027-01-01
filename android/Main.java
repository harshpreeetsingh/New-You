package app.newyou.journal;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.webkit.*;

public class Main extends Activity {
    private WebView web;
    private static final String POST = "android.permission.POST_NOTIFICATIONS";
    private static final String REFRESH = "if(typeof window.refreshEvents==='function') window.refreshEvents()";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        Reminder.opened(this,getIntent());
        web = new WebView(this);
        android.widget.FrameLayout frame=new android.widget.FrameLayout(this);
        frame.setBackgroundColor(0xff0b0c10);
        frame.addView(web);
        frame.setOnApplyWindowInsetsListener((v,i)->{
            v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),
                i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
            return i;
        });
        setContentView(frame);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.getSettings().setSupportMultipleWindows(false);
        web.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r){return true;}
            @Override public void onPageFinished(WebView v,String url){v.evaluateJavascript(REFRESH,null);}
        });
        web.addJavascriptInterface(new Bridge(),"Device");
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        Reminder.opened(this,intent);
    }

    @Override protected void onResume(){
        super.onResume();
        web.evaluateJavascript(REFRESH,null);
    }

    public class Bridge {
        @JavascriptInterface public boolean cloudReady(){return Cloud.configured();}
        @JavascriptInterface public void sync(String snapshot,String mode){
            runOnUiThread(()->Cloud.prompt(Main.this,web,snapshot,mode));
        }
        @JavascriptInterface public void plan(String json){
            runOnUiThread(()->{
                if(Reminder.update(Main.this,json)) requestPermission();
            });
        }
        @JavascriptInterface public String events(){return Reminder.events(Main.this);}
        @JavascriptInterface public void ack(String id){Reminder.ack(Main.this,id);}
        @JavascriptInterface public boolean allowed(){
            return getSystemService(NotificationManager.class).areNotificationsEnabled();
        }
        @JavascriptInterface public void requestPermission(){
            runOnUiThread(()->{
                if(Build.VERSION.SDK_INT>=33 && checkSelfPermission(POST)!=0)
                    requestPermissions(new String[]{POST},1);
            });
        }
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] result){
        super.onRequestPermissionsResult(code,names,result);
        web.evaluateJavascript(REFRESH,null);
    }
}
