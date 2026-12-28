package com.pabloerlis.ragnarokeden;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.interfaces.RSAPrivateCrtKey;
import java.security.spec.*;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.OAEPParameterSpec;
import javax.crypto.spec.PSource;
import javax.crypto.spec.SecretKeySpec;

/** Hybrid encryption protocol. The private key is never exposed to WebView. */
public final class VisualCrypto {
    public static final String ALGORITHM = "RSA-OAEP-256+A256GCM";
    public static final byte[] AAD = "Ragnarok-Eden:visual-pack:v1".getBytes(StandardCharsets.UTF_8);
    private static final OAEPParameterSpec OAEP = new OAEPParameterSpec(
        "SHA-256", "MGF1", MGF1ParameterSpec.SHA256, PSource.PSpecified.DEFAULT);
    private VisualCrypto() {}
    public static KeyPair generate() throws GeneralSecurityException {
        KeyPairGenerator gen = KeyPairGenerator.getInstance("RSA");
        gen.initialize(3072);
        return gen.generateKeyPair();
    }
    public static PrivateKey parsePrivate(byte[] der) throws GeneralSecurityException {
        PrivateKey key = KeyFactory.getInstance("RSA").generatePrivate(new PKCS8EncodedKeySpec(der));
        if (!(key instanceof RSAPrivateCrtKey) || ((RSAPrivateCrtKey) key).getModulus().bitLength() != 3072)
            throw new InvalidKeyException("Expected RSA-3072 PKCS#8.");
        return key;
    }
    public static PublicKey publicFrom(PrivateKey privateKey) throws GeneralSecurityException {
        RSAPrivateCrtKey k = (RSAPrivateCrtKey) privateKey;
        return KeyFactory.getInstance("RSA").generatePublic(new RSAPublicKeySpec(k.getModulus(), k.getPublicExponent()));
    }
    public static byte[] decrypt(PrivateKey key, byte[] wrapped, byte[] nonce, byte[] encrypted)
            throws GeneralSecurityException {
        if (wrapped.length != 384 || nonce.length != 12 || encrypted.length < 16 || encrypted.length > 5_900_016)
            throw new GeneralSecurityException("Invalid envelope lengths.");
        Cipher rsa = Cipher.getInstance("RSA/ECB/OAEPPadding");
        rsa.init(Cipher.DECRYPT_MODE, key, OAEP);
        byte[] contentKey = rsa.doFinal(wrapped);
        try {
            if (contentKey.length != 32) throw new InvalidKeyException("Invalid content key.");
            Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
            aes.init(Cipher.DECRYPT_MODE, new SecretKeySpec(contentKey, "AES"), new GCMParameterSpec(128, nonce));
            aes.updateAAD(AAD);
            return aes.doFinal(encrypted);
        } finally { Arrays.fill(contentKey, (byte)0); }
    }
}
