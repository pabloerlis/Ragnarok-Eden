package com.pabloerlis.ragnarokeden;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.Arrays;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;

/** Device-local Keystore wrapping; preferences never contain the raw private key. */
final class VisualKeyVault {
    private static final String ALIAS = "eden.visual.key.wrap.v1";
    private final SharedPreferences prefs;
    VisualKeyVault(Context context) {
        prefs = context.getSharedPreferences("eden_visual_key", Context.MODE_PRIVATE);
    }
    boolean exists() { return prefs.contains("wrapped") && prefs.contains("iv"); }
    private SecretKey wrappingKey(boolean create) throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (!ks.containsAlias(ALIAS)) {
            if (!create) throw new KeyStoreException("Device wrapping key missing.");
            KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            kg.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
            kg.generateKey();
        }
        return (SecretKey) ks.getKey(ALIAS, null);
    }
    synchronized void save(PrivateKey key) throws Exception {
        byte[] der = key.getEncoded();
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, wrappingKey(true));
            byte[] encrypted = cipher.doFinal(der);
            if (!prefs.edit().putString("wrapped", enc(encrypted)).putString("iv", enc(cipher.getIV())).commit())
                throw new java.io.IOException("Could not save private key.");
        } finally { Arrays.fill(der, (byte)0); }
    }
    synchronized PrivateKey read() throws Exception {
        if (!exists()) return null;
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, wrappingKey(false), new GCMParameterSpec(128, dec(prefs.getString("iv", ""))));
        byte[] der = cipher.doFinal(dec(prefs.getString("wrapped", "")));
        try { return VisualCrypto.parsePrivate(der); }
        finally { Arrays.fill(der, (byte)0); }
    }
    synchronized void clear() throws Exception {
        if (!prefs.edit().clear().commit()) throw new java.io.IOException("Could not remove key.");
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore"); ks.load(null); ks.deleteEntry(ALIAS);
    }
    static String enc(byte[] bytes) { return Base64.encodeToString(bytes, Base64.NO_WRAP); }
    static byte[] dec(String text) { return Base64.decode(text, Base64.NO_WRAP); }
    static byte[] privatePem(PrivateKey key) {
        byte[] der = key.getEncoded();
        try { return ("-----BEGIN PRIVATE KEY-----\n" + enc(der) + "\n-----END PRIVATE KEY-----\n").getBytes(StandardCharsets.US_ASCII); }
        finally { Arrays.fill(der, (byte)0); }
    }
    static PrivateKey parsePem(byte[] bytes) throws Exception {
        String pem = new String(bytes, StandardCharsets.US_ASCII).trim();
        if (!pem.startsWith("-----BEGIN PRIVATE KEY-----") || !pem.endsWith("-----END PRIVATE KEY-----"))
            throw new InvalidKeyException("Expected a private key TXT (RSA-3072 PKCS#8).");
        String body = pem.substring(27, pem.length()-25).replaceAll("\\s+", "");
        if (!body.matches("[A-Za-z0-9+/]+={0,2}")) throw new InvalidKeyException("Invalid key.");
        byte[] der = dec(body);
        try { return VisualCrypto.parsePrivate(der); }
        finally { Arrays.fill(der, (byte)0); }
    }
    static String publicPem(PrivateKey key) throws Exception {
        return "-----BEGIN PUBLIC KEY-----\n" + enc(VisualCrypto.publicFrom(key).getEncoded()) + "\n-----END PUBLIC KEY-----\n";
    }
}
