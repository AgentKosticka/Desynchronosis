# Hosting and data

Each room uses one SQLite-backed Durable Object. Quick rooms expire after 24 hours. Chat retains the latest 40 entries. The service receives public stop lists, selected stop indices, chat, player names and session keys. The hider's selected stop is private to the server and hider. Clues can identify it through deduction. Rulebook hider GPS handling is described in the [playing guide](playing.md). OpenStreetMap receives requests for viewed tiles. No background seeker tracking, transit vehicle detection, account recovery, or spoof protection. This public endpoint has no dedicated abuse throttling. Monitor Worker usage before wider distribution.

## Design references

The [Lifack guide](https://www.lifack.ch/docs/quick_start_guide/), [map planning](https://www.lifack.ch/docs/setting_up_your_map/), [seeking](https://www.lifack.ch/docs/seeking/), [hiding](https://www.lifack.ch/docs/hiding/) and [card overview](https://www.lifack.ch/cards/) informed the design. Rulebook mode adapts the supplied saved rulebook, investigation book, card files and Nebula store visual references. Quick mode retains the original short deck.

[GTFS stops](https://gtfs.org/documentation/schedule/reference/#stopstxt) · [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/) · [Durable Object alarms](https://developers.cloudflare.com/durable-objects/api/alarms/)
