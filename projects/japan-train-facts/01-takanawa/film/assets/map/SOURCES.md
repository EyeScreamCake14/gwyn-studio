# Map data: Tamachi to Shinagawa (story 01, "The Railway on the Sea")

Built 2026-12-22 for the locked top-down map shots (`map-shorelines`, `map-landholders`, `map-gate-closes`, `map-line-offshore`, `okuma-card`, `map-reclamation`).
Map box: 35.618-35.650 N, 139.730-139.752 E. The embankment's north end lies 11 m east of this box (139.75212 E), so widen the frame to about 139.7525 E if the end must show.

All files are GeoJSON (RFC 7946), WGS84, longitude then latitude. Coordinates are rounded to 1e-6 degrees.
Scene axes: +x east, -z north. Local metres from 35.635 N, 139.745 E: `x = (lon - 139.745) * 90480`, `z = -(lat - 35.635) * 110950`. The error of this flat projection is under 0.1 % over the map.

## Files

| File | Contents | Source | Licence |
|---|---|---|---|
| `rail.geojson` | Present-day rail centrelines, clipped to the box. `line` = Tokaido Shinkansen, Keikyu Main Line, JR Yamanote Line, JR Keihin-Tohoku Line, JR Tokaido Line, JR Yokosuka Line, Rinkai Line, monorail, yard/siding or other. `tunnel=yes` marks underground track. | OpenStreetMap | ODbL 1.0 |
| `stations.geojson` | Tamachi, Takanawa Gateway and Shinagawa: station nodes, station buildings (Takanawa Gateway footprint = OSM way 781446220), surface platforms, plus one derived `station_area_hull` per station | OpenStreetMap | ODbL 1.0 |
| `water.geojson` | Present-day canals of Shibaura and Konan, ponds, Meguro and Furukawa river lines, Keihin Canal | OpenStreetMap | ODbL 1.0 |
| `roads.geojson` | National Route 15 (Daiichi Keihin) carriageways and one derived centreline | OpenStreetMap | ODbL 1.0 |
| `buildings.geojson` | Optional context: Takanawa Gateway City towers and sites, other tall buildings (query box 35.630-35.644 N, 139.737-139.745 E only) | OpenStreetMap | ODbL 1.0 |
| `shoreline-1878.geojson` | `shore_1880s_gsi` (main old-shore line), `shore_1878_agency` (check trace of the 1878 map), `sea_1880s_gsi` (old water polygon for the fill) | GSI; Agency for Cultural Affairs | GSI terms; MEXT site terms |
| `embankment.geojson` | `embankment_1872_centreline` (2.7 km over the sea), `approach_to_shinagawa_station_1872`, `no7_bridge_section`, `no7_bridge`, `park_adjacent_section`, `shinagawa_station_1872`, `embankment_north_end`, `signal_base_site`, `embankment_strip_gsi_1880s` | Our own geometry, placed from Minato City/JR East, GSI and the text sources below | see below |

Every feature in the old-map files carries `source`, `license`, `method` and `confidence` properties.

## Required attribution

Show this in the film credits or description, and on screen where the map appears if there is room:

> Map data (c) OpenStreetMap contributors, ODbL (openstreetmap.org/copyright).
> 1880s shoreline: 出典：国土地理院（地理院タイル「明治期の低湿地」）を加工して作成.
> 1878 shoreline check: 文化庁「ぶんかる」図1（明治11年の古地図）を加工して作成.
> Embankment position after the Minato City Board of Education / JR East excavation plan (2022).

ODbL notes: the map frames in the film are a Produced Work, which needs the OSM credit. These `.geojson` files are a Derivative Database. If they are ever published, they must be released under ODbL.

## 1. OpenStreetMap (present day)

