// Andong: simplified and quantized raster heights and surface water.
// Mapzen (AWS Terrain Tiles) & ESA WorldCover 2021 v200 (CC BY 4.0).
// OSM geometry via OpenFreeMap and OpenMapTiles, ODbL 1.0. https://www.openstreetmap.org/copyright
import b0 from './tiles-0.js';
import b1 from './tiles-1.js';
import b2 from './tiles-2.js';
import b3 from './tiles-3.js';
import b4 from './tiles-4.js';
import b5 from './tiles-5.js';
import b6 from './tiles-6.js';
import b7 from './tiles-7.js';
import b8 from './tiles-8.js';
import b9 from './tiles-9.js';
const raw=[b0,b1,b2,b3,b4,b5,b6,b7,b8,b9].join('');
export const relief={"credits":["Terrain Tiles by Mapzen, via AWS Open Data. https://registry.opendata.aws/terrain-tiles/","ESA WorldCover 2021 v200, CC BY 4.0. https://esa-worldcover.org/"],"detail":{"w":480,"h":420,"west":128.435,"south":36.455,"east":128.91,"north":36.79,"data":null},"region":{"w":300,"h":264,"west":126.84,"south":36.24,"east":129.04,"north":37.76,"data":null}};
relief.detail.data=raw.slice(0,92028);
relief.region.data=raw.slice(92028,139508);
export const roads64=raw.slice(139508,199768);
export const fine64=raw.slice(199768,279364);
