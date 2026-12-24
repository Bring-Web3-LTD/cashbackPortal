/**
 * A phone or tablet, by the device and not by the window's width: whether the
 * user can open a mobile app right here. The mobile layout is another question
 * (a narrow desktop window gets it, a tablet does not).
 */
export const isMobileDevice = (): boolean =>
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    // iPadOS presents itself as a Mac; no Mac has a touchscreen
    || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
    // Android's "Desktop site" mode presents itself as Linux. A Linux laptop may
    // have a touchscreen too, but its main pointer is a mouse or a touchpad.
    || (/X11; Linux/.test(navigator.userAgent) && window.matchMedia('(pointer: coarse)').matches)