- Fetched 2026-12-22 through the Overpass API mirror `https://maps.mail.ru/osm/tools/overpass/api/interpreter`. The main `overpass-api.de` endpoint reset every connection from this environment. OSM base timestamp: 2026-12-22T09:51:34Z (rail). A generic User-Agent was sent with no personal details.
- Queries, with bbox `35.618,139.730,35.650,139.752` unless noted:
  - `way[railway~"^(rail|light_rail|monorail|construction|disused|abandoned)$"]`. Only rail, construction and monorail were kept. Line names come from the route relations `rel(bw)[route~"train|railway|tracks"]` (`out body`). Relations used: 5263977 Tokaido Shinkansen, 9498744 Keikyu Main Line, 5376382 Yamanote Line, 9283014 Keihin-Tohoku Line, 12014184/12014185 JR East Tokaido Line, 18815741/15094615 Yokosuka Line, 5426443 Yamanote Freight Line, 5426444 Hinkaku Line, 9282834 Rinkai Line.
  - `nwr[railway=station]`, `nwr[public_transport=station]`, `way/rel[railway=platform]`, `way[public_transport=platform]`, `nwr[building=train_station]`, plus relation 2106999 (Shinagawa station building). Underground subway platforms were dropped.
  - `nwr[natural=water]`, `way[waterway~canal|river|riverbank|dock]`, `nwr[natural=bay]`, `nwr[landuse~basin|reservoir]`, plus the multipolygons 15635212 (京浜運河) and 5726955. `way[natural=coastline]` in 35.610-35.658 N, 139.725-139.775 E found no coastline inside the map box, because Tokyo Bay proper lies east of 139.752 E. Inside the box, today's open water is the canal network.
  - `way[highway][ref=15]`.
- Processing: clipped to the box, then simplified by about 1 m (1.2e-5 degrees). The derived Route 15 centreline is the midline between the two one-way carriageways, sampled every 10 m.
- East strip, added after the frame review: the map frame reaches about 139.760 E on its right edge, past the main box, so canals, rail and Route 15 stopped on a straight line. One more query through the same mirror on 2026-12-22, bbox `35.612,139.749,35.656,139.760`, for the same water, rail and `ref=15` road filters, with a generic User-Agent. Raw response: `osm-east-strip-2026-12-22.json`. `tools/extend_osm_strip.py` clips it to scene x 600-1150 and writes the separate keys `waterEast`, `railsEast` and `route15East` into `src/map-data.js`. Same source and licence: OpenStreetMap, ODbL 1.0.
- Route 15 follows the Edo-period Tokaido, the main road along the shore: 「現在の第一京浜国道は、江戸時代、東海道として知られており海岸線を通る主要幹線道でした」 (Minato City Board of Education leaflet, 2022-02-20, below).

## 2. Old shoreline (1870s-1880s)

### Main line: GSI "明治期の低湿地" (Meiji-period lowland) tiles

- Tiles: `https://cyberjapandata.gsi.go.jp/xyz/swale/16/{x}/{y}.png` with x 58203-58211 and y 25812-25822. That is 93 tiles, plus 6 empty tiles that returned 404 (no lowland). Tile list: https://maps.gsi.go.jp/development/ichiran.html (layer `swale`, zoom 10-16).
- Source map and period: for Kanto, GSI made this data from 第一軍管地方2万分1迅速測図原図 (1:20,000 rapid survey maps of Meiji 13-19, i.e. 1880-1886): https://www.gsi.go.jp/bousaichiri/lc_meiji.html. The exact survey year of this sheet was not checked. Read the line as "1880s".
- Terms: 国土地理院コンテンツ利用規約 (https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html). It is based on 公共データ利用規約 PDL1.0, which is compatible with CC BY 4.0. GSI's tile list puts `swale` among the tiles that need source attribution only (出典の明示のみで利用可能). Adapted use must say it was adapted and must not look like GSI's own product. Credit: 「出典：国土地理院（地理院タイル「明治期の低湿地」）を加工して作成」.
- Method:
  1. The colours 河川・湖沼・海面 (147,200,254) and 干潟・砂浜 (209,234,255) were classed as water. Kept: the water body joined to the bay, plus the inner channel between the shore and the railway strip.
  2. Gaps of 12 px or less (the railway strip) were closed, and the landward edge was traced.
  3. The edge was clipped to the box. River banks and a small canal spur at the NE corner were dropped. A backtrack where the inner channel ends at Shinagawa was removed.
  4. The line was simplified to about 3 m. The tiles are 1.94 m per pixel.
