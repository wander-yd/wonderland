import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.util.Base64;
import java.util.Collections;
import java.util.Enumeration;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/**
 * java -cp apksig.jar Sign.java <zip with key/wonderland.p12 and key/password.txt> <unsigned.apk> <signed.apk>
 * With "env" in place of the zip it takes both from SIGNING_KEY (the .p12 in base64) and SIGNING_PASSWORD, as
 * .github/workflows/release.yml does. The key and its password are only read into memory: nothing here writes them to disk or prints them. A phone takes an update only from the same key, so another key is refused here.
 */
public class Sign {
    static final String KEY = "03a54ef2c7d1aee228b3f1effcc99c18af6b2e3dc0f77dd04731f587536b4c4c";

    public static void main(String[] a) throws Exception {
        PrivateKey key;
        X509Certificate cert;
        byte[] p12;
        char[] word;
        if (a[0].equals("env")) {
            p12 = Base64.getMimeDecoder().decode(System.getenv("SIGNING_KEY"));
            word = System.getenv("SIGNING_PASSWORD").trim().toCharArray();
        } else try (ZipFile zip = new ZipFile(a[0])) {
            p12 = read(zip, "key/wonderland.p12");
            word = new String(read(zip, "key/password.txt"), StandardCharsets.UTF_8).trim().toCharArray();
        }
        KeyStore store = KeyStore.getInstance("PKCS12");
        store.load(new ByteArrayInputStream(p12), word);
        key = (PrivateKey) store.getKey("wonderland", word);
        cert = (X509Certificate) store.getCertificate("wonderland");
        if (!KEY.equals(print(cert))) throw new IllegalStateException("not the key of version 1.0");
        File in = new File(a[1]), out = new File(a[2]);
        new ApkSigner.Builder(Collections.singletonList(new ApkSigner.SignerConfig.Builder("wonderland", key, Collections.singletonList(cert)).build()))
                .setInputApk(in).setOutputApk(out).setMinSdkVersion(28)
                .setV1SigningEnabled(false).setV2SigningEnabled(true).setV3SigningEnabled(true).setV4SigningEnabled(false).build().sign();
        ApkVerifier.Result r = new ApkVerifier.Builder(out).setMinCheckedPlatformVersion(28).build().verify();
        if (!r.isVerified() || !KEY.equals(print(r.getSignerCertificates().get(0)))) throw new IllegalStateException("the signature does not hold: " + r.getErrors());
        System.out.println("signed with the key of version 1.0: " + out);
    }

    static byte[] read(ZipFile zip, String end) throws Exception {
        for (Enumeration<? extends ZipEntry> e = zip.entries(); e.hasMoreElements();) {
            ZipEntry f = e.nextElement();
            if (f.getName().endsWith(end)) try (InputStream s = zip.getInputStream(f)) { return s.readAllBytes(); }
        }
        throw new IllegalStateException("no " + end + " in the zip");
    }

    static String print(X509Certificate c) throws Exception {
        StringBuilder s = new StringBuilder();
        for (byte b : MessageDigest.getInstance("SHA-256").digest(c.getEncoded())) s.append(String.format("%02x", b));
        return s.toString();
    }
}
