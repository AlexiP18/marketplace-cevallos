import localFont from 'next/font/local';

/** Gochi Hand (licencia OFL en ../fonts/gochi-hand-OFL.txt), para la nota del pie. Autoalojada, como las demás (ECOMM-119). */
export const handFont = localFont({
    variable: '--font-hand',
    display: 'swap',
    preload: false,
    src: [{path: '../fonts/gochi-hand-400-latin.woff2', weight: '400', style: 'normal'}],
});
