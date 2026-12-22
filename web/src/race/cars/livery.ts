// One small texture with everything that is drawn on the cars: R flames (lower half), G start number, number plate, POLICE.
import * as THREE from 'three'

let tex: THREE.CanvasTexture | null = null
export const START_NUMBER = '27'

export function liveryAtlas(): THREE.Texture {
    if (tex) return tex
    const W = 1024, H = 512
    const cv = document.createElement('canvas')
    cv.width = W; cv.height = H
    const g = cv.getContext('2d')!
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H)
    // flames: tongues that run from the nose (left) to the back, drawn as a soft distance ramp so the shader gets clean contours
    const y0 = H / 2
    const tongues: [number, number, number, number][] = [
        [0.06, 0.62, 0.11, -0.05], [0.24, 0.93, 0.12, 0.04], [0.42, 0.70, 0.11, -0.05], [0.60, 0.98, 0.12, 0.05], [0.78, 0.74, 0.11, -0.04], [0.95, 0.90, 0.10, -0.03],
    ]
    g.save()
    g.beginPath(); g.rect(0, y0, W, y0); g.clip()
    g.globalCompositeOperation = 'lighter'
    const shape = (grow: number) => {
        g.beginPath()
        for (const [c, len, w, bend] of tongues) {
            const cy = y0 + c * y0, L = len * W, hw = (w + grow) * y0
            const tip = L + grow * W * 0.35
            g.moveTo(-40, cy - hw * 1.25)
            g.bezierCurveTo(L * 0.30, cy - hw * 1.35, L * 0.48, cy - hw * 1.0 + bend * y0 * 2, tip, cy + bend * y0 * 2.4)
            g.bezierCurveTo(L * 0.62, cy + bend * y0 * 2.4 + hw * 0.7, L * 0.40, cy + hw * 0.55, L * 0.26, cy + hw * 1.15)
            g.lineTo(-40, cy + hw * 1.25)
            g.closePath()
        }
        g.fill('nonzero')
    }
    // painter's ramp: wide and dark first
    g.globalCompositeOperation = 'source-over'
    for (const [grow, v] of [[0.045, 85], [0.03, 100], [0.0, 160], [-0.045, 200], [-0.065, 255]] as const) { g.fillStyle = `rgb(${v},0,0)`; shape(grow) }
    g.restore()
    // start number, upper half, x 0.5..0.75
    g.globalCompositeOperation = 'lighter'
    g.fillStyle = '#00ff00'
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.font = '900 170px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'
    g.save(); g.translate(W * 0.625, H * 0.25 + 8); g.scale(1.02, 1.05); g.fillText(START_NUMBER, 0, 0); g.restore()
    // plate, x 0.75..1 (aspect 4 : 1 squeezed into a square)
    g.save(); g.translate(W * 0.875, H * 0.25 + 4); g.scale(1, 2 * 1.9)
    g.font = '800 58px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'
    g.fillText('SOL 27', 0, 0, 236); g.restore()
    // lower half, x 0..0.5: 2 : 1 in the texture, 4.3 : 1 on the car
    g.save(); g.translate(W * 0.25, H * 0.75 + 8); g.scale(1, 2.1); g.font = '900 104px "Arial Black", "Helvetica Neue", Arial, sans-serif'; g.fillText('POLICE', 0, 0, 490); g.restore()
    g.strokeStyle = '#00ff00'; g.lineWidth = 7
    g.strokeRect(W * 0.75 + 6, 14, W * 0.25 - 12, H / 2 - 28)
    tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.NoColorSpace
    tex.anisotropy = 8
    tex.generateMipmaps = true
    tex.minFilter = THREE.LinearMipmapLinearFilter
    tex.userData.shared = true
    return tex
}
