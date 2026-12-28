package city.switchyard;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.*;
import android.hardware.*;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.view.*;

public class Main extends Activity implements LocationListener, SensorEventListener {
    boolean counting;
    @JavascriptInterface public void watchSteps(boolean on) {
        runOnUiThread(() -> {
            counting=on;
            if(on && android.os.Build.VERSION.SDK_INT>=29 &&
               checkSelfPermission("android.permission.ACTIVITY_RECOGNITION")!=PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{"android.permission.ACTIVITY_RECOGNITION"},3);
            } else updateSteps();
        });
    }
    void updateSteps() {
        SensorManager sm=getSystemService(SensorManager.class);
        sm.unregisterListener(this);
        if(!counting)return;
        Sensor detector=sm.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR);
        if(detector==null || (android.os.Build.VERSION.SDK_INT>=29 &&
          checkSelfPermission("android.permission.ACTIVITY_RECOGNITION")!=PackageManager.PERMISSION_GRANTED)
          || !sm.registerListener(this,detector,SensorManager.SENSOR_DELAY_NORMAL)) {
            counting=false;
            web.evaluateJavascript("window.stepStatus?.(false)",null);
        } else web.evaluateJavascript("window.stepStatus?.(true)",null);
    }
    public void onSensorChanged(SensorEvent event) {
        if(counting)web.evaluateJavascript("window.stepTaken?.()",null);
    }
    public void onAccuracyChanged(Sensor sensor,int accuracy){}
    WebView web;
    LocationManager gps;
    ValueCallback<Uri[]> picker;
    boolean tracking;
    static final String FINE="android.permission.ACCESS_FINE_LOCATION";
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        gps=getSystemService(LocationManager.class);
        web=new WebView(this);
        android.widget.FrameLayout frame=new android.widget.FrameLayout(this);
        // Let the launch artwork show until the local page paints its opaque background.
        web.setBackgroundColor(android.graphics.Color.TRANSPARENT);
        frame.addView(web);
        setContentView(frame);
        frame.setOnApplyWindowInsetsListener((v,i)->{
            v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
            return i;
        });
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setUserAgentString(web.getSettings().getUserAgentString()+" Desynchronosis/0.1");
        web.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
                if(r.isForMainFrame() && r.hasGesture() && "https://www.openstreetmap.org/copyright".equals(r.getUrl().toString())){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,r.getUrl()));}catch(android.content.ActivityNotFoundException ignored){}
                    return true;
                }
                return !"https://appassets.androidplatform.net/index.html".equals(r.getUrl().toString());
            }
            public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
                Uri u=r.getUrl();
                if(!"appassets.androidplatform.net".equals(u.getHost()))return null;
                String path=u.getPath().substring(1);
                String mime = path.endsWith(".json") ? "application/json"
                    : path.endsWith(".woff2") ? "font/woff2"
                    : path.endsWith(".png") ? "image/png"
                    : path.endsWith(".svg") ? "image/svg+xml"
                    : path.endsWith(".html") ? "text/html"
                    : path.endsWith(".css") ? "text/css"
                    : "application/javascript";
                try{return new WebResourceResponse(mime,"UTF-8",getAssets().open(path));}
                catch(Exception e){return new WebResourceResponse("text/plain","UTF-8",404,"Missing",java.util.Collections.emptyMap(),null);}
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams p){
                if(picker!=null)picker.onReceiveValue(null);
                picker=cb;
                boolean photo=java.util.Arrays.asList(p.getAcceptTypes()).contains("image/*");
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(photo?"image/*":"*/*");
                if(photo && android.os.Build.VERSION.SDK_INT>=33)
                    intent=new Intent(android.provider.MediaStore.ACTION_PICK_IMAGES).setType("image/*");
                try{startActivityForResult(intent,1);}
                catch(android.content.ActivityNotFoundException ex){
                    picker=null;
                    cb.onReceiveValue(null);
                    web.evaluateJavascript("notice('No file provider available')",null);
                }
                return true;
            }
        });
        web.addJavascriptInterface(this,"Phone");
        web.loadUrl("https://appassets.androidplatform.net/index.html");
        if(android.os.Build.VERSION.SDK_INT>=33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,this::back);
    }
    void back(){
        web.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(d){d.close();return true}const big=document.querySelector('#map.expanded .mapTools button');if(big){big.click();return true}const g=document.getElementById('game');if(g&&!g.hidden&&g.dataset.page!=='Map'){document.querySelector('#tabs button').click();return true}return false})()",
            handled->{if(!"true".equals(handled))moveTaskToBack(true);});
    }
    // Android 13+ calls the OnBackInvokedDispatcher registered in onCreate.
    // Android 8–12 still need this fallback to close the same map and sheets.
    @android.annotation.SuppressLint("GestureBackNavigation")
    @Override public void onBackPressed(){
        back();
    }
    protected void onActivityResult(int request,int result,Intent data){
        if(picker!=null)picker.onReceiveValue(result==RESULT_OK&&data!=null&&data.getData()!=null?new Uri[]{data.getData()}:null);
        picker=null;
    }
    boolean visible,asked;
    String lastWatch="";
    @JavascriptInterface public void hider(String code,String key,int turn){
        runOnUiThread(()->{
            Intent i=new Intent(this,HiderService.class);
            if(code.isEmpty()){
                lastWatch="";
                stopService(i);
                return;
            }
            if(!visible || checkSelfPermission(FINE)!=PackageManager.PERMISSION_GRANTED)return;
            String id=code+key+turn;
            if(id.equals(lastWatch) && HiderService.running)return;
            try {
                startForegroundService(i.putExtra("code",code).putExtra("key",key).putExtra("turn",turn));
                lastWatch=id;
                String permission="android.permission.POST_NOTIFICATIONS";
                if(!asked && android.os.Build.VERSION.SDK_INT>=33 &&
                   checkSelfPermission(permission)!=PackageManager.PERMISSION_GRANTED){
                    asked=true;
                    requestPermissions(new String[]{permission},4);
                }
            }catch(RuntimeException e){web.evaluateJavascript("notice('Open the app to restart background GPS')",null);}
        });
    }
    @JavascriptInterface public void monitor(boolean enabled){
        runOnUiThread(()->{
            tracking=enabled;
            if(!enabled)gps.removeUpdates(this);
            else if(checkSelfPermission(FINE)!=PackageManager.PERMISSION_GRANTED)
                requestPermissions(new String[]{FINE,"android.permission.ACCESS_COARSE_LOCATION"},2);
            else listen();
        });
    }
    public void onRequestPermissionsResult(int code,String[] p,int[] results){if(code==3)updateSteps();else listen();}
    void listen(){
        if(!tracking || !visible)return;
        if(checkSelfPermission(FINE)!=PackageManager.PERMISSION_GRANTED){
            web.evaluateJavascript("notice('Precise location needed for check-in')",null);return;
        }
        for(String provider:gps.getProviders(true))
            if(provider.equals("gps")||provider.equals("network"))
                gps.requestLocationUpdates(provider,3000,0,this);
    }
    public void onLocationChanged(Location l){
        if(android.os.SystemClock.elapsedRealtimeNanos()-l.getElapsedRealtimeNanos()<15000000000L)
            web.evaluateJavascript("fix("+l.getLatitude()+","+l.getLongitude()+","+l.getAccuracy()+")",null);
    }
    public void onProviderDisabled(String p){}
    public void onProviderEnabled(String p){}
    public void onStatusChanged(String p,int s,Bundle b){}
    protected void onPause(){visible=false;getSystemService(SensorManager.class).unregisterListener(this);gps.removeUpdates(this);super.onPause();}
    protected void onResume(){super.onResume();visible=true;listen();updateSteps();}
}
