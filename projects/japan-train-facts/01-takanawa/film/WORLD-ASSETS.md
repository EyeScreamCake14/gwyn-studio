# World assets

Downloaded files are not committed. Each one is recorded in `assets/timing.json` (`world.assets`) with its source, licence, author and SHA-256, and `npm run check` fails if a file is missing or changed.

Re-fetch from this folder:

```bash
export NODE_USE_ENV_PROXY=1
W=../../../../.claude/skills/clyde/scripts/world.mjs
node $W fetch . hdri kloofendal_38d_partly_cloudy_puresky --res 2k
node $W fetch . surface japanese_stone_wall --res 1k
node $W fetch . surface damp_beach_sand --res 1k
node $W fetch . surface grass_ground --res 1k
node $W fetch . surface wood_planks_grey --res 1k
node $W fetch . surface gravel_stones --res 1k
node $W fetch . surface grey_roof_tiles --res 1k
node $W fetch . surface clay_plaster --res 1k
node $W fetch . surface japanese_wooden_wall --res 1k
node $W fetch . surface dirt --res 1k
node $W fetch . surface excavated_soil_wall --res 1k
node $W fetch . surface brown_mud_02 --res 1k
node $W fetch . surface concrete_wall_009 --res 1k
node $W fetch . surface corrugated_iron_03 --res 1k
node $W fetch . surface asphalt_02 --res 1k
node $W fetch . surface exterior_wall_cladding_03 --res 1k
node $W fetch . surface mossy_stone_wall --res 1k
node $W fetch . model modular_wooden_pier --res 1k
node $W fetch . model coast_rocks_05 --res 1k
node $W fetch . model rock_moss_set_01 --res 1k
node $W fetch . model grass_medium_01 --res 1k
node $W fetch . model shrub_02 --res 1k
node $W fetch . model concrete_road_barrier_02 --res 1k
node $W fetch . model modular_chainlink_fence --res 1k
```

The four ambientCG facades (CC0) were added with `world.mjs add` from the 1K-JPG downloads:

- facade001: https://ambientcg.com/view?id=Facade001
- facade005: https://ambientcg.com/view?id=Facade005
- facade006: https://ambientcg.com/view?id=Facade006
- facade021a: https://ambientcg.com/view?id=Facade021A
