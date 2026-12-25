package org.nyayasaathi.prototype.solod0;

import java.net.URI;

/** Exact temporary-demo endpoint policy; no wildcard navigation or TLS bypass. */
final class StationDemoEndpoint {
    private StationDemoEndpoint() { }
    static String remoteOrigin(String value) {
        if (value == null || value.length() > 512 || !value.equals(value.trim())) return null;
        try {
            URI uri = new URI(value);
            if (!"https".equals(uri.getScheme()) || uri.getHost() == null
                || !uri.getHost().matches("[a-z0-9]+(?:-[a-z0-9]+)*\\.trycloudflare\\.com")
                || uri.getRawUserInfo() != null || uri.getRawQuery() != null
                || (uri.getPort() != -1 && uri.getPort() != 443)
                || !("".equals(uri.getRawPath()) || "/".equals(uri.getRawPath()))
                || uri.getRawFragment() == null || !uri.getRawFragment().matches("join=[A-Za-z0-9_-]{43}")) return null;
            return "https://" + uri.getHost();
        } catch (Exception rejected) { return null; }
    }
}
