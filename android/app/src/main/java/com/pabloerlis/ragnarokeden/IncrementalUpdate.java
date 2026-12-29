package com.pabloerlis.ragnarokeden;

import java.io.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** Platform-independent verified staging; never modifies the active version. */
final class IncrementalUpdate {
    static final int WORKERS=8;
    static final int ARCHIVE_MIN_FILES=24;
    static final int MAX_BYTES=32*1024*1024;
    static final class Entry {
        final String path, hash;
        final int size;
        Entry(String path,int size,String hash){this.path=path;this.size=size;this.hash=hash;}
    }
    interface Source { InputStream open(String path) throws Exception; }
    interface Link { boolean link(String path,File out) throws Exception; }
    interface Network { byte[] get(Entry entry) throws Exception; }
    interface Done { void verified(Entry entry); }

    static String hash(byte[] bytes)throws Exception{
        byte[] digest=MessageDigest.getInstance("SHA-256").digest(bytes);
        StringBuilder b=new StringBuilder(64);
        for(byte x:digest){b.append(Character.forDigit((x>>>4)&15,16));b.append(Character.forDigit(x&15,16));}
        return b.toString();
    }
    static byte[] read(InputStream in,int limit)throws IOException{
        try(InputStream source=in;ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];int n,total=0;
            while((n=source.read(buf))!=-1){if((total+=n)>limit)throw new IOException("Arquivo excede o limite.");out.write(buf,0,n);}
            return out.toByteArray();
        }
    }
    static boolean matches(Entry e,byte[] bytes)throws Exception{
        return bytes.length==e.size&&hash(bytes).equals(e.hash);
    }
    static void put(File dir,Entry e,byte[] bytes)throws Exception{
        if(!matches(e,bytes))throw new IOException("A verificação de "+e.path+" falhou.");
        File out=new File(dir,e.path);File parent=out.getParentFile();
        if(!parent.isDirectory()&&!parent.mkdirs()&&!parent.isDirectory())throw new IOException("Não foi possível criar pasta.");
        try(FileOutputStream s=new FileOutputStream(out)){s.write(bytes);s.getFD().sync();}
    }
    static List<Entry> reuse(File dir,List<Entry> entries,Source source,Link link,Source fallback)throws Exception{
        List<Entry> missing=new ArrayList<>();
        for(Entry e:entries){
            byte[] bytes=null;boolean primary=false;
            try{bytes=read(source.open(e.path),e.size);primary=matches(e,bytes);}catch(Exception ignored){}
            if(!primary){
                bytes=null;
                if(fallback!=null)try{byte[] b=read(fallback.open(e.path),e.size);if(matches(e,b))bytes=b;}catch(Exception ignored){}
            }
            if(bytes==null){missing.add(e);continue;}
            File out=new File(dir,e.path);File parent=out.getParentFile();
            if(!parent.isDirectory()&&!parent.mkdirs()&&!parent.isDirectory())throw new IOException("Não foi possível criar pasta.");
            if(primary&&link!=null&&link.link(e.path,out))continue;
            put(dir,e,bytes);
        }
        return missing;
    }
    static boolean preferArchive(List<Entry> missing,int fullBytes){
        long bytes=0;for(Entry e:missing)bytes+=e.size;
        return missing.size()>=ARCHIVE_MIN_FILES&&bytes*2>=fullBytes;
    }

    /** Verify the embedded manifest against the fetched manifest, whitelist every
     * entry, reject duplicates and oversized content before staging ANY data. */
    static void archive(File dir,byte[] zip,byte[] manifest,List<Entry> all,List<Entry> missing)throws Exception{
        Map<String,Entry> expected=new HashMap<>();for(Entry e:all)expected.put(e.path,e);
        Set<String> need=new HashSet<>();for(Entry e:missing)need.add(e.path);
        Set<String> seen=new HashSet<>();Map<String,byte[]> staged=new HashMap<>();
        try(ZipInputStream in=new ZipInputStream(new ByteArrayInputStream(zip))){
            ZipEntry z;
            while((z=in.getNextEntry())!=null){
                String path=z.getName();
                if(z.isDirectory()||!seen.add(path))throw new IOException("Entrada ZIP inválida.");
                Entry e=expected.get(path);
                if(e==null&&!path.equals("manifest.json"))throw new IOException("Arquivo ZIP não cadastrado.");
                ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] buf=new byte[8192];
                int n,total=0,limit=e==null?manifest.length:e.size;
                while((n=in.read(buf))!=-1){if((total+=n)>limit)throw new IOException("ZIP excede manifesto.");out.write(buf,0,n);}
                byte[] b=out.toByteArray();
                if(e==null){if(!Arrays.equals(b,manifest))throw new IOException("ZIP de outra versão.");}
                else{if(!matches(e,b))throw new IOException("ZIP corrompido: "+path);if(need.contains(path))staged.put(path,b);}
                in.closeEntry();
            }
        }
        if(seen.size()!=expected.size()+1||!seen.contains("manifest.json")||staged.size()!=missing.size())throw new IOException("ZIP incompleto.");
        for(Entry e:missing)put(dir,e,staged.get(e.path));
    }

    /** Wait for all workers, including failures, before returning; caller can
     * safely discard staging without racing still-running writes. */
    static void parallel(File dir,List<Entry> missing,Network network,Done done)throws Exception{
        if(missing.isEmpty())return;
        ExecutorService pool=Executors.newFixedThreadPool(Math.min(WORKERS,missing.size()));
        List<Future<?>> futures=new ArrayList<>();
        Exception error=null;
        try{
            for(Entry e:missing)futures.add(pool.submit(()->{put(dir,e,network.get(e));done.verified(e);return null;}));
            for(Future<?> f:futures)try{f.get();}catch(ExecutionException ex){
                if(error==null)error=ex.getCause() instanceof Exception?(Exception)ex.getCause():ex;
            }
        }finally{
            pool.shutdownNow();
            boolean interrupted=false;
            while(!pool.isTerminated())try{pool.awaitTermination(1,TimeUnit.SECONDS);}catch(InterruptedException e){interrupted=true;}
            if(interrupted)Thread.currentThread().interrupt();
        }
        if(error!=null)throw error;
    }
}
