# Playing Desynchronosis

## Choose the playing area

1. Choose **Host a game** and a game size. Size controls stop eligibility, questions and the hiding timer. The playing radius and station zones can be adjusted independently.
2. Tap a center on the map, enter latitude and longitude, search for a stop or choose **Nearest playing transit stop near me**. The GPS lookup runs on your phone. The chosen center is shared with the room.
3. Alternatively, select a Czech administrative boundary or tap corners to draw a border. Only stops inside the outline are eligible. The map clips station zones to that border. For a circular search, edge stops retain their full zones.
4. Choose a circle, square, diamond, hexagon or draw a custom outline containing the station dot. The grid extends the entered distance in each direction from the center. Use **Preview zone** to check an example. Official play uses circles, rounded to 400 m for small and medium or 800 m for large. Quick defaults to 250 m.

The investigation book has 58 questions for small games, 71 for medium and 80 for large. Small games have no Tentacles. Medium adds four and large adds another four. The thermometer options grow from two to three to four. Photo choices grow from six to fourteen to eighteen. Photo deadlines are 10, 10 and 20 minutes respectively.

## Game sheets and map settings

Map → Map settings → Keep the area between stops open is on by default and saved on this phone. The opening circle uses the board radius plus the hiding zone allowance so edge stations remain playable. Imported boards use the station centroid and farthest stop plus the allowance. Hatching follows answered spatial clues. Individual stop zones appear when fewer than 10 candidate stops or less than 10% of the original circle remains. The area estimate samples the board independently of zoom and uses extra samples near 10%. Turning the setting off shows station zones immediately. It never changes station eligibility or GPS rules.

Card choices, confirmations, destination selection, challenge entries, photo previews and stop imports use in-game sheets. Android still controls access to selected files and photos, permissions and the keyboard. Paste GTFS rows directly in the import sheet to skip the file browser.

## Search map

In Rulebook mode, **Map settings → Clues on this map** lists the answers the app can map, newest first. Turn off a clue to compare the remaining stops and hatching without it. This changes only your own map. New answers start enabled. **Use all**, a new turn or reopening the app restores all mapped clues. Photos, vetoes and answers the atlas cannot place remain on the clue board.

Hatching starts outside the union of eligible station zones. It narrows as spatial clues arrive. The selected hiding zone can overlap clear land even when the station itself is in the hatching. Zoom into a numbered group to see its stops. Expand opens a full-screen map. Fit stops centers remaining candidates and Hide pins clears markers and trails.

Rulebook Crew lets each team choose or remove an optional shared portrait. The app redraws it as a 96 px square JPEG. Only the last 64 explicitly shared seeker positions per team appear on the trail. Lines connect shared pins and do not represent actual journeys. Trails reset on capture. Portraits persist until removed or room expiry.

## Background location

Use precise location and allow notifications. Open the app as the hider when hiding begins or play resumes. A visible Android location service waits through travel, then sends fresh fixes during Rulebook search even on the lock screen. It checks the current role and turn every ten seconds. The Worker rejects fixes after capture, on rest or from another turn. Disconnecting or removing the task stops the service. After about 45 seconds without a successful check the service stops on its next check or location callback. Reopen the app to reconnect. Android power restrictions, force stop and poor coverage can interrupt updates.

Quick mode answers from a station. Seekers use foreground GPS for their map and question pins. No always-on location permission is requested.

Join and Host have separate screens. Choose rules, turns, map center and size from the new picker sheets. Open Crew to see teams, manage rest or disconnect. Android Back closes a sheet or returns from another tab to the map.

## Investigation book

During an active Rulebook search the hider app sends recent GPS fixes to the room over HTTPS. The Durable Object stores the latest fix separately and clears it on rest, relocation, capture or room expiry. No game response includes that fix. Seeker pins are shared. Answers can narrow down a location.

The hider can send a suggested answer early. At the deadline the server publishes a prepared answer even if the hider has disconnected. Normal rewards apply. A fix older than a minute cannot prepare a new answer. Without reliable evidence, the clock pauses at the deadline and a late answer earns no cards.

Grey hatching estimates excluded areas from released clues. Czech boards use approximate boundaries, landmarks and transit geometry. Coverage varies and street shading is limited to boards up to 10 km in radius. London and imported boards use GPS and station data only. Photos are never classified.

