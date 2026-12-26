package com.pabloerlis.ragnarokeden;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

public class MainActivity extends Activity {
    private static final String ORIGIN="https://eden.local/";
    private static final String REMOTE="https://raw.githubusercontent.com/pabloerlis/Ragnarok-Eden/main/web/";
    private static final int FILE_LIMIT=8*1024*1024, TOTAL_LIMIT=32*1024*1024;
    private static final Set<String> REQUIRED=new HashSet<>(Arrays.asList("index.html","app.js","styles.css","quests.json"));
    private final ExecutorService executor=Executors.newSingleThreadExecutor();
    private final AtomicBoolean syncing=new AtomicBoolean(false);
    private WebView web;
    private SharedPreferences prefs;
    private volatile File activeDir;
    private volatile String installedHash="";
    private volatile String latestProgress="null";
    private File store;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        prefs=getSharedPreferences("eden_lab", MODE_PRIVATE);
        store=new File(getFilesDir(),"web_versions"); store.mkdirs();
        String dir=prefs.getString("active","");
        if (dir.matches("[a-f0-9]{64}")) {
            File f=new File(store,dir);
            if (f.isDirectory() && new File(f,"index.html").isFile() && new File(f,"quests.json").isFile()) {
                activeDir=f; installedHash=dir;
            }
        }
        if (activeDir==null) try (InputStream in=getAssets().open("manifest.json")) { installedHash=sha(readLimited(in,FILE_LIMIT)); } catch(Exception ignored){}
        web=new WebView(this);
        web.setBackgroundColor(Color.rgb(16,22,20));
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setJavaScriptCanOpenWindowsAutomatically(false); s.setSupportMultipleWindows(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "EdenHost");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                Uri u=request.getUrl();
                if (!local(u)) return denied();
                String p=u.getPath();
                if(p==null||p.equals("/")) p="/index.html";
                p=p.substring(1);
                if(!validPath(p))return denied();
                try {
                    File current=activeDir;
                    InputStream in=current==null?getAssets().open(p):new FileInputStream(new File(current,p));
                    WebResourceResponse r=new WebResourceResponse(mime(p),textFile(p)?"UTF-8":null,in);
                    Map<String,String> headers=new HashMap<>();
                    headers.put("Cache-Control","no-store");
                    if(p.endsWith(".html"))headers.put("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'");
                    r.setResponseHeaders(headers);
                    return r;
                } catch(IOException e) { return denied(); }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u=r.getUrl();
                if(local(u))return false;
                if(r.isForMainFrame() && "https".equals(u.getScheme())) {
                    try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){}
                }
                return true;
            }
        });
        setContentView(web); loadHome();
    }
    private void loadHome(){web.loadUrl(ORIGIN+"index.html?v="+installedHash);}
    private static boolean local(Uri u){return "https".equals(u.getScheme())&&"eden.local".equals(u.getHost())&&(u.getPort()==-1||u.getPort()==443);}
    private static boolean validPath(String p) {
        if(p.length()<1||p.length()>180||p.contains("..")||p.startsWith("/")||p.contains("\\")||!p.matches("[A-Za-z0-9_./-]+"))return false;
        return p.matches(".*\\.(html|js|css|json|png|webp|jpg|jpeg|gif|svg|ico|woff|woff2|txt)$");
    }
    private static boolean textFile(String p){return p.matches(".*\\.(html|js|css|json|svg|txt)$");}
    private static String mime(String path){
        if(path.endsWith(".html"))return "text/html";if(path.endsWith(".js"))return "application/javascript";if(path.endsWith(".css"))return "text/css";if(path.endsWith(".json"))return "application/json";if(path.endsWith(".png"))return "image/png";if(path.endsWith(".webp"))return "image/webp";if(path.endsWith(".svg"))return "image/svg+xml";if(path.endsWith(".jpg")||path.endsWith(".jpeg"))return "image/jpeg";if(path.endsWith(".woff2"))return "font/woff2";if(path.endsWith(".woff"))return "font/woff";if(path.endsWith(".gif"))return "image/gif";if(path.endsWith(".ico"))return "image/x-icon";return "text/plain";
    }
    private static WebResourceResponse denied(){return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
    public final class Bridge {
        @JavascriptInterface public void sync(){
            if(syncing.compareAndSet(false,true)){
                progress("checking",0,0,0,0,"","");
                executor.execute(MainActivity.this::update);
            }
        }
        @JavascriptInterface public String getSyncProgress(){return latestProgress;}
        @JavascriptInterface public void copy(String text){if(text==null||text.length()>250000)return;runOnUiThread(()->{ClipboardManager cm=(ClipboardManager)getSystemService(Context.CLIPBOARD_SERVICE);cm.setPrimaryClip(ClipData.newPlainText("Ragnarok Eden",text));});}
    }
    private boolean webAvailable(){return web!=null&&!isFinishing()&&!isDestroyed();}
    private void info(String msg){runOnUiThread(()->{if(webAvailable())web.evaluateJavascript("window.edenSyncResult && window.edenSyncResult("+JSONObject.quote(msg)+")",null);});}
    private void progress(String phase,int bytes,int totalBytes,int files,int totalFiles,String file,String message){
        // Only JSON-quoted strings and bounded integer counters enter JavaScript.
        String value="{\"phase\":"+JSONObject.quote(phase)+",\"bytes\":"+bytes+",\"totalBytes\":"+totalBytes+
            ",\"files\":"+files+",\"totalFiles\":"+totalFiles+",\"file\":"+JSONObject.quote(file)+",\"message\":"+JSONObject.quote(message)+"}";
        latestProgress=value;
        runOnUiThread(()->{if(webAvailable())web.evaluateJavascript("window.edenSyncProgress && window.edenSyncProgress("+value+")",null);});
    }
    private void update(){
        File tmp=null;
        int completedBytes=0,completedFiles=0,total=0,numberOfFiles=0;
        String terminal="error",message="Atualização não aplicada. A versão local foi preservada.";
        try {
            byte[] manifest=download("manifest.json",FILE_LIMIT,null);String hash=sha(manifest);
            if(hash.equals(installedHash)){terminal="current";message="Você já está na versão mais recente.";return;}
            progress("manifest",0,0,0,0,"","");
            JSONObject m=new JSONObject(new String(manifest,StandardCharsets.UTF_8));
            if(m.getInt("schema")!=1 || m.optInt("minShell",1)>2)throw new IOException("A versão requer um novo aplicativo-base.");
            JSONArray files=m.getJSONArray("files");numberOfFiles=files.length();if(numberOfFiles>300)throw new IOException("Manifesto excede o limite.");
            Set<String> paths=new HashSet<>();
            // Validate every entry before using its size as the progress denominator.
            for(int i=0;i<numberOfFiles;i++){
                JSONObject f=files.getJSONObject(i);String path=f.getString("path"),expected=f.getString("sha256");
                int size=f.getInt("size");
                if(!validPath(path)||!paths.add(path)||path.equals("manifest.json")||!expected.matches("[a-f0-9]{64}")||size<0||size>FILE_LIMIT||(total+=size)>TOTAL_LIMIT)throw new IOException("Manifesto inválido.");
            }
            if(!paths.containsAll(REQUIRED))throw new IOException("O pacote não contém os arquivos essenciais.");
            final int totalBytes=total,totalFiles=numberOfFiles;
            tmp=new File(store,"staging-"+UUID.randomUUID());if(!tmp.mkdirs())throw new IOException("Armazenamento indisponível.");
            for(int i=0;i<numberOfFiles;i++){
                JSONObject f=files.getJSONObject(i);final String path=f.getString("path");String expected=f.getString("sha256");
                final int size=f.getInt("size"),base=completedBytes,done=completedFiles;
                progress("downloading",base,totalBytes,done,totalFiles,path,"");
                final long[] last={android.os.SystemClock.elapsedRealtime()};
                byte[] bytes=download(path,Math.max(1,size),received->{
                    long now=android.os.SystemClock.elapsedRealtime();
                    if(now-last[0]>=100||received==size){
                        last[0]=now;
                        progress("downloading",base+Math.min(received,size),totalBytes,done,totalFiles,path,"");
                    }
                });
                progress("verifying",base+Math.min(bytes.length,size),totalBytes,done,totalFiles,path,"");
                if(bytes.length!=size||!sha(bytes).equals(expected))throw new IOException("A verificação de "+path+" falhou. Tente de novo.");
                File out=new File(tmp,path);File parent=out.getParentFile();if(parent!=null&&!parent.exists()&&!parent.mkdirs())throw new IOException("Não foi possível criar pasta.");
                try(FileOutputStream s=new FileOutputStream(out)){s.write(bytes);s.getFD().sync();}
                completedBytes+=size;completedFiles++;
            }
            progress("validating",completedBytes,total,completedFiles,numberOfFiles,"","");
            JSONObject catalog=new JSONObject(new String(readLimited(new FileInputStream(new File(tmp,"quests.json")),FILE_LIMIT),StandardCharsets.UTF_8));
            if(catalog.optInt("schema")!=1||catalog.optJSONArray("quests")==null)throw new IOException("Catálogo inválido.");
            try(FileOutputStream s=new FileOutputStream(new File(tmp,"manifest.json"))){s.write(manifest);s.getFD().sync();}
            progress("installing",completedBytes,total,completedFiles,numberOfFiles,"","");
            File finalDir=new File(store,hash);
            if(finalDir.exists())delete(finalDir);
            if(!tmp.renameTo(finalDir))throw new IOException("Não foi possível concluir a atualização.");
            tmp=null;
            if(!prefs.edit().putString("active",hash).commit())throw new IOException("Não foi possível salvar a versão.");
            activeDir=finalDir;installedHash=hash;
            terminal="installed";message="Atualização instalada com sucesso.";
            try{cleanup(hash);}catch(Exception ignored){/* Already activated; cleanup is best effort. */}
        }catch(Exception e){String msg=e.getMessage();message="Atualização não aplicada. A versão local foi preservada. "+(msg==null?"Verifique a conexão.":msg);}
        finally{
            if(tmp!=null)delete(tmp);
            // Keep the final snapshot across WebView reload; release the lock first on the UI thread.
            final String phase=terminal,result=message;
            final int bytes=completedBytes,allBytes=total,files=completedFiles,allFiles=numberOfFiles;
            runOnUiThread(()->{
                syncing.set(false);
                progress(phase,bytes,allBytes,files,allFiles,"",result);
                if("installed".equals(phase)){
                    if(webAvailable()){web.clearCache(true);loadHome();android.widget.Toast.makeText(this,"Atualização instalada",android.widget.Toast.LENGTH_SHORT).show();}
                }else info(result);
            });
        }
    }
    private interface DownloadProgress{void bytes(int received);}
    private static byte[] download(String path,int limit,DownloadProgress listener)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL(REMOTE+path).openConnection();
        c.setConnectTimeout(12000);c.setReadTimeout(18000);c.setInstanceFollowRedirects(false);c.setUseCaches(false);c.setRequestProperty("Cache-Control","no-cache");c.setRequestProperty("User-Agent","RagnarokEdenLab/2");
        try{if(c.getResponseCode()!=200)throw new IOException("GitHub HTTP "+c.getResponseCode());try(InputStream in=c.getInputStream()){return readLimited(in,limit,listener);}}finally{c.disconnect();}
    }
    private static byte[] readLimited(InputStream source,int limit)throws IOException{return readLimited(source,limit,null);}
    private static byte[] readLimited(InputStream source,int limit,DownloadProgress listener)throws IOException{
        try(InputStream in=source;ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] b=new byte[8192];int n,total=0;
            while((n=in.read(b))!=-1){total+=n;if(total>limit)throw new IOException("Arquivo excede o limite.");out.write(b,0,n);if(listener!=null)listener.bytes(total);}return out.toByteArray();
        }
    }
    private static String sha(byte[] b)throws Exception{byte[] data=MessageDigest.getInstance("SHA-256").digest(b);StringBuilder s=new StringBuilder();for(byte x:data)s.append(String.format(Locale.ROOT,"%02x",x&255));return s.toString();}
    private static void delete(File f){if(f.isDirectory()){File[] a=f.listFiles();if(a!=null)for(File x:a)delete(x);}f.delete();}
    private void cleanup(String keep){File[] a=store.listFiles();if(a!=null)for(File f:a)if(f.getName().matches("[a-f0-9]{64}")&&!f.getName().equals(keep))delete(f);}
    @Override protected void onDestroy(){if(web!=null){web.removeJavascriptInterface("EdenHost");web.destroy();}executor.shutdown();super.onDestroy();}
}
