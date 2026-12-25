package org.nyayasaathi.prototype.solod0;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.WindowManager;
import java.io.ByteArrayInputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Isolated local/temporary HTTPS demonstration. No incident-vault bridge. */
public final class StationSupportDemoActivity extends Activity {
    private static final int MICROPHONE = 1901, CARD = 1902, AUDIO_FILE = 1903;
    private static final String ORIGIN = "http://localhost:8787";
    private WebView web;
    private PermissionRequest microphone;
    private ValueCallback<Uri[]> fileCallback;
    private byte[] pendingCard;
    private boolean external;
    private String pageOrigin = ORIGIN;

    @Override protected void onCreate(Bundle state) {
        LanguageController.apply(this); super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        landing();
    }

    private void landing() {
        JourneyUi ui = new JourneyUi(this);
        ui.text(R.string.station_demo_eyebrow, R.style.EyebrowText);
        ui.text(R.string.station_demo_title, R.style.ScreenTitle);
        ui.text(R.string.station_demo_intro, R.style.BodyText);
        ui.text(R.string.station_demo_connection, R.style.ContextText);
        ui.button(R.string.station_demo_open, true, v -> { pageOrigin = ORIGIN; openDemo(ORIGIN + "/" + (LanguageController.isHindi() ? "#hi" : "")); });
        ui.text(R.string.station_demo_remote_heading, R.style.SectionTitle);
        ui.text(R.string.station_demo_remote_explanation, R.style.ContextText);
        android.widget.EditText address = new android.widget.EditText(this);
        address.setHint(R.string.station_demo_remote_address);
        address.setContentDescription(getString(R.string.station_demo_remote_address));
        address.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);
        address.setSingleLine(false); address.setSaveEnabled(false);
        address.setImportantForAutofill(android.view.View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        address.setImeOptions(android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        address.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(512)});
        ui.add(address);
        android.widget.CheckBox consent = new android.widget.CheckBox(this);
        consent.setText(R.string.station_demo_remote_confirm); consent.setSaveEnabled(false); ui.add(consent);
        ui.button(R.string.station_demo_remote_open, true, v -> {
            String value = address.getText().toString().trim(), origin = StationDemoEndpoint.remoteOrigin(value);
            if (!consent.isChecked() || origin == null) {
                new android.app.AlertDialog.Builder(this).setMessage(R.string.station_demo_remote_invalid)
                    .setPositiveButton(android.R.string.ok, null).show(); return;
            }
            pageOrigin = origin; address.getText().clear();
            openDemo(value + (LanguageController.isHindi() ? "&hi" : ""));
        });
        ui.button(R.string.collab_back, false, v -> finish());
    }

    private boolean allowed(Uri uri) {
        if (uri == null || uri.getUserInfo() != null) return false;
        if (ORIGIN.equals(pageOrigin)) return "http".equals(uri.getScheme()) && "localhost".equals(uri.getHost()) && uri.getPort() == 8787;
        return "https".equals(uri.getScheme()) && (uri.getPort() == -1 || uri.getPort() == 443)
            && pageOrigin.equals("https://" + uri.getHost());
    }

    private boolean active() {
        return ForegroundAudioCaptureService.hasAnyActiveSession() || IncidentMediaReviewSession.hasAnyActiveSession()
            || IncidentMediaReviewSession.hasCameraHandoff();
    }

    private void openDemo(String startUrl) {
        if (active()) {
            new android.app.AlertDialog.Builder(this).setMessage(R.string.vault_unlock_active_capture)
                .setPositiveButton(android.R.string.ok, null).show(); return;
        }
        web = new WebView(this);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true); // Ciphertext-only IndexedDB outbox.
        settings.setAllowFileAccess(false); settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSaveFormData(false);
        web.setSaveEnabled(false);
        web.setImportantForAutofill(android.view.View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return !allowed(request.getUrl()); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (allowed(request.getUrl())) return null;
                return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onReceivedSslError(WebView view, android.webkit.SslErrorHandler handler, android.net.http.SslError error) { handler.cancel(); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(android.webkit.ConsoleMessage message) { return true; }
            @Override public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    if (!allowed(request.getOrigin()) || active() || microphone != null
                        || request.getResources().length != 1 || !PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(request.getResources()[0])) {
                        request.deny(); return;
                    }
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE}); return;
                    }
                    microphone = request; external = true;
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MICROPHONE);
                });
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest request) {
                runOnUiThread(() -> { if (microphone == request) { microphone = null; external = false; } });
            }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null || pendingCard != null) return false;
                fileCallback = callback; external = true;
                String[] accepted = params.getAcceptTypes();
                String type = accepted.length > 0 && accepted[0].contains("audio") ? "audio/*" : "text/plain";
                try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type), AUDIO_FILE); }
                catch (android.content.ActivityNotFoundException missing) { fileCallback.onReceiveValue(null); fileCallback = null; external = false; }
                return true;
            }
        });
        web.addJavascriptInterface(new RecoveryDestination(), "StationDemo");
        // WebView padding does not resize its document viewport. Inset its parent so
        // controls cannot sit underneath Android's system navigation area.
        android.widget.FrameLayout frame = new android.widget.FrameLayout(this);
        frame.addView(web, new android.widget.FrameLayout.LayoutParams(-1, -1));
        setContentView(frame);
        SystemBarInsets.apply(frame);
        web.loadUrl(startUrl);
    }

    private final class RecoveryDestination {
        @JavascriptInterface public void saveRecoveryCard(String text) {
            // A user-chosen document destination is the only bridge capability.
            runOnUiThread(() -> {
                if (web == null || !allowed(Uri.parse(web.getUrl())) || text == null || text.length() > 2048
                    || !text.matches("NS-STATION-DEMO1\\.[A-Za-z0-9_-]+") || pendingCard != null || fileCallback != null) {
                    cardResult(false); return;
                }
                try {
                    String encoded = text.substring("NS-STATION-DEMO1.".length());
                    org.json.JSONObject card = new org.json.JSONObject(new String(android.util.Base64.decode(encoded, android.util.Base64.URL_SAFE), StandardCharsets.UTF_8));
                    if (card.getInt("v") != 1 || !"recovery".equals(card.getString("role"))) throw new IllegalArgumentException();
                    pendingCard = text.getBytes(StandardCharsets.US_ASCII); external = true;
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("text/plain").putExtra(Intent.EXTRA_TITLE, "nyaya-station-demo-recovery.txt"), CARD);
                } catch (Exception rejected) { clearCard(); external = false; cardResult(false); }
            });
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code != MICROPHONE) return;
        external = false;
        if (microphone != null) {
            if (results.length == 1 && results[0] == PackageManager.PERMISSION_GRANTED && !active())
                microphone.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else microphone.deny();
            microphone = null;
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data); external = false;
        if (code == AUDIO_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[]{data.getData()} : null);
            fileCallback = null;
        }
        if (code == CARD) {
            boolean saved = false;
            if (result == RESULT_OK && pendingCard != null && data != null && data.getData() != null) {
                try (OutputStream output = getContentResolver().openOutputStream(data.getData(), "wt")) {
                    if (output == null) throw new java.io.IOException();
                    output.write(pendingCard); output.flush(); saved = true;
                } catch (Exception failure) { /* No recovery secret/path diagnostics. */ }
            }
            clearCard(); cardResult(saved);
        }
    }

    private void cardResult(boolean saved) {
        if (web != null) web.evaluateJavascript("window.dispatchEvent(new CustomEvent('station-card-saved',{detail:" + saved + "}))", null);
    }
    private void clearCard() { if (pendingCard != null) java.util.Arrays.fill(pendingCard, (byte)0); pendingCard = null; }
    private void closePage() {
        if (web == null) return;
        web.removeJavascriptInterface("StationDemo"); web.stopLoading(); web.loadUrl("about:blank");
        if (web.getParent() instanceof android.view.ViewGroup) ((android.view.ViewGroup)web.getParent()).removeView(web);
        web.clearHistory(); web.destroy(); web = null;
    }
    @Override protected void onPause() {
        super.onPause();
        if (!external) { closePage(); landing(); }
    }
    @Override protected void onDestroy() {
        if (microphone != null) microphone.deny();
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        clearCard(); closePage(); super.onDestroy();
    }
}