The extracted JSON database in assets/geo and assets/borders is available in the APK under [ODbL 1.0](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors via [Geofabrik](https://download.geofabrik.de/europe/czech-republic.html). Metro data comes from [Spojenka](https://www.spojenka.cz/jrdata). Rebuild with Python, osmium and shapely.

```
python build-borders.py
python make-atlas.py czech.osm.pbf
python make-lines.py gtfs.tmp
python tile-atlas.py
```

## Curse controls

Use the same app version on every team. Play cards in Rulebook mode from Deck. Open Map to see restrictions, countdowns and challenge actions. The room enforces discards, timed locks, random rolls and question eligibility. Crew rest pauses challenge timers. Dice results appear in the shared log.

- Jammed Door uses a named entrance and two server dice. Reuse its name until the cooldown expires. Gambler’s Feet supports optional foreground Android step detection where available. Endless Tumble requires a real die to travel 30 m.
- Hangman guesses are checked immediately against a private word. Seven misses start a ten-minute lock. Labyrinth uses a 12 × 12 grid. Begin the task, tap walls, then finish the card. Seekers trace a connected route from A to B.
- Start Bird Guide when filming begins and finish when the bird leaves the frame. Cairn records each placed layer. Five seconds must pass before adding another. Physical content and stability are player-observed.
- Use Share current pin on Map for proximity casts. Seeker pins are valid for 90 seconds. Hider distance comparisons run on the hider phone. Travel Agent uses a public destination coordinate, a 50 m check-in tolerance, duration and three photo submissions. It checks positions at check-in, each upload and completion, without continuous tracking.
- Challenge photos are re-encoded and shared with room members. Players are responsible for truthful evidence, prices, street conditions, physical objects, actual journeys and reporting penalties. The app cannot prevent boarding or verify photo subjects. No automated penalties for uncertain GPS or sensor readings.

## Rulebook mode

Select one device per team. The host chooses the board, game size and number of runs. Join before starting. The server shuffles teams and starts a 30, 60 or 180 minute hiding period. Each team starts with an empty hand. Stay within 400 m of the chosen station in small or medium games and 800 m in large games. The app checks in within 150 m of the nearest station with accuracy of 60 m or better. The hider can change stations until the deadline. The search begins once the deadline passes and the hider has selected a station.

The Map tab contains the investigation book. All 80 questions are available across the three sizes. A repeat adds a separate reward batch. Matching and measuring draw three and keep one. Radar and thermometer draw two and keep one. Tentacles draw four and keep two. Photos draw and keep one. The hand starts with six spaces. The clock pauses for overdue replies without a prepared answer and late answers earn no cards. A thermometer starts its response window on arrival. The host can pause for rest in Crew. The hider confirms end game when seekers are in the zone and off transit. Confirm capture after visual identification within 1.5 m. The highest single run wins.

The 100-card pile contains 55 time bonuses, 21 power-ups and 24 curses. Blank cards are excluded. Time is scored from the final hand. Card descriptions are editable in app/src/main/assets/play.mjs and pack.mjs. The source images supply symbols. Card text and guide measurements use rounded metric units. The investigation book uses 400 m, 800 m, 1.6 km, 5 km, 8 km, 16 km, 40 km, 80 km and 160 km radar choices plus custom metres.

Rulebook questions share seeker pins with the room. Submitted photos are re-encoded as JPEGs and kept on the Worker until room expiry. Rulebook rooms expire after seven days. The physical challenges, movement restrictions, precise end-game entry, spatial answers and penalties rely on honest players. Use chat for any additional coordination. There is no continuous seeker tracker or automatic hard stop. The hider confirms physical casting conditions. The server handles card costs, bonus points, repeat pricing, draw queues, active blocks and turn timing.

## Quick mode • original short game

1. Select a Czech city or search by town or stop. Alternatively use the London practice board or import a transit agency's extracted GTFS stops.txt. Use a curated file for your game area. Stations take priority over their child platforms. All eligible stops are shared. Imports accept files up to 15 MB. The serialized room creation request must fit in 16 MB.
2. Share the ten-character room code with 1–7 friends. Everyone must join before the host starts. Play in join order. Disconnect forgets your seat. Reopening the app normally restores it.
3. The hider travels while everyone waits. Lock within 150 m of the nearest stop with GPS accuracy of 60 m or better. Stay in the selected zone (250 m by default) in publicly accessible places. The app warns of drift while visible. Use agreed boundaries and resolve GPS inaccuracies together.
4. Seekers travel together. Ask from a stop. For hotter / colder mark a starting stop and move to another at least 300 m away. A distance change under 75 m counts as level. Clues use stop centers. Name parity compares even or odd string lengths. Gray hatching estimates excluded areas on a grid. Green stops satisfy every clue including name parity.
5. The hider can answer early. After 60 seconds the room releases the answer even if the hider is offline. Clients refresh every four seconds. The usual cooldown is 30 seconds. Each round allows 30 clues.
6. Start with two cards. Keep one of three after hotter / colder or 500 m checks, one of two otherwise. The next answer replaces unused choices. The guide under Deck explains each card. Only Express can be played during a request. Rush hour burns the last remaining card in hand order after removing itself. Each round starts with a fresh 41-card pile that refills on exhaustion.
7. When found in person the hider confirms capture. Longest search plus banked seconds wins after everyone hides once.

## Czech maps and card odds

The bundled [Spojenka national GTFS](https://www.spojenka.cz/jrdata) snapshot contains 38,526 geolocated stop groups. Small includes every indexed group within 3 km. Medium includes rail, metro, tram and stops with three or more bus or trolleybus route IDs within 10 km. Large includes rail, metro and hubs with eight or more bus or trolleybus route IDs within 50 km. These are game thresholds. These default radii are editable. A larger stop count never shrinks the radius. Missing coordinates and replacement-only services are excluded. The bounding box can include cross-border services. This snapshot does not indicate current service. Refresh with python czech.py path/to/feed.zip before building.

Swipe the hand or offer to compare cards. The compact guide lists first-draw probabilities. The server draws uniformly from remaining copies. The Quick mode 41-card starting pile has 17 time bonuses, 9 powers and 15 curses. Odds change after every draw.
