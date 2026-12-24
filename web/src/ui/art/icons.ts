// The icon set. 24 px grid, 2.25 stroke, square ends, mitred corners; solid parts use currentColor.

const S = 'fill="none" stroke="currentColor" stroke-width="2.25" stroke-linejoin="miter" stroke-linecap="butt"'
const p = (d: string) => `<path d="${d}" ${S}/>`
const f = (d: string, o = 1) => `<path d="${d}" fill="currentColor"${o < 1 ? ` opacity="${o}"` : ''}/>`

const ICONS = {
    // places
    map: p('M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20zM9 4v13.5M15 6.5V20'),
    garage: p('M3 21V9.5L12 4l9 5.5V21M7 21v-8h10v8M7 17h10'),
    dealer: p('M4 10h16v10H4zM3 10l2.5-6h13L21 10M9.5 20v-5h5v5'),
    // money and rank
    cash: p('M2.5 6.5h19v11h-19z') + '<circle cx="12" cy="12" r="2.6" fill="currentColor"/>' + p('M6 10v4M18 10v4'),
    gem: p('M7 4h10l4.5 6L12 20.5 2.5 10zM2.5 10h19M9 10l3 10 3-10'),
    star: f('m12 2.2 3 6.4 7 .9-5.1 4.9 1.3 7-6.2-3.4-6.2 3.4 1.3-7L2 9.500l7-.9z'),
    trophy: p('M7 4h10v5a5 5 0 0 1-10 0zM7 6H3.500v1.500A3.500 3.500 0 0 0 7 11M17 6h3.500v1.500A3.500 3.500 0 0 1 17 11M12 14v4M7.500 20h9'),
    crown: f('M3 7.500 7.500 11 12 4.500 16.500 11 21 7.500 19.500 19h-15z'),
    // actions
    close: p('m5.500 5.500 13 13M18.500 5.500l-13 13'),
    back: p('M14.500 4.500 7 12l7.500 7.500'),
    next: p('M9.500 4.500 17 12l-7.500 7.500'),
    up: p('M12 20V5M5.500 11.500 12 5l6.500 6.500'),
    check: p('M4 12.500 9.500 18 20 6.500'),
    plus: p('M12 4.500v15M4.500 12h15'),
    minus: p('M4.500 12h15'),
    retry: p('M18.700 8.500A7.800 7.800 0 1 0 19.800 12') + f('M20.500 3v7h-7z'),
    exit: p('M13 4H5v16h8M9.500 12H20') + f('m16 6.500 6 5.500-6 5.500z'),
    play: f('M6 3.500v17L20.500 12z'),
    focus: p('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5') + '<circle cx="12" cy="12" r="2.5" fill="currentColor"/>',
    gear: `<path fill="currentColor" fill-rule="evenodd" d="M10.3 4.9L10.5 1.9L13.5 1.9L13.7 4.9L15.8 5.8L18.1 3.8L20.2 5.9L18.2 8.2L19.1 10.3L22.1 10.5L22.1 13.5L19.1 13.7L18.2 15.8L20.2 18.1L18.1 20.2L15.8 18.2L13.7 19.1L13.5 22.1L10.5 22.1L10.3 19.1L8.2 18.2L5.9 20.2L3.8 18.1L5.8 15.8L4.9 13.7L1.9 13.5L1.9 10.5L4.9 10.3L5.8 8.2L3.8 5.9L5.9 3.8L8.2 5.8zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z"/>`,
    lock: f('M5 10.500h14V21H5z') + p('M8 11V8a4 4 0 0 1 8 0v3'),
    info: p('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7v2.200'),
    warn: p('M12 4 21.500 20h-19zM12 10v4.500M12 16v2'),
    // people
    users: p('M9 4.200a3.600 3.600 0 1 0 0 7.200 3.600 3.600 0 0 0 0-7.200zM2.500 20v-1.500A3.500 3.500 0 0 1 6 15h6a3.500 3.500 0 0 1 3.500 3.500V20M15.500 4.500a3.500 3.500 0 0 1 0 6.600M18 15a3.500 3.500 0 0 1 3.500 3.500V20'),
    robot: p('M5 9h14v10H5zM12 9V4.500M2.500 12.500v3M21.500 12.500v3') + f('M8.500 12.500H11V15H8.500zM13 12.500h2.500V15H13z'),
    // racing
    flag: p('M5 21.500V3.500') + '<path d="M5 4h15v10H5z" fill="none" stroke="currentColor" stroke-width="2"/>' + f('M5 4h5v5H5zM15 4h5v5h-5zM10 9h5v5h-5z'),
    circuit: p('M8 5h8.500a4.500 4.500 0 0 1 1 8.900L13 15l-1.500 4H7a4 4 0 0 1-4-4v-5a5 5 0 0 1 5-5z'),
    sprint: p('M5 18.500C5 11 12 14.500 12 9.500S16 5.500 19 5.500') + f('M2.500 16h5v5h-5zM16.500 3h5v5h-5z'),
    clock: p('M12 5.500a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9v5l3 2M9.500 2.500h5'),
    speed: p('M4.500 18a9 9 0 1 1 15 0') + p('m12 14.500 4.500-6.500'),
    bolt: f('M14 2 4.500 13.500H11L9.500 22 19.500 10H13z'),
    drift: p('M3 19c5 0 5-6 9-6M8 21.500c4.500 0 5-5.500 9-5.500') + f('m13 3 8 3-2.500 7.500-8-3z'),
    air: p('M2.500 20h6L15 13M17 20h4.500') + f('m11 5 9-1.500 1 5-9 1.500z'),
    near: p('M12 3v3.500M12 10v4M12 17.500V21') + f('M3 7h5.500v10H3zM15.500 7H21v10h-5.500z'),
    crash: f('m12 2 2.200 6 5.800-2.500-2.600 5.700L22 13.500l-5.500 1.800 1.700 6-5.200-3.600L9 22l-.5-6-6 .5 4.300-4.300L3 7l6 1.500z'),
    draft: p('M3 7h9M3 12h6M3 17h9') + f('M14 6h7v12h-7z'),
    jump: p('M3 19h6l8-9') + p('M12.500 6H20v7.500'),
    branch: p('M7 21V3M7 15c0-5 10-3 10-8') + f('m17 2 4 6h-8z'),
    dirt: p('M3 16c3-3 6 3 9 0s6 3 9 0') + f('M5 8h3v3H5zM11 5h3v3h-3zM16.500 9h3v3h-3z'),
    corner: p('M5 21v-7a7 7 0 0 1 7-7h4') + f('M14.500 1.500 22 7l-7.500 5.500z'),
    brake: '<circle cx="12" cy="12" r="8.500" fill="none" stroke="currentColor" stroke-width="2.250"/><circle cx="12" cy="12" r="2.600" fill="currentColor"/>' + f('M13.500 1.800A10.500 10.500 0 0 1 22.300 10l-4.600.8A6 6 0 0 0 13 6.500z'),
    climb: f('M2.500 20 10 6l4 7 2.500-4 5 11z'),
    // time of day
    sun: '<circle cx="12" cy="12" r="4.600" fill="currentColor"/>' + p('M12 1.500V5M12 19v3.500M1.500 12H5M19 12h3.500M4.600 4.600 7 7M17 17l2.400 2.400M4.600 19.400 7 17M17 7l2.400-2.400'),
    moon: f('M20.500 14.500A9 9 0 1 1 10 3a7.200 7.200 0 0 0 10.500 11.500z'),
    siren: f('M6 17v-4a6 6 0 0 1 12 0v4zM4 18.500h16V22H4z') + p('M12 1.500V4.500M3.500 5l2.300 2.300M20.500 5l-2.300 2.300'),
    // sound, controls
    volume: f('M3 9h4l6-5v16l-6-5H3z') + p('M16.500 8.500a5 5 0 0 1 0 7M19 5.500a9 9 0 0 1 0 13'),
    music: p('M9 17.500V5l11-2v12.500') + '<circle cx="6.500" cy="17.500" r="3.200" fill="currentColor"/><circle cx="17.500" cy="15.500" r="3.200" fill="currentColor"/>',
    pad: p('M7 6.500h10a4.500 4.500 0 0 1 4.400 3.600l1 5.400a3 3 0 0 1-5.300 2.300L15.500 16h-7l-1.600 1.800a3 3 0 0 1-5.300-2.300l1-5.400A4.500 4.500 0 0 1 7 6.500z') + p('M8 9v4M6 11h4') + f('M15 9.500h2.600v2.600H15z'),
    keys: p('M2.500 6h19v12.500h-19zM7 15h10') + f('M5.500 9h2v2h-2zM9.300 9h2v2h-2zM13.100 9h2v2h-2zM16.900 9h2v2h-2z'),
    // garage tabs
    tune: p('M14.500 3.500a5.500 5.500 0 0 0-6.300 7.300L3 16v5h5l5.200-5.200a5.500 5.500 0 0 0 7.300-6.300L17 13l-3-1-1-3z'),
    wheel: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="3.500"/><circle cx="12" cy="12" r="2.400" fill="currentColor"/>' + p('M12 4v6M4.400 9.500l5.700 1.900M7.300 18.500l3.500-4.900M16.700 18.500l-3.500-4.900M19.600 9.500l-5.700 1.900'),
    paint: p('M4 3.500h13v6H4zM17 6.500h4V13h-8.500v3') + f('M10.500 15.500h4V22h-4z'),
    cars: p('M2.500 17v-4.500L5.500 11 8 6.500h7.500l4 4.500 2 1.500V17zM7 11h11') + '<circle cx="7.500" cy="17.500" r="2.600" fill="currentColor"/><circle cx="16.800" cy="17.500" r="2.600" fill="currentColor"/>',
} as const

export type IconName = keyof typeof ICONS

export function icon(name: IconName, cls = ''): HTMLElement {
    const span = document.createElement('span')
    span.className = 'ico' + (cls ? ' ' + cls : '')
    span.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`
    return span
}
/** Raw markup, for use inside other drawings. */
export const iconMarkup = (name: IconName): string => ICONS[name]
export const iconNames = Object.keys(ICONS) as IconName[]
