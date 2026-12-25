# Stay with me — local demonstration

One station visit, a chosen supporter, and a record recoverable after the original
page closes. English and Hindi. Fictional information only. Records stay on your
computer. Choose USB/local mode or a free temporary HTTPS connection.

## Free connection from other phones — v0.80

Use Windows x64, Node 22 and PowerShell 7. No account, payment card, bought domain
or USB connection is needed. Once, install the pinned official tunnel CLI:

```powershell
./sandbox/station-support/install-free-demo-tunnel.ps1
```

It downloads cloudflared 2026.10.7 from its official GitHub release and verifies
the recorded SHA-256. It installs no Windows service or startup task. Then run:

```powershell
./sandbox/station-support/start-free-demo.ps1
```

Open the generated `.local/station-free-demo/OPEN-OWNER-DEMO.html` file. Its
**Open owner demonstration** link works in Chrome, including another phone.
The file carries the private capability to create fictional demo visits. Do not
send this file as a supporter invitation. To use the Android app, copy that link
into **About, privacy & demo tools → Stay with me · demo → temporary link**,
confirm fictional use and open. Addresses are held in RAM, not preferences.

Create a visit, select disclosures, save its recovery card, then reveal the
separate supporter invitation. That invitation now opens on another internet-
connected device. The supporter explicitly chooses **I’m available**. Use the
same temporary address's **Recover my records** page and saved card for recovery.
Do not upload real names, recordings or incidents in this technical demonstration.

Keep the laptop awake, online and running the launcher. Ctrl+C ends remote
access and removes the start capability from the generated HTML. There is a
two-hour automatic stop. Restarting creates a new public address; old invitation
URLs stop working. Synthetic encrypted records remain for up to 24 hours. While
the new launcher is running, a saved recovery card can also be used at
http://localhost:8788/recover on this same laptop to read previously saved data.
Cards include their original address but never automatically navigate there.

Cloudflare carries the connection and can see request metadata and bearer
headers; selected notes/audio are encrypted first. This does not establish
Indian data residency or production privacy approval. This is remote access to
your laptop, not independent cloud storage or an always-available safety service.
The free tunnel is for testing and has no uptime guarantee. Official details:
https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/

## Run

Use Node 22 and PowerShell 7. No npm install or cloud account is needed.
From the extracted bundle or repository root:

```powershell
./sandbox/station-support/start-demo.ps1
```

Open http://localhost:8787 in Chrome. Keep the terminal running. For the Android
app, install the supplied 0.79 APK as an update, connect exactly one authorized
phone with USB debugging, then run this in a second PowerShell terminal:

```powershell
./sandbox/station-support/start-demo.ps1 -ConnectDevice
```

The script finds an installed `adb` or the repository's existing bundled SDK.
It does not install the APK, enable USB debugging, download tools or expose ports.
In the app: **About, privacy & demo tools → Stay with me · local demo → Open
connected demonstration**. Original offline app features remain available.

## Five-minute demonstration

1. Start a station visit using fictional names. Select exactly which fields to
   disclose. Both sharing boxes start off. Choose a check-in interval.
2. Save the recovery card to a separate trusted location. It grants read access
   to private notes and recordings. It is different from the supporter link.
3. Review the selected disclosure and reveal the supporter invitation. Open it
   in another browser profile/private window **on this computer**. Opening it
   does not acknowledge. Press **I'm available** on the supporter page.
4. Back on the owner's page, check in. Show the supporter status update. A
   missed check-in only says overdue; nothing determines harm or detention.
5. Optionally record a synthetic voice account or select a small synthetic audio
   file. Confirm **Saved to the demo computer**. Only completed transferred clips
   are recoverable. Microphone availability depends on the browser/device.
6. Close the original owner page. In a fresh browser profile on this computer,
   open **Recover my records**, select the saved card and open securely. Play
   or save the recovered recording there. Recovery has no editing controls.

To show a transfer interruption, disconnect the owner's browser from the network
with browser developer tools, select a synthetic audio file, then reconnect and
retry. The queued item is ciphertext; its exact object ID prevents a duplicate.
Keep the owner page open during this test. It holds the retry credentials in RAM.

## Actual limits

- In USB/local mode, `localhost` invitations work only on this computer or an
  explicitly USB-connected device. In free temporary mode, invitations reach
  another device while the laptop and tunnel run. No SMS,
  push notification, automatic escalation, lawyer matching or public cloud runs.
- Android saves the recovery card through the system document picker. Recover
  and download audio in desktop Chrome; native WebView audio download is not
  implemented. Leaving the Android page locks it; recovery is read-only.
- Recording is visible-screen audio, up to 60 seconds, split into independent
  approximately five-second clips with brief gaps. No rolling video upload.
- The computer stores encrypted synthetic objects and opaque session metadata in
  `.local/station-support` (USB/local) or `.local/station-free-demo/data` (free
  temporary mode). Capabilities and private decryption secrets are not
  stored there in plaintext. Recovery cards and explicit exports are sensitive
  plaintext capabilities/copies wherever the user chooses to save them.
- Sessions expire after 24 hours; this service purges them on requests/timers.
  No backup availability, tamper-proof time, court acceptance or power-loss
  durability is promised. Receipt means a local ciphertext write and hash check.
- If the recovery card and original RAM keys are lost, the service cannot restore
  access. Pending unuploaded clips are not recoverable from the computer. A
  supporter can retain material already viewed even after access is revoked.

Stop with Ctrl+C. Remove the USB tunnel with
`adb -s DEVICE_SERIAL reverse --remove tcp:8787`. Do not clear/uninstall the app
to reset this demo. Existing private incidents are not part of this service.

Durable hosting, real-data use, production crypto/privacy review, operational
response partners and physical-device acceptance remain separate release work.
