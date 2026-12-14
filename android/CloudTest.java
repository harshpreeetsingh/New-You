package app.newyou.journal;
import android.util.Log;
import org.json.JSONObject;
import java.util.UUID;
class CloudTest {
 static String api="https://identitytoolkit.googleapis.com/v1/accounts:";
 static JSONObject account()throws Exception{
    JSONObject user=new JSONObject().put("email","qa-"+UUID.randomUUID()+"@example.com").put("password",UUID.randomUUID().toString()).put("returnSecureToken",true);
    return Cloud.request(api+"signUp?key="+Cloud.KEY,null,user);
 }
 static void remove(JSONObject account)throws Exception{
    Cloud.request(api+"delete?key="+Cloud.KEY,null,new JSONObject().put("idToken",account.getString("idToken")));
 }
 static void denied(String url,String token,JSONObject data,int expected)throws Exception{
    try{Cloud.request(url,token,data);throw new Exception("unexpected access");}
    catch(java.io.IOException e){if(!("HTTP "+expected).equals(e.getMessage()))throw e;}
 }
 static void run(){
    String step="registration";
    try{
      JSONObject owner=account();
      try{
        String token=owner.getString("idToken");
        String url="https://firestore.googleapis.com/v1/projects/"+Cloud.PROJECT+"/databases/(default)/documents/journals/"+owner.getString("localId");
        step="create";
        String phrase=UUID.randomUUID().toString();
        JSONObject data=new JSONObject().put("fields",new JSONObject().put("sealed",new JSONObject().put("stringValue",Cloud.crypt("fixture",phrase,true))));
        JSONObject first=Cloud.request(url+"?currentDocument.exists=false",token,data);
        try{
          step="restore";
          if(!Cloud.crypt(Cloud.request(url,token,null).getJSONObject("fields").getJSONObject("sealed").getString("stringValue"),phrase,false).equals("fixture"))throw new Exception();
          step="conflict";
          String patch=url+"?currentDocument.updateTime="+java.net.URLEncoder.encode(first.getString("updateTime"),"UTF-8");
          data.getJSONObject("fields").getJSONObject("sealed").put("stringValue",Cloud.crypt("changed",phrase,true));
          Cloud.request(patch,token,data);
          denied(patch,token,data,400);
          step="malformed";
          denied(url,token,new JSONObject().put("fields",new JSONObject()),403);
          step="anonymous";denied(url,null,null,403);
          step="other account";
          JSONObject other=account();
          try{denied(url,other.getString("idToken"),null,403);denied(url,other.getString("idToken"),data,403);}finally{remove(other);}
          step="cleanup";
        }finally{Cloud.request(url,token,null,"DELETE");}
      }finally{remove(owner);}
      Log.i("NYQA","cloud tests passed and cleaned");
    }catch(Exception e){Log.e("NYQA",step+" "+e.getClass().getSimpleName()+" "+(String.valueOf(e.getMessage()).matches("HTTP [0-9]+")?e.getMessage():""));}
 }
}
