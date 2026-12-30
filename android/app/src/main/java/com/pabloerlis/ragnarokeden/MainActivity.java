package com.pabloerlis.ragnarokeden;

import android.app.Activity;
import android.app.AlertDialog;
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
    private static final String UPDATE_ZIP="https://github.com/pabloerlis/Ragnarok-Eden/releases/download/web-update/web-package.zip";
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
    private VisualKeyVault visualVault;
    private GitVisualCache gitVisualCache;
    private static final int CREATE_VISUAL_KEY=301, IMPORT_VISUAL_KEY=302;
    private static final String VISUAL_ENVELOPE="visual-encrypted.json";
    private final AtomicBoolean keyBusy=new AtomicBoolean(false);

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        visualVault=new VisualKeyVault(this);
        gitVisualCache=new GitVisualCache(getFilesDir());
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
                    if(p.equals("git-visual-status.json")){
                        byte[] bytes=gitVisualCache.status().getBytes(StandardCharsets.UTF_8);
                        return new WebResourceResponse("application/json","UTF-8",new ByteArrayInputStream(bytes));
                    }
                    GitVisualCache.Entry image=gitVisualCache.entry(p);
                    if(image!=null){
                        // Reuse verified bytes in the installed package (or APK) before network.
                        try{
                            InputStream local=current==null?getAssets().open(p):new FileInputStream(new File(current,p));
                            gitVisualCache.preserve(image,local);
                        }catch(Exception ignored){}
                        return gitVisualCache.serve(image);
                    }
                    if(GitVisualCache.indexedPath(p))return denied();
                    InputStream in=current==null?getAssets().open(p):new FileInputStream(new File(current,p));
                    WebResourceResponse r=new WebResourceResponse(mime(p),textFile(p)?"UTF-8":null,in);
                    Map<String,String> headers=new HashMap<>();
                    headers.put("Cache-Control","no-store");
                    if(p.endsWith(".html"))headers.put("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'");
                    r.setResponseHeaders(headers);
                    return r;
                } catch(Exception e) { return denied(); }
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
        setContentView(web); loadGitVisualIndex(); loadHome();
    }
    private byte[] installedFile(String path) throws Exception {
        File current=activeDir;
        return readLimited(current==null?getAssets().open(path):new FileInputStream(new File(current,path)),FILE_LIMIT);
    }
    private void loadGitVisualIndex(){
        try{
            JSONObject manifest=new JSONObject(new String(installedFile("manifest.json"),StandardCharsets.UTF_8));
            JSONObject index=null;
            try{index=new JSONObject(new String(installedFile("git-visuals.json"),StandardCharsets.UTF_8));}catch(FileNotFoundException ignored){}
            gitVisualCache.install(GitVisualCache.parse(manifest,index));
        }catch(Exception ignored){gitVisualCache.install(Collections.emptyMap());}
    }
    private void loadHome(){web.loadUrl(ORIGIN+"index.html?v="+installedHash);}
    private static boolean local(Uri u){return "https".equals(u.getScheme())&&"eden.local".equals(u.getHost())&&(u.getPort()==-1||u.getPort()==443);}
    private static boolean validPath(String p) {
        if(p.length()<1||p.length()>180||p.contains("..")||p.startsWith("/")||p.contains("//")||p.contains("/./")||p.startsWith("./")||p.contains("\\")||!p.matches("[A-Za-z0-9_./-]+"))return false;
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
        @JavascriptInterface public boolean supportsGitVisuals(){return true;}
        @JavascriptInterface public boolean hasVisualKey(){return visualVault.exists();}
        @JavascriptInterface public void createVisualKey(){runOnUiThread(()->pickVisualKey(true));}
        @JavascriptInterface public void importVisualKey(){runOnUiThread(()->pickVisualKey(false));}
        @JavascriptInterface public void copyVisualPublicKey(){runOnUiThread(MainActivity.this::copyPublicVisualKey);}
        @JavascriptInterface public void removeVisualKey(){runOnUiThread(MainActivity.this::confirmRemoveVisualKey);}
        @JavascriptInterface public String decryptVisualBundle(){return MainActivity.this.decryptVisualEnvelope();}

        @JavascriptInterface public void copy(String text){if(text==null||text.length()>250000)return;runOnUiThread(()->{ClipboardManager cm=(ClipboardManager)getSystemService(Context.CLIPBOARD_SERVICE);cm.setPrimaryClip(ClipData.newPlainText("Ragnarok Eden",text));});}
    }
    private void pickVisualKey(boolean create){
        if(!keyBusy.compareAndSet(false,true))return;
        Runnable launch=()->{
            try {
                Intent i=new Intent(create?Intent.ACTION_CREATE_DOCUMENT:Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(create?"text/plain":"*/*");
                if(create)i.putExtra(Intent.EXTRA_TITLE,"Ragnarok-Eden-Chave-Privada.txt");
                startActivityForResult(i,create?CREATE_VISUAL_KEY:IMPORT_VISUAL_KEY);
            }catch(Exception e){keyBusy.set(false);visualKeyResult("Não foi possível abrir o seletor de arquivos.");}
        };
        if(visualVault.exists()){
            new AlertDialog.Builder(this).setTitle("Substituir a chave privada?")
                .setMessage("Mantenha a chave antiga guardada: pacotes cifrados para ela não serão abertos pela nova chave.")
                .setNegativeButton("Cancelar",(d,w)->keyBusy.set(false))
                .setPositiveButton("Continuar",(d,w)->launch.run())
                .setOnCancelListener(d->keyBusy.set(false)).show();
        }else launch.run();
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request!=CREATE_VISUAL_KEY&&request!=IMPORT_VISUAL_KEY)return;
        if(result!=RESULT_OK||data==null||data.getData()==null){keyBusy.set(false);return;}
        Uri uri=data.getData();
        executor.execute(()->{
            String message;
            try{
                java.security.PrivateKey key;
                if(request==CREATE_VISUAL_KEY){
                    key=VisualCrypto.generate().getPrivate();
                    byte[] pem=VisualKeyVault.privatePem(key);
                    try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                        if(out==null)throw new IOException("Destino indisponível.");
                        out.write(pem);out.flush();
                    }finally{Arrays.fill(pem,(byte)0);}
                }else{
                    try(InputStream in=getContentResolver().openInputStream(uri)){
                        if(in==null)throw new IOException("Arquivo indisponível.");
                        byte[] pem=readLimited(in,12000);
                        try{key=VisualKeyVault.parsePem(pem);}finally{Arrays.fill(pem,(byte)0);}
                    }
                }
                visualVault.save(key);
                message=request==CREATE_VISUAL_KEY?"Chave privada criada e protegida. Guarde o TXT em local seguro.":"Chave privada importada.";
            }catch(Exception e){message="Não foi possível instalar a chave. Use TXT RSA-3072 (PKCS#8). A chave anterior foi preservada quando possível.";}
            finally{keyBusy.set(false);}
            visualKeyResult(message);
        });
    }
    private void copyPublicVisualKey(){
        executor.execute(()->{
            try{
                java.security.PrivateKey key=visualVault.read();
                if(key==null){visualKeyResult("Instale uma chave privada primeiro.");return;}
                String publicPem=VisualKeyVault.publicPem(key);
                runOnUiThread(()->{
                    ClipboardManager cm=(ClipboardManager)getSystemService(Context.CLIPBOARD_SERVICE);
                    cm.setPrimaryClip(ClipData.newPlainText("Ragnarok Eden · chave PÚBLICA",publicPem));
                    visualKeyResult("Chave pública copiada. Somente ela pode ser compartilhada.");
                });
            }catch(Exception e){visualKeyResult("Chave indisponível.");}
        });
    }
    private void confirmRemoveVisualKey(){
        if(!keyBusy.compareAndSet(false,true))return;
        new AlertDialog.Builder(this).setTitle("Remover chave deste aparelho?")
            .setMessage("As imagens criptografadas ficarão bloqueadas até importar novamente o TXT. O progresso não será alterado.")
            .setNegativeButton("Cancelar",(d,w)->keyBusy.set(false))
            .setOnCancelListener(d->keyBusy.set(false))
            .setPositiveButton("Remover",(d,w)->executor.execute(()->{
                try{visualVault.clear();visualKeyResult("Chave removida do aparelho.");}
                catch(Exception e){visualKeyResult("Não foi possível remover a chave.");}
                finally{keyBusy.set(false);}
            })).show();
    }
    private void visualKeyResult(String message){
        runOnUiThread(()->{if(webAvailable())web.evaluateJavascript("window.edenVisualKeyChanged && window.edenVisualKeyChanged("+JSONObject.quote(message)+")",null);});
    }
    private String decryptVisualEnvelope(){
        try{
            File current=activeDir;
            InputStream opened=current==null?getAssets().open(VISUAL_ENVELOPE):new FileInputStream(new File(current,VISUAL_ENVELOPE));
            JSONObject envelope=new JSONObject(new String(readLimited(opened,FILE_LIMIT),StandardCharsets.UTF_8));
            if(envelope.getInt("schema")!=1||!VisualCrypto.ALGORITHM.equals(envelope.getString("algorithm")))throw new IOException("Envelope inválido.");
            if(envelope.optBoolean("empty",false))return "{\"status\":\"empty\"}";
            java.security.PrivateKey key=visualVault.read();
            if(key==null)return "{\"status\":\"locked\"}";
            byte[] plaintext=VisualCrypto.decrypt(key,VisualKeyVault.dec(envelope.getString("wrappedKey")),
                VisualKeyVault.dec(envelope.getString("nonce")),VisualKeyVault.dec(envelope.getString("ciphertext")));
            try{return new JSONObject().put("status","ready").put("text",new String(plaintext,StandardCharsets.UTF_8)).toString();}
            finally{Arrays.fill(plaintext,(byte)0);}
        }catch(Exception e){return "{\"status\":\"error\"}";}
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
            if(m.getInt("schema")!=1 || m.optInt("minShell",1)>6)throw new IOException("A versão requer um novo aplicativo-base.");
            JSONArray files=m.getJSONArray("files");numberOfFiles=files.length();if(numberOfFiles>300)throw new IOException("Manifesto excede o limite.");
            Set<String> paths=new HashSet<>();
            int fullTotal=0, eagerFiles=0;
            List<IncrementalUpdate.Entry> entries=new ArrayList<>();
            // Validate every entry before using its size as the progress denominator.
            for(int i=0;i<numberOfFiles;i++){
                JSONObject f=files.getJSONObject(i);String path=f.getString("path"),expected=f.getString("sha256");
                int size=f.getInt("size");
                if(!validPath(path)||!paths.add(path)||path.equals("manifest.json")||!expected.matches("[a-f0-9]{64}")||size<0||size>FILE_LIMIT||(fullTotal+=size)>TOTAL_LIMIT)throw new IOException("Manifesto inválido.");
                boolean deferred=f.optBoolean("deferred",false);
                if(deferred){
                    if(!GitVisualCache.deferredPath(path)||size<45||size>GitVisualCache.MAX_FILE)throw new IOException("Imagem sob demanda inválida.");
                }else{total+=size;eagerFiles++;entries.add(new IncrementalUpdate.Entry(path,size,expected));}
            }
            if(!paths.containsAll(REQUIRED))throw new IOException("O pacote não contém os arquivos essenciais.");
            final int fullBytes=total;
            tmp=new File(store,"staging-"+UUID.randomUUID());if(!tmp.mkdirs())throw new IOException("Armazenamento indisponível.");
            final File stage=tmp, prior=activeDir;
            progress("reusing",0,0,0,0,"Conferindo arquivos já instalados","");
            List<IncrementalUpdate.Entry> missing=IncrementalUpdate.reuse(stage,entries,
                path->prior==null?getAssets().open(path):new FileInputStream(new File(prior,path)),
                prior==null?null:(path,out)->{
                    try{android.system.Os.link(new File(prior,path).getAbsolutePath(),out.getAbsolutePath());return true;}
                    catch(android.system.ErrnoException|SecurityException ignored){return false;}
                },prior==null?null:path->getAssets().open(path));
            int reused=eagerFiles-missing.size(),reusedBytes=fullBytes;
            total=0;numberOfFiles=missing.size();
            for(IncrementalUpdate.Entry e:missing)total+=e.size;
            reusedBytes-=total;
            final int totalBytes=total,totalFiles=numberOfFiles;
            final int[] verified={0,0};
            final Map<String,Integer> received=new HashMap<>();
            final long[] last={0};
            boolean packed=false;
            if(IncrementalUpdate.preferArchive(missing,fullBytes)){
                try{
                    progress("archive",0,0,0,0,"Baixando pacote compactado","");
                    byte[] archive=downloadArchive();
                    IncrementalUpdate.archive(stage,archive,manifest,entries,missing);
                    completedBytes=total;completedFiles=numberOfFiles;packed=true;
                }catch(Exception ignored){
                    // Release may lag behind main or be unavailable; discard any
                    // partially staged missing entries and use verified raw files.
                    for(IncrementalUpdate.Entry e:missing){File f=new File(stage,e.path);if(f.exists()&&!f.delete())throw new IOException("Falha ao limpar pacote ZIP.");}
                }
            }
            if(!packed){
                progress("downloading",0,totalBytes,0,totalFiles,reused+" arquivos reaproveitados","");
                IncrementalUpdate.parallel(stage,missing,e->download(e.path,Math.max(1,e.size),n->{
                    synchronized(verified){
                        received.put(e.path,Math.min(n,e.size));
                        long now=android.os.SystemClock.elapsedRealtime();
                        if(now-last[0]>=100){
                            last[0]=now;
                            int bytes=verified[0];for(int value:received.values())bytes+=value;
                            progress("downloading",bytes,totalBytes,verified[1],totalFiles,e.path,"");
                        }
                    }
                }),e->{
                    synchronized(verified){
                        received.remove(e.path);verified[0]+=e.size;verified[1]++;
                        int bytes=verified[0];for(int value:received.values())bytes+=value;
                        progress("downloading",bytes,totalBytes,verified[1],totalFiles,e.path,"");
                    }
                });
                completedBytes=verified[0];completedFiles=verified[1];
            }
            progress("validating",completedBytes,total,completedFiles,numberOfFiles,"","");
            JSONObject catalog=new JSONObject(new String(readLimited(new FileInputStream(new File(tmp,"quests.json")),FILE_LIMIT),StandardCharsets.UTF_8));
            if(catalog.optInt("schema")!=1||catalog.optJSONArray("quests")==null)throw new IOException("Catálogo inválido.");
            File imageIndex=new File(tmp,"git-visuals.json");
            JSONObject nextIndex=imageIndex.isFile()?new JSONObject(new String(readLimited(new FileInputStream(imageIndex),FILE_LIMIT),StandardCharsets.UTF_8)):null;
            Map<String,GitVisualCache.Entry> next=GitVisualCache.parse(m,nextIndex);
            // If a previous version had its PNG installed, keep matching bytes offline.
            for(GitVisualCache.Entry e:next.values())if(GitVisualCache.deferredPath(e.path)){
                try{gitVisualCache.preserve(e,prior==null?getAssets().open(e.path):new FileInputStream(new File(prior,e.path)));}catch(Exception ignored){}
            }
            try(FileOutputStream s=new FileOutputStream(new File(tmp,"manifest.json"))){s.write(manifest);s.getFD().sync();}
            progress("installing",completedBytes,total,completedFiles,numberOfFiles,"","");
            File finalDir=new File(store,hash);
            if(finalDir.exists())delete(finalDir);
            if(!tmp.renameTo(finalDir))throw new IOException("Não foi possível concluir a atualização.");
            tmp=null;
            if(!prefs.edit().putString("active",hash).commit())throw new IOException("Não foi possível salvar a versão.");
            activeDir=finalDir;installedHash=hash;gitVisualCache.install(next);
            terminal="installed";message="Atualização instalada. "+reused+" arquivos reaproveitados ("+formatSize(reusedBytes)+"); "+numberOfFiles+" arquivos novos/alterados ("+formatSize(total)+")"+(packed?" via ZIP.":".");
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
    private static String formatSize(int bytes){return bytes>=1048576?String.format(new Locale("pt","BR"),"%.2f MiB",bytes/1048576.0):String.format(new Locale("pt","BR"),"%.1f KiB",bytes/1024.0);}
    private static byte[] downloadArchive()throws Exception{
        URL url=new URL(UPDATE_ZIP);
        for(int i=0;i<5;i++){
            String host=url.getHost();
            if(!"https".equals(url.getProtocol())||!(host.equals("github.com")||host.equals("release-assets.githubusercontent.com")||host.equals("objects.githubusercontent.com"))||url.getUserInfo()!=null||(url.getPort()!=-1&&url.getPort()!=443))throw new IOException("Origem ZIP inválida.");
            HttpURLConnection c=(HttpURLConnection)url.openConnection();
            c.setConnectTimeout(8000);c.setReadTimeout(15000);c.setInstanceFollowRedirects(false);c.setUseCaches(false);
            try{
                int code=c.getResponseCode();
                if(code==200)return readLimited(c.getInputStream(),TOTAL_LIMIT+1024*1024);
                if(code<300||code>=400||c.getHeaderField("Location")==null)throw new IOException("ZIP indisponível.");
                url=new URL(url,c.getHeaderField("Location"));
            }finally{c.disconnect();}
        }
        throw new IOException("Redirecionamento ZIP excedido.");
    }
    private interface DownloadProgress{void bytes(int received);}
    private static byte[] download(String path,int limit,DownloadProgress listener)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL(REMOTE+path).openConnection();
        c.setConnectTimeout(12000);c.setReadTimeout(18000);c.setInstanceFollowRedirects(false);c.setUseCaches(false);c.setRequestProperty("Cache-Control","no-cache");c.setRequestProperty("User-Agent","RagnarokEdenLab/5");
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
    @Override public void onBackPressed(){
        if(web==null){super.onBackPressed();return;}
        // Android back mirrors the in-app "Voltar": the page closes any open
        // native dialog first (window.edenAndroidBack), then the WebView walks
        // the mission-window history (pushState/popstate, same document).
        // Only with nothing left does back leave the app.
        web.evaluateJavascript("window.edenAndroidBack?window.edenAndroidBack():false", value -> {
            if("true".equals(value))return;
            if(web.canGoBack())web.goBack();
            else finish();
        });
    }
}
