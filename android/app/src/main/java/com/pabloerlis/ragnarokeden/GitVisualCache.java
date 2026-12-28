package com.pabloerlis.ragnarokeden;

import android.webkit.WebResourceResponse;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.Semaphore;

/** Image-only Git transport. A URL is generated from a verified local index, never supplied by JS. */
final class GitVisualCache {
    static final String ROOT = "https://raw.githubusercontent.com/pabloerlis/Ragnarok-Eden/main/";
    static final int MAX_FILE = 512 * 1024, MAX_INDEX = 1800;
    private static final long MAX_CACHE = 128L * 1024 * 1024;
    private final File cache;
    private final Semaphore slots = new Semaphore(2, true);
    private final Object[] locks = new Object[32];
    private volatile Map<String,Entry> entries = Collections.emptyMap();

    static final class Entry {
        final String path, remote, hash; final int size;
        Entry(String path,String remote,String hash,int size) {
            this.path=path;this.remote=remote;this.hash=hash;this.size=size;
        }
    }
    GitVisualCache(File files) {
        cache=new File(files,"git_visual_cache");cache.mkdirs();
        for(int i=0;i<locks.length;i++)locks[i]=new Object();
    }
    static boolean deferredPath(String path) {
        return path.matches("assets/(?:mobs|npcs|boards|episode-visuals)/[a-z0-9-]+\\.png");
    }
    static boolean indexedPath(String path) {
        return path.matches("git-visuals/(?:npc|mob|item)-[1-9][0-9]{0,8}\\.png")
            || path.matches("git-visuals/map-[a-z0-9_]{1,40}\\.png");
    }
    private static Entry checked(String path,String remote,JSONObject record) throws Exception {
        int size=record.getInt("size");String hash=record.getString("sha256");
        if(size<45||size>MAX_FILE||!hash.matches("[a-f0-9]{64}"))throw new IOException("Invalid visual entry.");
        return new Entry(path,remote,hash,size);
    }
    static Map<String,Entry> parse(JSONObject manifest,JSONObject index) throws Exception {
        Map<String,Entry> result=new HashMap<>();
        JSONArray files=manifest.getJSONArray("files");
        for(int i=0;i<files.length();i++){
            JSONObject f=files.getJSONObject(i);
            if(!f.optBoolean("deferred",false))continue;
            String path=f.getString("path");
            if(!deferredPath(path)||result.put(path,checked(path,"web/"+path,f))!=null)throw new IOException("Invalid deferred path.");
        }
        if(index!=null){
            if(index.getInt("schema")!=1)throw new IOException("Invalid visual index.");
            JSONArray images=index.getJSONArray("images");
            if(images.length()>MAX_INDEX)throw new IOException("Visual index too large.");
            for(int i=0;i<images.length();i++){
                JSONObject f=images.getJSONObject(i);
                String path=f.getString("path");
                if(!indexedPath(path)||result.put(path,checked(path,"visuals/"+path.substring("git-visuals/".length()),f))!=null)
                    throw new IOException("Invalid visual path.");
            }
        }
        return Collections.unmodifiableMap(result);
    }
    void install(Map<String,Entry> next){entries=next;}
    Entry entry(String path){return entries.get(path);}
    private static byte[] read(InputStream opened,int limit) throws Exception {
        try(InputStream in=opened;ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];int n;
            while((n=in.read(buf))!=-1){if(out.size()+n>limit)throw new IOException("Image too large.");out.write(buf,0,n);}
            return out.toByteArray();
        }
    }
    private static boolean valid(byte[] b,Entry e) throws Exception {
        if(b.length!=e.size||b.length<45||(b[0]&255)!=137||b[1]!=80||b[2]!=78||b[3]!=71)return false;
        byte[] hash=MessageDigest.getInstance("SHA-256").digest(b);
        StringBuilder s=new StringBuilder();for(byte a:hash)s.append(String.format(Locale.ROOT,"%02x",a&255));
        return e.hash.equals(s.toString());
    }
    private File file(Entry e){return new File(cache,e.hash+".png");}
    private byte[] existing(Entry e) throws Exception {
        File p=file(e);
        if(!p.isFile())return null;
        try{
            byte[] b=read(new FileInputStream(p),e.size);
            if(valid(b,e))return b;
        }catch(Exception ignored){}
        p.delete();return null;
    }
    // Retain the already installed, verified file across content updates.
    void preserve(Entry e,InputStream input) throws Exception {
        byte[] b=read(input,e.size);
        if(valid(b,e))store(e,b);
    }
    private synchronized void store(Entry e,byte[] b) throws Exception {
        if(file(e).isFile()){
            try{if(existing(e)!=null)return;}catch(Exception ignored){file(e).delete();}
        }
        long total=0;File[] files=cache.listFiles();
        if(files!=null)for(File f:files)if(f.getName().matches("[a-f0-9]{64}\\.png"))total+=f.length();
        if(total+b.length>MAX_CACHE)throw new IOException("Image cache limit reached.");
        File tmp=File.createTempFile("v-",".tmp",cache);
        try{
            try(FileOutputStream out=new FileOutputStream(tmp)){out.write(b);out.getFD().sync();}
            if(!tmp.renameTo(file(e)))throw new IOException("Cannot save image.");
        }finally{tmp.delete();}
    }
    private byte[] download(Entry e)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL(ROOT+e.remote).openConnection();
        c.setConnectTimeout(12000);c.setReadTimeout(18000);c.setInstanceFollowRedirects(false);c.setUseCaches(false);
        c.setRequestProperty("Accept","image/png");c.setRequestProperty("User-Agent","RagnarokEdenLab/4");
        try{
            if(c.getResponseCode()!=200)throw new IOException("GitHub image unavailable.");
            byte[] b=read(c.getInputStream(),e.size);
            if(!valid(b,e))throw new IOException("Image hash mismatch.");
            return b;
        }finally{c.disconnect();}
    }
    WebResourceResponse serve(Entry e) throws Exception {
        Object lock=locks[(e.hash.hashCode()&0x7fffffff)%locks.length];
        synchronized(lock){
            byte[] b=existing(e);
            if(b==null){
                slots.acquire();
                try{b=download(e);store(e,b);}finally{slots.release();}
            }
            return new WebResourceResponse("image/png",null,200,"OK",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(b));
        }
    }
    String status() throws Exception {
        JSONArray paths=new JSONArray();Set<String> hashes=new HashSet<>();long bytes=0;
        for(Entry e:entries.values())if(existing(e)!=null){
            paths.put(e.path);if(hashes.add(e.hash))bytes+=e.size;
        }
        return new JSONObject().put("paths",paths).put("bytes",bytes).put("total",entries.size()).toString();
    }
}
