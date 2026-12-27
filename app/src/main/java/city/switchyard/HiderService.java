package city.switchyard;

import android.app.*;
import android.content.Intent;
import android.location.*;
import android.os.*;
import java.util.concurrent.*;
import java.net.*;
import java.io.*;
import org.json.JSONObject;

public class HiderService extends Service implements LocationListener {
    static volatile boolean running;
    final ScheduledExecutorService io=Executors.newSingleThreadScheduledExecutor();
    final Handler main=new Handler(Looper.getMainLooper());
    LocationManager gps;
    volatile Location latest;
    volatile boolean stopped;
    volatile long checked;
    String code,key;
    int turn;
    ScheduledFuture<?> loop;
    public IBinder onBind(Intent intent){return null;}
    public int onStartCommand(Intent intent,int flags,int startId){
        if(running)return START_NOT_STICKY;
        code=intent.getStringExtra("code");
        key=intent.getStringExtra("key");
        turn=intent.getIntExtra("turn",-1);
        gps=getSystemService(LocationManager.class);
        NotificationManager nm=getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel("round","Hider GPS",NotificationManager.IMPORTANCE_LOW));
        Notification n=new Notification.Builder(this,"round")
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setContentTitle("Desynchronosis · Hider GPS")
            .setContentText("Active this round. Tap to return to the game.")
            .setOngoing(true).setOnlyAlertOnce(true)
            .setContentIntent(PendingIntent.getActivity(this,0,new Intent(this,Main.class)
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_IMMUTABLE)).build();
        try {startForeground(11,n);}catch(RuntimeException e){stopSelf();return START_NOT_STICKY;}
        running=true;
        checked=SystemClock.elapsedRealtime();
        loop=io.scheduleWithFixedDelay(this::poll,0,10,TimeUnit.SECONDS);
        return START_NOT_STICKY;
    }
    void poll(){
        if(stopped)return;
        long now=SystemClock.elapsedRealtime();
        if(now-checked>=45000){stopSelf();return;}
        HttpURLConnection conn=null;
        try{
            JSONObject data=new JSONObject().put("op","sync").put("watch",true)
                .put("code",code).put("key",key).put("turn",turn);
            Location l=latest;
            if(l!=null && now-l.getElapsedRealtimeNanos()/1000000<15000)
                data.put("fix",new JSONObject().put("turn",turn).put("lat",l.getLatitude())
                    .put("lng",l.getLongitude()).put("accuracy",l.getAccuracy()));
            conn=(HttpURLConnection)new URL("https://switchyard-transit-7df2.bosejyolak.workers.dev/").openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(5000);
            conn.setReadTimeout(5000);
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type","application/json");
            byte[] body=data.toString().getBytes("UTF-8");
            conn.setFixedLengthStreamingMode(body.length);
            if(stopped)return;
            try(OutputStream out=conn.getOutputStream()){out.write(body);}
            JSONObject state;
            try(BufferedReader in=new BufferedReader(new InputStreamReader(conn.getInputStream()))){
                state=new JSONObject(in.readLine());
            }
            if(!state.optBoolean("active")){stopSelf();return;}
            checked=now;
            if(state.optBoolean("search"))main.post(this::listen);
        }catch(Exception ignored){
            if(SystemClock.elapsedRealtime()-checked>=45000)stopSelf();
        }finally{if(conn!=null)conn.disconnect();}
    }
    boolean listening;
    void listen(){
        if(stopped||listening)return;
        try{
            for(String p:gps.getAllProviders())if(p.equals("gps")||p.equals("network"))
                gps.requestLocationUpdates(p,5000,0,this);
            listening=true;
        }catch(SecurityException e){stopSelf();}
    }
    public void onLocationChanged(Location l){
        if(SystemClock.elapsedRealtime()-checked>=45000){stopSelf();return;}
        if(!stopped && l.hasAccuracy() && l.getAccuracy()<=60)latest=l;
    }
    public void onProviderDisabled(String p){}
    public void onProviderEnabled(String p){}
    public void onStatusChanged(String p,int s,Bundle b){}
    public void onDestroy(){
        stopped=true;
        running=false;
        io.shutdownNow();
        main.removeCallbacksAndMessages(null);
        gps.removeUpdates(this);
        latest=null;
        stopForeground(STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }
}