- Accuracy: GSI warns of possibly large position errors, because the source maps predate the triangulation network. Checks run here:
  - The railway strip in this data lies within median 6.8 m (max 13.7 m) of the embankment centre placed from the Minato/JR East excavation plan.
  - The shore runs just east of Route 15, as Minato describes.
  - From Takanawa Okido southward, the independent 1878 trace agrees with it within median 17 m.
- North of about 35.642 N (Tamachi and Shiba), this sheet shows no water between the land and the railway. The old shore there is the seaward face of the railway line itself. Minato's own 1872 schematic and the 1878 map agree that the line hugged the shore there.

### Check trace: the 1878 map in the Agency for Cultural Affairs article

- Image: 図1「明治11年の古地図」 (400x508 px) in 文化庁広報誌ぶんかる, https://www.bunka.go.jp/prmagazine/rensai/news/news_003.html. It is the same base map as 内務省地理局「実測東京全図」明治11年(1878) (Minato leaflet; copy held by 港区教育委員会). The 1878 map itself is public domain by age.
- Terms: the Agency site's content falls under 文部科学省ウェブサイト利用規約 (https://www.mext.go.jp/b_menu/1351168.htm, last revised 2026-11-25). Under these terms anyone may copy and adapt the content, including for commercial use, if they give the source and state any adaptation. Third-party rights are excepted. The terms are PDL1.0-based and compatible with CC BY 4.0. We kept only coordinates and do not reproduce the image.
- Method:
  1. The land/water edge was read by eye at 46 points, on contrast-enhanced, gridded enlargements (the image is 12 m per pixel).
  2. An affine fit to 5 OSM control points georeferenced the points: Takanawa Okido site, Sengakuji, Daiba No.3, Daiba No.6, and the Gotenyama-shita battery site (Shinagawa Daiba school). RMS about 40 m, max residual 50 m.
- Agreement with the GSI line: median 17 m (max 92 m) south of Takanawa Okido. Median 68 m (max 155 m) in the Tamachi/Shiba part, where no control point is near.

### Caption warning

The shot list caption "Shore on an 1878 map" fits only `shore_1878_agency`. If the map draws `shore_1880s_gsi` (recommended: clear licence, better georeference), caption it "Shore in the 1880s" or "Shore on an 1880s survey map". The two lines differ by about 20 m through Takanawa, which is invisible at phone size, but the caption must name the source actually drawn.

### Sources looked at but not used

- NARO 歴史的農業環境閲覧システム (HABS: 迅速測図 and 五千分一東京図測量原図, the 1883-84 Tokyo 1:5000 survey): https://habs.rad.naro.go.jp/ returned 403 from this environment, so its terms and tiles were not verified. A NARO researcher's slides say CC BY 2.1 JP. This is the best upgrade for a sharper 1880s shore if it can be reached and the licence confirmed.
- 實測東京全圖 (1878) scans at NDL, TOKYO Archive, the National Archives of Japan and UC Berkeley: not reached or not read (403, empty, or no rights statement seen).
- Wikimedia Commons: the API was rate-limited (429).
- GSI 旧版地図 (old topographic sheets): these need an application, so they were not used.

## 3. Embankment alignment and the No. 7 bridge

