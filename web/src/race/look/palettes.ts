// Light and colour for every time of day. All colours are sRGB hex; intensities are relative to "white surface = 1".
import * as THREE from 'three'
import type { Grade } from './uniforms'

export type LookId = 'morning' | 'noon' | 'golden' | 'sunset' | 'overcast' | 'night'

export interface Palette {
    id: LookId
    night: number
    /** degrees above the horizon */
    sunElev: number
    /** degrees clockwise from north; tracks may rotate it */
    sunAz: number
    sun: string
    sunI: number
    /** shade colour from above / from the ground */
    ambSky: string
    ambGround: string
    ambI: number
    /** zenith, middle, low, horizon */
    sky: [string, string, string, string]
    /** warm glow around the sun near the horizon */
    glow: string
    glowI: number
    disc: string
    cloudLit: string
    cloudMid: string
    cloudShade: string
    /** 0..1 how much sky the clouds take, and how much of it is high thin cloud */
    clouds: number
    cirrus: number
    stars: number
    /** aerial perspective: away from the sun / towards it, start (m), distance (m), max */
    fog: string
    fogSun: string
    fogStart: number
    fogDist: number
    fogMax: number
    /** distant hills, near to far */
    hills: [string, string, string]
    /** road and ground get a slight tint of the light */
    dust: string
    smoke: string
    ink: string
    grade: Omit<Grade, 'shadows' | 'highlights'> & { shadows: string, highlights: string }
}

