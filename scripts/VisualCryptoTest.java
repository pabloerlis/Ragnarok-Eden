import com.pabloerlis.ragnarokeden.VisualCrypto;
import java.nio.file.*;
import java.util.Base64;
import java.util.Arrays;
import java.security.PrivateKey;
public class VisualCryptoTest {
    public static void main(String[] args) throws Exception {
        Path dir=Path.of(args[0]);
        byte[] der=Base64.getMimeDecoder().decode(Files.readString(dir.resolve("private.pem"))
            .replace("-----BEGIN PRIVATE KEY-----","").replace("-----END PRIVATE KEY-----","").trim());
        PrivateKey key=VisualCrypto.parsePrivate(der);
        byte[] wrapped=Files.readAllBytes(dir.resolve("wrapped.bin")), nonce=Files.readAllBytes(dir.resolve("nonce.bin")),
            ciphertext=Files.readAllBytes(dir.resolve("ciphertext.bin"));
        if(!Arrays.equals(VisualCrypto.decrypt(key,wrapped,nonce,ciphertext),Files.readAllBytes(dir.resolve("pack.json"))))
            throw new AssertionError("Native roundtrip");
        ciphertext[0]^=1;
        try{VisualCrypto.decrypt(key,wrapped,nonce,ciphertext);throw new AssertionError("Tampering accepted");}
        catch(java.security.GeneralSecurityException expected){}
        System.out.println("Native Java protocol: roundtrip and tamper rejection passed.");
    }
}