- Extent of the remains: Minato City Board of Education & JR East, 「高輪築堤跡」発掘現場見学会 説明資料 (2022-02-20), 図1「現地保存・移築保存および記録保存の範囲」 (港区教育委員会作成, base 地理院地図). https://www.minato-rekishi.com/pdf/tikutei_20220220.pdf
  - Rights: the leaflet says 「資料の無断転載を禁じます」. It was used only to measure where the excavated sections lie. The figure is not reproduced and must not be traced as artwork. Our lines are our own geometry.
  - Georeference: a similarity transform fitted to 4 side-road junctions on Route 15 found in OSM. These are the new 2nd east-west road, the 泉岳寺 intersection (補助第332号線), the road south of Takanawa Gateway station, and Ring Road No.4. Scale 0.80 m/px. Residuals 3-6 m; leave-one-out 8-11 m.
  - Read off the figure:
    - The embankment band runs under Takanawa Gateway City blocks 1-6, between Route 15 and the present tracks.
    - The No. 7 bridge kept section (green, 第7橋梁) lies in block 3 and is 81 m long.
    - The block 2 park-adjacent section is 40 m long.
    - Together these give 121 m, matching the leaflet's 「指定範囲は延長約120メートル」. This is an independent check on the scale.
    - The Agency's 1878 figure marks the same two sites (追加指定地). Its park mark georeferences to within 2 m of ours, and its No. 7 mark to within about 80 m (that map's error).
- Length and end points:
  - Minato flyer: 「本芝から高輪海岸を経て品川停車場に至るまでの約2.7km」. https://www.minato-rekishi.com/pdf/tikutei_04.pdf
  - Waseda: 「現在の田町駅の北から旧品川停車場までの約2.7㎞」. https://www.waseda.jp/inst/weekly/?p=106178
  - Agency: 約2.7km.
  - Minato leaflet: 「初代 品川停車場（現 八ッ山橋付近）」.
- Construction of `embankment_1872_centreline`:
  1. 35.6316-35.6423 N: centre of the excavated band from Minato fig. 1. Confidence high, +/-10-15 m.
  2. South of that, to 35.6279 N: centreline of the railway strip in the GSI 1880s data, where the strip meets the Shinagawa shore. Confidence medium, +/-30 m. Where both sources exist, they agree within median 6.8 m.
  3. North of 35.6423 N: the GSI shore edge offset 9 m landward (half the Agency's 17.5 m width). Confidence low, +/-50 m.
  4. North end: 2.7 km along the line from the Shinagawa shore contact. It lands at 35.64729 N, 139.75212 E, in Honshiba, 196 m east of Honshiba Park (本芝公園) and 436 m north-east of Tamachi Station. This matches both 「本芝から」 and "north of today's Tamachi Station". Ends +/-150 m.
  5. `approach_to_shinagawa_station_1872`: about 311 m on land in the 1880s data, from the shore contact to `shinagawa_station_1872`. That point (35.6251 N, 139.7386 E, +/-150 m) is just north of Yatsuyama Bridge. Draw it dashed, or as part of the line.
- `no7_bridge`: the midpoint of the 81 m kept section at 35.63790 N, 139.74061 E. The bridge gap is somewhere inside that section; its exact place in it is not given (+/-40 m along the line). It is on the west side of block 3, which lies north of Takanawa Gateway station and east of the 泉岳寺 intersection.
- Do not show the October 2026 reburied stretches (about 50 m and about 110 m, blocks 5/6) as visible or on display. They are not drawn here. `signal_base_site` is context only.

## Not verified / open items

- The survey year of the GSI source sheet for this area (somewhere in 1880-1886).
- The exact position of the No. 7 bridge opening inside its kept section.
- The exact site of the first Shinagawa station, and the exact north end at Honshiba.
- GSI says Survey Act approval "may be required" for some uses of tiles that are basic survey results. `swale` is in the attribution-only group, so it should not need approval, but this was not confirmed for video use.
- The scripts used to build these files lived in a temporary scratch folder and were not kept in the project. The method above is enough to rebuild the files.
