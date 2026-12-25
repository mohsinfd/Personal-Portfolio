package org.nyayasaathi.prototype.solod0;

import android.app.Activity;
import android.os.Bundle;
import android.net.Uri;
import java.io.*;
import java.lang.reflect.*;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/** Separate emulator-only test identity; uses the actual shipped transport class. */
public final class StationTransportAndroidTest extends Activity {
    private static final String PASSWORD = "SYNTHETIC-interoperability-only-2026";
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        new Thread(() -> {
            String result;
            String stage = "assets";
            try {
                File folder = getExternalFilesDir(null);
                byte[] expected = read(getAssets().open("plain.json"));
                File source = new File(getCacheDir(), "synthetic.nsae");
                try (OutputStream out = new FileOutputStream(source)) { out.write(read(getAssets().open("web.nsae"))); }
                byte[] actual; stage = "actual-decryption";
                try (InputStream in = EncryptedIncidentPackage.openDecrypted(this, Uri.fromFile(source), PASSWORD.toCharArray())) { actual = read(in); }
                if (!Arrays.equals(expected, actual)) throw new Exception("WEB_TO_ANDROID_MISMATCH");
                stage = "actual-encryption";
                Method headerMethod = EncryptedIncidentPackage.class.getDeclaredMethod("createHeader"); headerMethod.setAccessible(true);
                Method keyMethod = EncryptedIncidentPackage.class.getDeclaredMethod("deriveKey", char[].class, byte[].class); keyMethod.setAccessible(true);
                byte[] header = (byte[])headerMethod.invoke(null);
                byte[] key = (byte[])keyMethod.invoke(null, PASSWORD.toCharArray(), header);
                Class<?> type = Class.forName(EncryptedIncidentPackage.class.getName() + "$RecordEncryptingOutputStream");
                Constructor<?> constructor = type.getDeclaredConstructor(OutputStream.class, byte[].class, byte[].class); constructor.setAccessible(true);
                try (OutputStream out = new FileOutputStream(new File(folder, "android.nsae"))) {
                    out.write(header);
                    OutputStream encrypted = (OutputStream)constructor.newInstance(out, header, key);
                    encrypted.write(expected);
                    Method finish = type.getDeclaredMethod("finish"); finish.setAccessible(true); finish.invoke(encrypted);
                    out.flush();
                } finally { Arrays.fill(key, (byte)0); }
                result = "PASS WEB_TO_ACTUAL_ANDROID_AND_ANDROID_FIXTURE bytes=" + actual.length;
            } catch (Exception failure) {
                StringWriter trace = new StringWriter(); failure.printStackTrace(new PrintWriter(trace));
                result = "FAIL " + stage + " " + trace;
            }
            try (OutputStream out = new FileOutputStream(new File(getExternalFilesDir(null), "result.txt"))) { out.write(result.getBytes(StandardCharsets.UTF_8)); }
            catch (Exception ignored) { }
            finish();
        }).start();
    }
    private static byte[] read(InputStream input) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream(); byte[] block = new byte[8192]; int n;
        while ((n = input.read(block)) != -1) out.write(block, 0, n);
        return out.toByteArray();
    }
}
