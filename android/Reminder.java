package app.newyou.journal;

import android.app.*;
import android.content.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.UUID;
import org.json.*;

public class Reminder extends BroadcastReceiver {
    private static final int PRACTICE=1, POLL=2, REPORT=3;
    private static final int FLAGS=PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT;
    private static final String CHANNEL="practice";
    private static final DateTimeFormatter CLOCK=DateTimeFormatter.ofPattern("HH:mm",Locale.US);

    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("clock",0);}
    private static JSONObject plan(Context c){
        try {return new JSONObject(prefs(c).getString("plan","{}"));}
        catch(JSONException e){return new JSONObject();}
    }
    static synchronized String events(Context c){return prefs(c).getString("events","[]");}

    static synchronized void ack(Context c,String id){
        try {
            JSONArray items=new JSONArray(events(c));
            for(int i=0;i<items.length();i++){
                if(id.equals(items.getJSONObject(i).getString("id"))){
                    items.remove(i);
                    prefs(c).edit().putString("events",items.toString()).apply();
                    return;
                }
            }
        }catch(JSONException ignored){}
    }

    private static synchronized void record(Context c, String type, String habit, String date){
        try {
            JSONArray items=new JSONArray(events(c));
            JSONObject event=new JSONObject().put("id",UUID.randomUUID().toString())
                .put("type",type).put("habit",habit).put("day",date)
                .put("time",LocalTime.now().format(CLOCK));
            items.put(event);
            // Keep unprocessed poll answers even if the journal stays closed for months.
            for(int i=0;items.length()>512 && i<items.length();i++){
                String kind=items.getJSONObject(i).getString("type");
                if(kind.equals("sent") || kind.equals("opened")) items.remove(i--);
            }
            prefs(c).edit().putString("events",items.toString()).commit();
        }catch(JSONException ignored){}
    }

    static void opened(Context c,Intent intent){
        String token=intent.getStringExtra("receipt");
        int kind=intent.getIntExtra("kind",0);
        if(token==null || !token.equals(prefs(c).getString("receipt"+kind,null))) return;
        prefs(c).edit().remove("receipt"+kind).apply();
        record(c,"opened",plan(c).optString("active"),LocalDate.now().toString());
    }

    private static LocalTime time(JSONObject p,String key,String fallback){
        try {return LocalTime.parse(p.optString(key,fallback));}
        catch(DateTimeException ex){return LocalTime.parse(fallback);}
    }
    private static boolean quiet(JSONObject p,LocalTime now){
        LocalTime a=time(p,"start","22:00"), b=time(p,"end","08:00");
        if(a.equals(b)) return false;
        return a.isBefore(b) ? !now.isBefore(a)&&now.isBefore(b) : !now.isBefore(a)||now.isBefore(b);
    }
    private static int minutes(JSONObject p){
        return Math.max(15,Math.min(1440,p.optInt("interval",60)));
    }
    private static boolean active(JSONObject p){
        return p.optBoolean("enabled") && !p.optString("active","").isEmpty() && !p.isNull("active");
    }

    static boolean update(Context c,String json){
        JSONObject old=plan(c), next;
        try {next=new JSONObject(json);}catch(JSONException invalid){return false;}
        prefs(c).edit().putString("plan",next.toString()).apply();
        boolean changed=active(old)!=active(next) || !old.optString("active").equals(next.optString("active"));
        if(changed || !active(next)){
            NotificationManager nm=c.getSystemService(NotificationManager.class);
            nm.cancelAll();
            prefs(c).edit().remove("answer").remove("answeredDay").remove("receipt1").remove("receipt2").remove("receipt3").apply();
        }
        if(changed || !prefs(c).getBoolean("scheduled",false) || minutes(old)!=minutes(next)
            || !old.optString("poll").equals(next.optString("poll"))) schedule(c,next);
        return active(next)&&!active(old);
    }

    private static void schedule(Context c,JSONObject p){
        AlarmManager am=c.getSystemService(AlarmManager.class);
        // Retire the hourly alarm installed by v0.2.
        am.cancel(PendingIntent.getBroadcast(c,0,new Intent(c,Reminder.class),FLAGS));
        for(int kind=PRACTICE;kind<=REPORT;kind++){
            Intent i=new Intent(c,Reminder.class).setAction("schedule."+kind).putExtra("kind",kind);
            PendingIntent pi=PendingIntent.getBroadcast(c,kind,i,FLAGS);
            am.cancel(pi);
            if(active(p)) arm(c,p,kind,pi);
        }
        prefs(c).edit().putBoolean("scheduled",true).apply();
    }

    private static void arm(Context c,JSONObject p,int kind,PendingIntent pi){
        ZonedDateTime now=ZonedDateTime.now(), when=now.plusMinutes(minutes(p));
        if(kind==PRACTICE && !p.isNull("riskWindow")){
            ZonedDateTime lead=now.with(time(p,"riskWindow","12:00")).minusMinutes(15);
            if(lead.isAfter(now.plusMinutes(10)) && lead.isBefore(when) && !quiet(p,lead.toLocalTime())) when=lead;
        }
        if(kind!=PRACTICE){
            LocalTime poll=time(p,"poll","21:00");
            LocalTime slot=kind==POLL?poll:poll.plusMinutes(30);
            when=now.with(slot);
            if(!when.isAfter(now)) when=when.plusDays(1);
        }
        c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(
            AlarmManager.RTC_WAKEUP,when.toInstant().toEpochMilli(),pi);
    }

    private static PendingIntent answer(Context c,String value,String day,String habit){
        Intent i=new Intent(c,Reminder.class).setAction(value).putExtra("day",day).putExtra("habit",habit);
        return PendingIntent.getBroadcast(c,value.equals("win")?10:11,i,FLAGS);
    }

    @Override public void onReceive(Context c,Intent intent){
        JSONObject p=plan(c);
        String action=intent.getAction();
        if(action==null) return;
        if(!active(p)) return;
        String habit=p.optString("active");
        String day=LocalDate.now().toString();
        SharedPreferences data=prefs(c);
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        if("win".equals(action)||"setback".equals(action)){
            if(!habit.equals(intent.getStringExtra("habit")) || !day.equals(intent.getStringExtra("day"))) return;
            if(!day.equals(data.getString("answeredDay",""))){
                record(c,action,habit,day);
                data.edit().putString("answeredDay",day).putString("answer",action).apply();
            }
            nm.cancel(POLL);
            return;
        }
        if(!action.startsWith("schedule.")){
            schedule(c,p);
            return;
        }
        int kind=intent.getIntExtra("kind",0);
        arm(c,p,kind,PendingIntent.getBroadcast(c,kind,intent,FLAGS));
        if(quiet(p,LocalTime.now()) || !nm.areNotificationsEnabled()) return;
        if(kind==POLL && day.equals(data.getString("answeredDay",""))) return;
        nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Practice and daily review",NotificationManager.IMPORTANCE_DEFAULT));
        if(nm.getNotificationChannel(CHANNEL).getImportance()==NotificationManager.IMPORTANCE_NONE) return;
        String title="NEW YOU", body=p.optString("action","Take a minute for your habit.");
        String token=UUID.randomUUID().toString();
        Intent launch=new Intent(c,Main.class).putExtra("receipt",token).putExtra("kind",kind);
        Notification.Builder b=new Notification.Builder(c,CHANNEL)
            .setSmallIcon(android.R.drawable.ic_popup_reminder).setVisibility(Notification.VISIBILITY_PRIVATE)
            .setColor(0xff738c84).setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(c,kind,launch,FLAGS));
        if(kind==POLL){
            title="Did you win today?";
            body=p.optString("name","Daily check-in");
            b.addAction(0,"I won today",answer(c,"win",day,habit))
                .addAction(0,"I lost today",answer(c,"setback",day,habit))
                .setTimeoutAfter(Math.max(1,LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()-System.currentTimeMillis()));
        }else if(kind==REPORT){
            boolean weekly=LocalDate.now().getDayOfWeek()==DayOfWeek.SUNDAY;
            title=weekly?"Weekly review":"Nightly report";
            body="Open NEW YOU to review your progress.";
            if(day.equals(p.optString("day")) && !p.optString("summary").isEmpty())
                body=p.optString("summary");
            if(day.equals(data.getString("answeredDay","")))
                body="win".equals(data.getString("answer",""))?"Win recorded. Open your progress.":"Setback recorded. Review your next step.";
            if(weekly && day.equals(p.optString("day")) && !p.optString("weekly").isEmpty()) body+=" "+p.optString("weekly");
        }else{
            JSONArray messages=p.optJSONArray("messages");
            if(messages!=null && messages.length()>0){
                int index=data.getInt("cursor",0)%messages.length();
                body=messages.optString(index,body);
                data.edit().putInt("cursor",index+1).apply();
            }
        }
        data.edit().putString("receipt"+kind,token).apply();
        nm.notify(kind,b.setContentTitle(title).setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body)).build());
        record(c,"sent",habit,day);
    }
}
