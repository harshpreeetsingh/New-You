package app.newyou.journal;
import android.graphics.*;
import android.view.PixelCopy;
import android.webkit.WebView;
import android.util.Log;
import java.io.FileOutputStream;
class ScreenTest {
 static final String[] pages={"Today","Progress","Habits","Analytics","Nightly report","Weekly review","Replacement","Settings"};
 static Bitmap sheet;
 static void start(Main a, WebView w){
   sheet=Bitmap.createBitmap(840,3*280*w.getHeight()/w.getWidth(),Bitmap.Config.ARGB_8888);
   w.evaluateJavascript("state.habits=['Doomscrolling in bed','Vaping nicotine','Late-night sugar snacking','Kindle reading (20m)','Gym training','Study','Walking'].map((name,i)=>({id:'h'+i,name,action:'Read one page',trigger:'Late evening boredom',schedule:'10:30 PM in bedroom',notes:{},kind:i<3?'break':'build',logs:Object.fromEntries(pastDays(day).map((date,j)=>[date,(j+i)%5?'win':'setback']))}));state.active='h0';",s->shot(a,w,0));
 }
 static void shot(Main a,WebView w,int i){
   w.evaluateJavascript("openPage('"+pages[i]+"');[document.body.dataset.screen,document.documentElement.scrollWidth<=innerWidth,main.innerText.length]",s->Log.i("NYQA","screen "+s));
   w.postDelayed(()->{
    int[] p=new int[2];w.getLocationInWindow(p);
    Bitmap b=Bitmap.createBitmap(280,sheet.getHeight()/3,Bitmap.Config.ARGB_8888);
    PixelCopy.request(a.getWindow(),new Rect(p[0],p[1],p[0]+w.getWidth(),p[1]+w.getHeight()),b,result->{
      if(result!=0)Log.e("NYQA","pixel error "+result);
      new Canvas(sheet).drawBitmap(b,(i%3)*280,i/3*b.getHeight(),null);
      if(i<7)shot(a,w,i+1);
      else try(FileOutputStream f=a.openFileOutput("screens.png",0)){sheet.compress(Bitmap.CompressFormat.PNG,100,f);Log.i("NYQA","screens ready");}catch(Exception e){Log.e("NYQA","save failed");}
    },w.getHandler());
   },650);
 }
}
