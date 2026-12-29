# Offline sky observations

Unmodified observations from [VerseTime](https://github.com/dydrmr/VerseTime), dydrmr and contributors, retrieved 2026-12-22. The two CSV files in this directory are distributed under GNU GPL v3, with their license in LICENSE. They are their own editable source. Upstream credits the Murphy Exploration Group for collecting game data.

- [bodies.csv](https://github.com/dydrmr/VerseTime/blob/HEAD/data/bodies.csv)
- [locations.csv](https://github.com/dydrmr/VerseTime/blob/HEAD/data/locations.csv)

MERIDIAN estimates mean solar time offline. Updates to game maps or reference angles can move sunrise and sunset. The body reference meridian is identified separately. No online requests are required.

## Nyx I supplement for 5.0

The two original VerseTime tables above are unchanged. The additional body
uses a sidereal period of 8,928 seconds, positive rotation and a prime meridian
at 117.37874734° at 2020-01-01T00:00:00Z. The vector to the star determines
its longitude, 149.6073357°. Local mean noon faces the star.
[sc-nav measurements](https://github.com/ByteCollectiveIO/sc-nav/commit/f81aa165651754913d9d855aaade4d018f818f19)
confirm the period across two shards. The [body record](https://github.com/ByteCollectiveIO/sc-nav/blob/fd11cf1a7eefeb7e392bff60369349c07aea9661/poi/containers.json)
documents the centre and rotation offset. The [independent check](https://github.com/bshehram/starcitizen-moza-hotas/blob/d0e32ca7a2f015b99c736d1c44082376d3c0c532/dashboard/reference/daylight.hand.json)
for build 13486822 uses a start angle within 0.11°.

Each row of nyx-i.json contains a site name and east longitude in degrees.
Derived from [locations.json](https://github.com/bshehram/starcitizen-moza-hotas/blob/d0e32ca7a2f015b99c736d1c44082376d3c0c532/dashboard/reference/locations.json)
using atan2(y,x) in the body frame for named settlements and outposts, rounded
to five decimal places. Regions and ambiguous map labels are excluded. These
are estimates at site centres. Unidentified sites on this body use the prime
meridian, marked REF. A clear, level horizon is assumed for the solar phase.
A system alone, a jump target or Levski cannot establish a time.

### Site data licence

MIT License

Copyright (c) 2026 Basit Shehram

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

Files under scsdk/proto/, scsdk/fields.toml and scsdk/bridge/src/profile.rs are Cloud Imperium Games' or adapted from theirs, under the Star Citizen Developer Terms and Licence in scsdk/LICENSE-CIG.txt; the MIT licence does not cover them.

## Site lookup supplement (1.6.1 preview)

site-aliases.json uses rows [system, body, English name, candidate keys,
alternate labels, project Chinese aliases]. Join by exact body and site.
Full record names, object-container keys, embedded GUIDs and alternative
Onyx Facility labels use the same MIT-licensed source credited above,
[locations.json build 13486822](https://github.com/bshehram/starcitizen-moza-hotas/blob/7d2ceae098a0abb53a6c5d79925627dd5cc95d2e/dashboard/reference/locations.json).
These are lookup candidates, not confirmed actor hierarchy IDs. Nyx I
record names include parenthesized labels. A prefab alone is ambiguous.
Map labels that already identify other sites are not reassigned.
Chinese variants are project translations and transliterations, not an
export from any localization pack. NT and TPF codes are kept as written.
No PTU-to-LIVE rename is asserted. Solar parameters are unchanged.
