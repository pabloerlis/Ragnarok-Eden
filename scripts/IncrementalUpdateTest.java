package com.pabloerlis.ragnarokeden;

import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.zip.*;

public class IncrementalUpdateTest {
    static byte[] b(String s){return s.getBytes(java.nio.charset.StandardCharsets.UTF_8);}
    static IncrementalUpdate.Entry e(String path,String content)throws Exception{
        return new IncrementalUpdate.Entry(path,b(content).length,IncrementalUpdate.hash(b(content)));
    }
    static void check(boolean v){if(!v)throw new AssertionError();}
    interface F {void run()throws Exception;}
    static void rejects(F f)throws Exception{try{f.run();}catch(IOException expected){return;}throw new AssertionError("accepted invalid");}
    static byte[] zip(Map<String,byte[]> files)throws Exception{
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        try(ZipOutputStream z=new ZipOutputStream(bytes)){
            for(Map.Entry<String,byte[]> f:files.entrySet()){z.putNextEntry(new ZipEntry(f.getKey()));z.write(f.getValue());z.closeEntry();}
        }
        return bytes.toByteArray();
    }
    public static void main(String[] args)throws Exception{
        File root=new File(args[0]),old=new File(root,"old"),stage=new File(root,"stage");
        old.mkdirs();stage.mkdirs();
        IncrementalUpdate.Entry same=e("assets/a.png","sprite"),changed=e("quests.json","new"),bad=e("bad.js","good"),fallback=e("index.html","apk");
        List<IncrementalUpdate.Entry> all=Arrays.asList(same,changed,bad,fallback);
        IncrementalUpdate.put(old,same,b("sprite"));
        Files.write(new File(old,"quests.json").toPath(),b("old"));
        Files.write(new File(old,"bad.js").toPath(),b("xxxx"));
        AtomicInteger links=new AtomicInteger();
        List<IncrementalUpdate.Entry> missing=IncrementalUpdate.reuse(stage,all,p->new FileInputStream(new File(old,p)),(p,out)->{
            Files.createLink(out.toPath(),new File(old,p).toPath());links.incrementAndGet();return true;
        },p->{if(p.equals("index.html"))return new ByteArrayInputStream(b("apk"));throw new FileNotFoundException();});
        check(links.get()==1&&missing.equals(Arrays.asList(changed,bad)));
        check(Files.isSameFile(new File(old,same.path).toPath(),new File(stage,same.path).toPath()));
        check(!IncrementalUpdate.preferArchive(missing,20));
        AtomicInteger calls=new AtomicInteger(),done=new AtomicInteger();
        IncrementalUpdate.parallel(stage,missing,x->{calls.incrementAndGet();return x==changed?b("new"):b("good");},x->done.incrementAndGet());
        check(calls.get()==2&&done.get()==2&&Arrays.equals(Files.readAllBytes(new File(old,"quests.json").toPath()),b("old")));
        Map<String,byte[]> files=new LinkedHashMap<>();
        files.put("manifest.json",b("manifest"));files.put(same.path,b("sprite"));files.put(changed.path,b("new"));files.put(bad.path,b("good"));files.put(fallback.path,b("apk"));
        File archive=new File(root,"archive");
        IncrementalUpdate.archive(archive,zip(files),b("manifest"),all,missing);
        check(new File(archive,"quests.json").isFile()&&!new File(archive,same.path).exists());
        files.put("../escape",b("x"));rejects(()->IncrementalUpdate.archive(archive,zip(files),b("manifest"),all,missing));files.remove("../escape");
        files.put("manifest.json",b("manifest stale"));rejects(()->IncrementalUpdate.archive(archive,zip(files),b("manifest"),all,missing));files.put("manifest.json",b("manifest"));
        files.put(bad.path,b("evil"));rejects(()->IncrementalUpdate.archive(archive,zip(files),b("manifest"),all,missing));files.remove(bad.path);
        rejects(()->IncrementalUpdate.archive(archive,zip(files),b("manifest"),all,missing));
        List<IncrementalUpdate.Entry> many=new ArrayList<>();for(int i=0;i<32;i++)many.add(e("n"+i+".js","ok"));
        check(IncrementalUpdate.preferArchive(many,64));
        AtomicInteger active=new AtomicInteger(),peak=new AtomicInteger(),finished=new AtomicInteger();
        File concurrency=new File(root,"concurrency");
        IncrementalUpdate.parallel(concurrency,many,x->{int n=active.incrementAndGet();peak.accumulateAndGet(n,Math::max);try{Thread.sleep(20);return b("ok");}finally{active.decrementAndGet();}},x->finished.incrementAndGet());
        check(peak.get()>1&&peak.get()<=8&&finished.get()==32);
        rejects(()->IncrementalUpdate.parallel(concurrency,many,x->x==many.get(0)?b("no"):b("ok"),x->{}));
        check(active.get()==0);
        System.out.println("OK: reuse real hashes, hard links, APK fallback, changed/corrupt files, ZIP version/traversal/integrity, eight-worker bound, old version preserved.");
    }
}
