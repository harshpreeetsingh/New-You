package app.newyou.journal;
import android.app.*;
import android.widget.*;
import android.text.InputType;
import android.util.Base64;
import java.io.*;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.security.SecureRandom;
import javax.crypto.*;
import javax.crypto.spec.*;
import org.json.JSONObject;
import static java.nio.charset.StandardCharsets.UTF_8;

final class Cloud {
    static final String PROJECT="__PROJECT__", KEY="__PUBLIC_KEY__";
    static boolean configured(){return !PROJECT.startsWith("_")&&!KEY.startsWith("_");}
    private static String encode(byte[] b){return Base64.encodeToString(b,Base64.NO_WRAP);}
    private static byte[] decode(String s){return Base64.decode(s,Base64.NO_WRAP);}
    private static byte[] random(int n){byte[] b=new byte[n];new SecureRandom().nextBytes(b);return b;}
    static String crypt(String value,String password,boolean encrypt)throws Exception{
        String[] parts=encrypt?null:value.split(":");
        if(!encrypt && (parts==null || parts.length!=3)) throw new IOException("Invalid backup");
        byte[] salt=encrypt?random(16):decode(parts[0]),iv=encrypt?random(12):decode(parts[1]);
        byte[] key=SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
            .generateSecret(new PBEKeySpec(password.toCharArray(),salt,210000,256)).getEncoded();
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(encrypt?Cipher.ENCRYPT_MODE:Cipher.DECRYPT_MODE,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,iv));
        return encrypt?encode(salt)+":"+encode(iv)+":"+encode(c.doFinal(value.getBytes(UTF_8))):
            new String(c.doFinal(decode(parts[2])),UTF_8);
    }
    static JSONObject request(String url,String token,JSONObject data)throws Exception{
        return request(url,token,data,data==null?"GET":token==null?"POST":"PATCH");
    }
    static JSONObject request(String url,String token,JSONObject data,String method)throws Exception{
        HttpsURLConnection conn=(HttpsURLConnection)new URL(url).openConnection();
        try{
            conn.setConnectTimeout(12000);conn.setReadTimeout(20000);conn.setInstanceFollowRedirects(false);
            conn.setUseCaches(false);
            if(token!=null)conn.setRequestProperty("Authorization","Bearer "+token);
            conn.setRequestMethod(method);
            if(data!=null){
                conn.setRequestProperty("Content-Type","application/json");
                conn.setDoOutput(true);
                try(OutputStream out=conn.getOutputStream()){out.write(data.toString().getBytes(UTF_8));}
            }
            int status=conn.getResponseCode();
            if(status!=200)throw new IOException("HTTP "+status);
            if(method.equals("DELETE"))return new JSONObject();
            try(InputStream in=conn.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] buf=new byte[8192];int n;
                while((n=in.read(buf))!=-1){out.write(buf,0,n);if(out.size()>1100000)throw new IOException();}
                return new JSONObject(out.toString("UTF-8"));
            }
        }finally{conn.disconnect();}
    }
    static void prompt(Main a,android.webkit.WebView web,String snapshot,String mode){
        boolean pull=mode.equals("restore"),create=mode.equals("register"),remove=mode.equals("removeCloud"),reset=mode.equals("resetPassword");
        if(!(pull||create||remove||reset||mode.equals("upload")))return;
        if(!configured()||a.isFinishing())return;
        LinearLayout box=new LinearLayout(a);box.setOrientation(LinearLayout.VERTICAL);
        EditText email=new EditText(a),pass=new EditText(a),secret=new EditText(a);
        email.setHint("Firebase email");pass.setHint("Account password");secret.setHint("Journal passphrase (12+ characters)");
        for(EditText field:new EditText[]{email,pass,secret}){
            if(reset&&field!=email||remove&&field==secret)continue;
            box.addView(field);
            field.setInputType(InputType.TYPE_CLASS_TEXT|(field==email?InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS:InputType.TYPE_TEXT_VARIATION_PASSWORD));
        }
        new AlertDialog.Builder(a).setTitle(reset?"Reset account password":remove?"Delete cloud account and backup?":create?"Create account and upload":pull?"Replace local journal?":"Sync encrypted journal")
          .setMessage(reset?"Send a reset link to your email. This cannot recover a journal passphrase.":remove?"Permanently erase this account and its encrypted backup. Local entries stay on this device.":create?"Firebase stores your email and encrypted journal in the cloud. Save your separate passphrase. It cannot be recovered.":pull?"This replaces all local entries. Reminders will be off.":"Use an existing account. Keep your separate journal passphrase safe. Losing it prevents recovery.")
          .setView(box).setNegativeButton("Cancel",null).setPositiveButton(reset?"Send":remove?"Delete permanently":create?"Create":pull?"Restore":"Upload",(dialog,which)->{
            String user=email.getText().toString().trim(),pw=pass.getText().toString(),phrase=secret.getText().toString();
            if(!reset&&!remove&&(phrase.length()<12||phrase.equals(pw)||pw.length()<6)){toast(a,"Use a separate passphrase of at least 12 characters.");return;}
            new Thread(()->{
              try{
                String api="https://identitytoolkit.googleapis.com/v1/accounts:";
                if(reset){
                    request(api+"sendOobCode?key="+KEY,null,new JSONObject().put("requestType","PASSWORD_RESET").put("email",user));
                    toast(a,"Check your inbox for a reset link.");return;
                }
                JSONObject auth=request(api+(create?"signUp":"signInWithPassword")+"?key="+KEY,null,
                  new JSONObject().put("email",user).put("password",pw).put("returnSecureToken",true));
                String uid=auth.getString("localId"),token=auth.getString("idToken");
                if(!uid.matches("[a-zA-Z0-9_-]+"))throw new IOException();
                String url="https://firestore.googleapis.com/v1/projects/"+PROJECT+"/databases/(default)/documents/journals/"+uid;
                android.content.SharedPreferences versions=a.getSharedPreferences("sync",0);
                if(remove){
                    try{request(url,token,null,"DELETE");}
                    catch(IOException missing){if(!"HTTP 404".equals(missing.getMessage()))throw missing;}
                    versions.edit().remove(uid).apply();
                    request(api+"delete?key="+KEY,null,new JSONObject().put("idToken",token));
                    toast(a,"Cloud backup and account deleted.");return;
                }
                String version=versions.getString(uid,"");
                JSONObject result;
                String restored="";
                if(pull){
                    result=request(url,token,null);
                    restored=crypt(result.getJSONObject("fields").getJSONObject("sealed").getString("stringValue"),phrase,false);
                }else{
                    if(!version.isEmpty()){
                        JSONObject old=request(url,token,null);
                        if(!version.equals(old.getString("updateTime"))){toast(a,"Newer backup available. Restore before uploading.");return;}
                        crypt(old.getJSONObject("fields").getJSONObject("sealed").getString("stringValue"),phrase,false);
                    }
                    String sealed=crypt(snapshot,phrase,true);
                    if(sealed.length()>950000)throw new IOException();
                    String condition=version.isEmpty()?"exists=false":"updateTime="+java.net.URLEncoder.encode(version,"UTF-8");
                    result=request(url+"?currentDocument."+condition,token,new JSONObject().put("fields",
                      new JSONObject().put("sealed",new JSONObject().put("stringValue",sealed))));
                }
                String stamp=result.getString("updateTime"),payload=restored;
                a.runOnUiThread(()->{
                    if(a.isDestroyed())return;
                    if(!pull){versions.edit().putString(uid,stamp).apply();toast(a,"Encrypted snapshot saved.");return;}
                    web.evaluateJavascript("restoreJournal("+JSONObject.quote(snapshot)+","+JSONObject.quote(payload)+")",ok->{
                        if("true".equals(ok)){versions.edit().putString(uid,stamp).apply();web.reload();}
                        else toast(a,"Restore stopped. Check for local changes.");
                    });
                });
              }catch(Exception failure){toast(a,remove?"Deletion incomplete. Retry with your account password.":create?"Setup incomplete. If already registered, try Upload.":"Sync stopped. Check credentials, connection and cloud version.");}
            }).start();
          }).show();
    }
    static void toast(Main a,String text){a.runOnUiThread(()->Toast.makeText(a,text,Toast.LENGTH_LONG).show());}
}
