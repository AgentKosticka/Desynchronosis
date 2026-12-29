# Desynchronosis

[![Android](https://github.com/AgentKosticka/Desynchronosis/actions/workflows/android.yml/badge.svg)](https://github.com/AgentKosticka/Desynchronosis/actions/workflows/android.yml)

A multiplayer transit hide-and-seek game inspired by Hide and Seek from *Jet Lag: The Game*. Play on Android 8 or later or [sideload the iPhone build](ios/README.md). One team hides near a transit stop. The other teams use questions to narrow down the map before the hider can build up time bonuses or play a curse.

**[Download the latest signed APK](https://github.com/AgentKosticka/Desynchronosis/releases/latest/download/Desynchronosis.apk)** · [All releases](https://github.com/AgentKosticka/Desynchronosis/releases) · [Playing guide](docs/playing.md)

## Compare clues on the map

Open **Map → Map settings → Clues on this map** during a Rulebook search. Switch off a clue to see which stops return, then tap **Use all** to restore the full set. Your choices stay on this phone and reset when the turn ends or you reopen the app. The clue board keeps every answer.

Matching and Measuring answers now narrow the search using nearby landmarks in the Czech atlas. Large circular zones stay visible in the detailed view, and the app reuses earlier calculations when another clue arrives.

## Screenshots

<p align="center">
  <a href="docs/screenshots/home.png"><img src="docs/screenshots/home.png" width="210" alt="Join or host a game under the red Prague tram illustration"></a>
  <a href="docs/screenshots/investigation.png"><img src="docs/screenshots/investigation.png" width="210" alt="Investigation book showing six question categories and card rewards"></a>
  <a href="docs/screenshots/prague.png"><img src="docs/screenshots/prague.png" width="210" alt="Simulated Prague search with three clues, hatched exclusions and 89 possible stops"></a>
</p>
<p align="center">
  <a href="docs/screenshots/clues.png"><img src="docs/screenshots/clues.png" width="210" alt="Clue board with the hider and three pinned answers"></a>
  <a href="docs/screenshots/dice.png"><img src="docs/screenshots/dice.png" width="210" alt="Selecting the result of a physical die roll during a curse challenge"></a>
  <a href="docs/screenshots/scores.png"><img src="docs/screenshots/scores.png" width="210" alt="Final standings ranked by each team's best hiding time"></a>
</p>

These Android screenshots show a simulated game. In the Prague replay, one thermometer and two radar questions narrow 189 stops to 89. Tap a note on the clue board to revisit its pin on the map. Select any screenshot above for the full-size view.

## Install and play

Download `Desynchronosis.apk` on your phone, open it and allow installation from that source if Android asks. Keep Android System WebView current.

**Upgrading from a debug build?** Finish your game first. Android requires a one-time uninstall because the new release certificate differs. This clears your saved seat and settings. Subsequent releases signed with the same key can update in place.

1. Use one phone per team. The host chooses Rulebook or Quick mode, a map center and a game size.
2. Share the ten-character room code. Wait for every team to join before starting.
3. The hider checks in near a station. Seekers ask questions on the Map tab. Hatching shows eliminated areas. Use Crew for breaks and Deck for cards.
4. In Rulebook mode, the best single hiding run wins.

The Czech transit snapshot and atlas are included. You can also import GTFS stops or try the London practice board. The game needs a network connection. Play only in safe, publicly accessible places.

## Privacy and hosting

The app uses a WebView, Android location services and one Cloudflare Durable Object per room. During Rulebook search the hider's phone sends private GPS fixes to the Worker, including while locked. The Worker returns clues without returning that GPS fix. Seekers share question pins. Shared photos and team portraits are visible in the room. Map tiles come from OpenStreetMap.

The release workflow builds the app only. Deploy the backend separately with `npx wrangler deploy` after authenticating to Cloudflare. For a different Worker hostname, update `game.mjs`, the policy in `index.html`, `HiderService.java` and `test.mjs`. See [hosting, privacy and references](docs/operations.md) and [atlas rebuild instructions](docs/playing.md).

## Build locally

Install Node.js 22, JDK 21, Android SDK 36 and Build Tools 36.0.0. Set `ANDROID_HOME` or configure `local.properties`. Run from the repository root.

```sh
npm ci
npm test
./gradlew :app:assembleDebug
```

On Windows use `.\gradlew.bat :app:assembleDebug`. Install `app/build/outputs/apk/debug/app-debug.apk` on a test device. The Gradle vendor task copies frontend dependencies from npm. The optional `npm run live` test opens a real temporary room on the configured Worker.

For the offline browser regression test, run `npx playwright-core install chromium` once and then `npm run test:map`. You can also set `CHROME_PATH` to an installed Chromium executable. The test uses local assets and simulated clues.

## Automated releases

[Android Actions](.github/workflows/android.yml) tests pull requests and produces an unsigned APK. Successful pushes to `main` and manual runs on `main` also sign and publish a release. Versions use `0.9.<run number>` and Android version codes use 1000 plus the workflow run number. Gaps are normal. Keep version codes increasing if you replace the workflow.

The signing job runs separately without checking out project code. The main-only `android-release` environment holds `ANDROID_KEYSTORE_BASE64` (PKCS12, alias `desynchronosis`) and `ANDROID_STORE_PASSWORD`. Maintain an independent secure backup of the original key and password. Never commit them. Review workflow changes before merging.

Each release includes a SHA-256 checksum. Download both files and run the following with Android Build Tools on your PATH.

```sh
sha256sum -c Desynchronosis.apk.sha256
apksigner verify --verbose --print-certs Desynchronosis.apk
```

The expected signing certificate SHA-256 fingerprint is `e2d183f6979e99035f184b94278fb9a424ef50344cb44202fbc1a67eb8c08c14`.

## Credits

An unofficial fan project based on supplied game materials. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0. Czech transit data via [Spojenka](https://www.spojenka.cz/jrdata). See the [source notes](docs/operations.md) before redistribution.
