#!/usr/bin/env python3
"""Upgrade data/uncw.json terrain heights from Copernicus surface DEM to USGS 3DEP bare-earth DEM.

Uses the USGS 3DEP Elevation ImageServer (getSamples / exportImage, public domain, no API key).
If the service is unreachable or fails, leaves data/uncw.json untouched.
"""
import json, math, os, sys, urllib.parse, urllib.request

DATA_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'uncw.json')
LAT0, LON0 = 34.226722, -77.871966
KX = 111320.0 * math.cos(math.radians(LAT0))
KZ = 110574.0
USGS_SAMPLES = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/getSamples'
USGS_IDENTIFY = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/identify'


def inv(x, z):
    return (LAT0 - z / KZ, LON0 + x / KX)


def fetch_samples(points):
    geom = json.dumps({'points': [[lon, lat] for lat, lon in points], 'spatialReference': {'wkid': 4326}})
    params = urllib.parse.urlencode({
        'geometry': geom,
        'geometryType': 'esriGeometryMultipoint',
        'returnFirstValueOnly': 'true',
        'interpolation': 'RSP_BilinearInterpolation',
        'f': 'json',
    })
    req = urllib.request.Request(
        f'{USGS_SAMPLES}?{params}',
        headers={'User-Agent': 'chancellors-walk-uncw/1.0'}
    )
    with urllib.request.urlopen(req, timeout=15) as r:
        res = json.loads(r.read().decode('utf-8'))
    samples = res.get('samples') or []
    if len(samples) != len(points):
        return None
    out = []
    for s in samples:
        v = s.get('value')
        if v is None or str(v).lower() == 'nodata':
            return None
        out.append(float(v))
    return out


def main():
    with open(DATA_PATH, 'r', encoding='utf-8') as f:
        data = json.load(f)

    t = data['terrain']
    nx, nz, x0, z0, dx, dz = t['nx'], t['nz'], t['x0'], t['z0'], t['dx'], t['dz']
    coords = []
    for j in range(nz):
        for i in range(nx):
            coords.append(inv(x0 + i * dx, z0 + j * dz))

    # Batch in chunks of 100 points to stay well within URL length limits
    heights = []
    try:
        for k in range(0, len(coords), 100):
            batch = fetch_samples(coords[k:k + 100])
            if batch is None:
                print('USGS 3DEP returned incomplete samples; keeping existing terrain.')
                return 0
            heights.extend(batch)
        # Sample origin (0, 0) to re-zero y = 0 at Chancellor's Walk
        origin = fetch_samples([(LAT0, LON0)])
        h0 = origin[0] if origin else sum(heights) / len(heights)
    except Exception as e:
        print(f'USGS 3DEP unavailable ({e}); keeping existing terrain.')
        return 0

    t['h'] = [round(v - h0, 2) for v in heights]
    credits = data.get('credits', [])
    credits = [c for c in credits if 'Open-Meteo' not in c and 'Copernicus' not in c]
    if not any('USGS 3DEP' in c for c in credits):
        credits.append('Elevation: USGS 3DEP Bare-Earth DEM (Public Domain)')
    data['credits'] = credits

    with open(DATA_PATH, 'w', encoding='utf-8') as f:
        json.dump(data, f, separators=(',', ':'))

    print(f'Updated terrain with USGS 3DEP ({len(heights)} samples, range [{min(t["h"])}, {max(t["h"])}] m).')
    return 0


if __name__ == '__main__':
    sys.exit(main())
