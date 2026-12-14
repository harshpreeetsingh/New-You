package app.newyou.journal;
import android.app.*;
import android.content.*;
import android.webkit.WebView;
import android.util.Log;
class QA {
 static void run(Main a, WebView w){
  if(a.getIntent().getBooleanExtra("cloud",false)){new Thread(CloudTest::run).start();return;}
  if(a.getIntent().getBooleanExtra("screens",false)){w.postDelayed(()->ScreenTest.start(a,w),700);return;}
  w.postDelayed(()->{
   w.evaluateJavascript("window.qaPos=()=>getComputedStyle(nav,'::before').transform;window.startPos=qaPos();nav.children[1].click();[startPos,page,main.getAnimations().length,getComputedStyle(nav).backdropFilter]",s->Log.i("NYQA","start "+s));
   w.postDelayed(()->w.evaluateJavascript("[qaPos(),getComputedStyle(main).transform]",s->Log.i("NYQA","mid "+s)),110);
   w.postDelayed(()->{
    w.evaluateJavascript("[qaPos(),page,main.getAnimations().length]",s->Log.i("NYQA","end "+s));
    Reminder.update(a,"{\"enabled\":true,\"active\":\"qa\",\"start\":\"00:00\",\"end\":\"00:00\"}");
    new Thread(()->{
      try{
        String data=Cloud.crypt("test","synthetic only",true);
        Log.i("NYQA","encryption "+Cloud.crypt(data,"synthetic only",false).equals("test"));
      }catch(Exception e){Log.e("NYQA","crypto failed");}
    }).start();
    PendingIntent pi=PendingIntent.getBroadcast(a,2,new Intent(a,Reminder.class).setAction("schedule.2").putExtra("kind",2),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    a.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,System.currentTimeMillis()+6000,pi);
    Log.i("NYQA","alarm armed");
    NotificationManager n=a.getSystemService(NotificationManager.class);
    w.postDelayed(new Runnable(){int tries=0;public void run(){
     if(n.getActiveNotifications().length==0 && ++tries<90){w.postDelayed(this,1000);return;}
     for(android.service.notification.StatusBarNotification b:n.getActiveNotifications()){
      Log.i("NYQA","posted "+b.getId());
      if(b.getId()==2)try{b.getNotification().actions[0].actionIntent.send();}catch(Exception e){Log.e("NYQA","failed");}
     }
     w.postDelayed(()->{Log.i("NYQA","win recorded "+Reminder.events(a).contains("win"));n.cancelAll();Reminder.update(a,"{}");},800);
    }},1200);
   },700);
  },900);
 }
}