export const PALETTES: Record<LookId, Palette> = {
    morning: {
        id: 'morning', night: 0, sunElev: 24, sunAz: 82, sun: '#ffe9c4', sunI: 0.86, ambSky: '#9db7e4', ambGround: '#adafbd', ambI: 0.52,
        sky: ['#3f8fdc', '#78b9ec', '#b9dff2', '#fdf0d2'], glow: '#ffe2a6', glowI: 0.55, disc: '#fff8e0',
        cloudLit: '#ffffff', cloudMid: '#e3eefb', cloudShade: '#b4cdec', clouds: 0.45, cirrus: 0.5, stars: 0,
        fog: '#b5d6ec', fogSun: '#fbe9c8', fogStart: 90, fogDist: 1150, fogMax: 0.86,
        hills: ['#6f9fbd', '#94bdd3', '#bcd8e4'], dust: '#d9c9a8', smoke: '#f4f1ea', ink: '#1d2036',
        grade: { exposure: 1.0, saturation: 1.12, contrast: 1.04, shadows: '#f4f7ff', highlights: '#fffdf6', bloom: 0.4 },
    },
    noon: {
        id: 'noon', night: 0, sunElev: 52, sunAz: 205, sun: '#fff6e2', sunI: 0.9, ambSky: '#97b1e4', ambGround: '#a7abbd', ambI: 0.52,
        sky: ['#1f74d6', '#4ba0ea', '#92cdf3', '#d5eef8'], glow: '#fff3cf', glowI: 0.25, disc: '#ffffff',
        cloudLit: '#ffffff', cloudMid: '#e6f0fc', cloudShade: '#aac6ee', clouds: 0.6, cirrus: 0.25, stars: 0,
        fog: '#a9d2ef', fogSun: '#d6ebf4', fogStart: 120, fogDist: 1500, fogMax: 0.84,
        hills: ['#5b93bb', '#86b5d6', '#b2d4e8'], dust: '#dcc6a0', smoke: '#f7f5f0', ink: '#181c33',
        grade: { exposure: 1.02, saturation: 1.14, contrast: 1.05, shadows: '#f2f5ff', highlights: '#ffffff', bloom: 0.35 },
    },
    golden: {
        id: 'golden', night: 0, sunElev: 17, sunAz: 262, sun: '#ffd6a0', sunI: 0.95, ambSky: '#b3b1c4', ambGround: '#b9a7a4', ambI: 0.56,
        sky: ['#3b7cc8', '#7eb0d6', '#e0d3b4', '#ffd890'], glow: '#ffc063', glowI: 0.9, disc: '#fff0c0',
        cloudLit: '#fff3d6', cloudMid: '#f6cfa6', cloudShade: '#a99fcb', clouds: 0.5, cirrus: 0.7, stars: 0,
        fog: '#c3c1cc', fogSun: '#ffd89c', fogStart: 80, fogDist: 1050, fogMax: 0.86,
        hills: ['#8a86ab', '#b3a5b8', '#dcc0b0'], dust: '#e6c18a', smoke: '#fbeedb', ink: '#291d33',
        grade: { exposure: 1.0, saturation: 1.12, contrast: 1.05, shadows: '#f3f0ff', highlights: '#fff8ea', bloom: 0.45 },
    },
    sunset: {
        id: 'sunset', night: 0.25, sunElev: 17, sunAz: 278, sun: '#ffb884', sunI: 0.95, ambSky: '#b8a3b8', ambGround: '#b98e8c', ambI: 0.60,
        sky: ['#35438f', '#8a5ea6', '#f0866e', '#ffc270'], glow: '#ff9a4a', glowI: 1.1, disc: '#ffe9ae',
        cloudLit: '#ffc48a', cloudMid: '#ec8a7e', cloudShade: '#74589c', clouds: 0.5, cirrus: 0.85, stars: 0.15,
        fog: '#a7799c', fogSun: '#ffae74', fogStart: 70, fogDist: 1000, fogMax: 0.84,
        hills: ['#6b4a7c', '#965c84', '#cc7d7d'], dust: '#e89f6c', smoke: '#f6dccb', ink: '#24132c',
        grade: { exposure: 1.0, saturation: 1.12, contrast: 1.06, shadows: '#efeaff', highlights: '#fff5e8', bloom: 0.5 },
    },
    overcast: {
        id: 'overcast', night: 0, sunElev: 46, sunAz: 165, sun: '#fbf6ea', sunI: 0.62, ambSky: '#a8bad6', ambGround: '#979ca8', ambI: 0.6,
        sky: ['#6f9bc4', '#9dbdd6', '#c6d8e0', '#eceee6'], glow: '#fbf6e6', glowI: 0.35, disc: '#f6f6f0',
        cloudLit: '#eef2f3', cloudMid: '#cfd9e0', cloudShade: '#a3b3c4', clouds: 2.2, cirrus: 0.8, stars: 0,
        fog: '#bccad4', fogSun: '#d5dcdc', fogStart: 60, fogDist: 800, fogMax: 0.88,
        hills: ['#7d94a2', '#9db0ba', '#bfccd1'], dust: '#bfb39c', smoke: '#e9ecee', ink: '#1e2430',
        grade: { exposure: 1.0, saturation: 1.1, contrast: 1.05, shadows: '#f4f8ff', highlights: '#fffefa', bloom: 0.35 },
    },
    night: {
        id: 'night', night: 1, sunElev: 42, sunAz: 140, sun: '#9dbaff', sunI: 0.22, ambSky: '#6479b8', ambGround: '#565a84', ambI: 0.225,
        sky: ['#060c22', '#0e1c42', '#223665', '#56608a'], glow: '#c9d8ff', glowI: 0.25, disc: '#f3f6ff',
        cloudLit: '#2f4278', cloudMid: '#213160', cloudShade: '#141f44', clouds: 0.3, cirrus: 0.5, stars: 1,
        fog: '#28335f', fogSun: '#3a4472', fogStart: 70, fogDist: 900, fogMax: 0.85,
        hills: ['#121a3c', '#1b2650', '#2a3765'], dust: '#6a6a86', smoke: '#aab4d6', ink: '#05060f',
        grade: { exposure: 1.12, saturation: 1.14, contrast: 1.03, shadows: '#f0f3ff', highlights: '#fffaf0', bloom: 0.7 },
    },
}

/** Unit vector towards the sun. Azimuth in degrees clockwise from north (north = -z, east = +x). */
export function sunVector(elevDeg: number, azDeg: number, out = new THREE.Vector3()): THREE.Vector3 {
    const e = elevDeg * Math.PI / 180, a = azDeg * Math.PI / 180
    return out.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize()
}
