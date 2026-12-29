// The banners for the top of a strip, drawn on a 252 by 108 board. The words are kept apart from the
// drawing, because a drawing loaded as a picture can't use the app's fonts.
const K='#2a1710',W='#fffdf6';
const many=(a,f)=>a.map(f).join('');
const heart=(x,y,s,c,r=0)=>`<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" fill="${c}" d="M0 9C-13 0-12-10-5.500-10-2.500-10-.700-8 0-6 .700-8 2.500-10 5.500-10 12-10 13 0 0 9Z"/>`;
const star=(x,y,s,c,r=0)=>`<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" fill="${c}" stroke="${c}" stroke-width="3" stroke-linejoin="round" d="M0-10 3-3.500 10-3 4.700 1.800 6.300 9 0 5.200-6.300 9-4.700 1.800-10-3-3-3.500Z"/>`;
const flower=(x,y,s,c,r=0)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${many([0,72,144,216,288],a=>`<path transform="rotate(${a})" fill="${c}" d="M0 0C-8-4-8-13-3-16L0-13 3-16C8-13 8-4 0 0Z"/>`)}<circle r="3.200" fill="#d93420"/></g>`;
const petal=(x,y,r)=>`<path transform="translate(${x} ${y}) rotate(${r})" fill="#fff" d="M0 0C-5-3-5-9-2-11L0-9 2-11C5-9 5-3 0 0Z"/>`;
const face=(x,y,s,wink)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-30C9-30 33 10 33 19 33 27 28 30 22 30H-22C-28 30-33 27-33 19-33 10-9-30 0-30Z" fill="${W}" stroke="${K}" stroke-width="4"/><path d="M-10 30V15H10V30Z" fill="#1d5c3a" stroke="${K}" stroke-width="3"/><circle cx="-11" cy="2" r="3" fill="${K}"/>${wink?`<path d="M7 3q4-5 8 0" fill="none" stroke="${K}" stroke-width="3" stroke-linecap="round"/>`:`<circle cx="11" cy="2" r="3" fill="${K}"/>`}<path d="M-4 6q4 5 8 0" fill="none" stroke="${K}" stroke-width="2.500" stroke-linecap="round"/><ellipse cx="-19" cy="9" rx="4" ry="2.600" fill="#ff9dbb"/><ellipse cx="19" cy="9" rx="4" ry="2.600" fill="#ff9dbb"/></g>`;
const lantern=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-40V-18" stroke="#ffd45c" stroke-width="2"/><ellipse rx="19" ry="16" fill="#ffb52e"/><path d="M-9-14Q-14 0-9 14M9-14Q14 0 9 14M0-16V16" stroke="#c9540f" stroke-width="2" fill="none"/><rect x="-8" y="-20" width="16" height="6" rx="2" fill="#ffe9a8"/><rect x="-8" y="14" width="16" height="6" rx="2" fill="#ffe9a8"/><path d="M-4 20V31M0 20V34M4 20V31" stroke="#ffe9a8" stroke-width="2"/></g>`;
const fw=(x,y,r,c)=>many([0,1,2,3,4,5,6,7,8,9,10,11],i=>{const a=i*Math.PI/6,q=(k)=>`${(x+Math.cos(a)*r*k).toFixed(1)} ${(y+Math.sin(a)*r*k).toFixed(1)}`;return `<path d="M${q(.35)}L${q(i%2?.72:1)}" stroke="${c}" stroke-width="3.500" stroke-linecap="round"/>`});
const cup=(x,y,s,c)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M5-26 12-52" stroke="#d93420" stroke-width="6" stroke-linecap="round"/><path d="M-19-22H19L14 32Q13 36 9 36H-9Q-13 36-14 32Z" fill="${c}" stroke="${K}" stroke-width="3.500" stroke-linejoin="round"/><rect x="-23" y="-28" width="46" height="8" rx="4" fill="${W}" stroke="${K}" stroke-width="3.500"/>${many([[-7,29],[1,30],[8,28],[-9,21],[-1,22],[7,20]],p=>`<circle cx="${p[0]}" cy="${p[1]}" r="3.800" fill="${K}"/>`)}<circle cx="-6" cy="-3" r="2.400" fill="${K}"/><circle cx="6" cy="-3" r="2.400" fill="${K}"/><path d="M-3 1q3 4 6 0" fill="none" stroke="${K}" stroke-width="2.200" stroke-linecap="round"/></g>`;

export const BANNERS = {
  birthday: {name: 'Birthday', bg: '#ffd23f', ink: '#b3261a',
    text: [[126, 96, 25, '#b3261a', 'Happy birthday']],
    art: `<path d="M0 6Q63 26 126 8T252 6" fill="none" stroke="${K}" stroke-width="2.500"/>${many([[14,11,'#ee5380'],[48,17,'#3f97d3'],[82,15,'#0b6b40'],[156,8,'#ee5380'],[190,10,'#3f97d3'],[224,10,'#0b6b40']],p=>`<path d="M${p[0]-11} ${p[1]}h24l-12 20z" fill="${p[2]}"/>`)}<g transform="translate(126 45)"><path d="M0-20V-6" stroke="#3f97d3" stroke-width="5"/><path d="M0-34q8 9 0 14-8-5 0-14z" fill="#d93420"/><rect x="-26" y="-6" width="52" height="27" rx="5" fill="#fff"/><path d="M-26 3V-1Q-26-6-21-6H21Q26-6 26-1V3Q20 11 13 3 7 11 0 3-7 11-13 3-20 11-26 3Z" fill="#ee5380"/></g>`},
  blossom: {name: 'Blossom', bg: '#ffc2d4', ink: '#a3123f',
    text: [[118, 76, 27, '#a3123f', 'Blossom']],
    art: `<path d="M-4 22Q50 30 92 8M40 25Q56 40 78 40M256 80Q214 74 190 92" fill="none" stroke="#7a4632" stroke-width="5" stroke-linecap="round"/>${flower(22,24,1.2,'#fff',10)}${flower(60,20,1,'#ff7fa3',30)}${flower(90,10,1.1,'#fff',50)}${flower(80,42,.9,'#fff',0)}${flower(232,76,1.2,'#fff',20)}${flower(204,92,.8,'#ff7fa3',40)}${petal(150,24,40)}${petal(196,40,110)}${petal(34,82,200)}${petal(228,24,300)}`},
  boba: {name: 'Boba run', bg: '#bfe6cf', ink: '#0b5a37',
    text: [[130, 52, 29, '#0b5a37', 'Boba'], [130, 83, 29, '#0b5a37', 'run']],
    art: `${many([[16,18],[232,16],[214,92],[92,14],[10,84],[158,96],[242,58]],p=>`<circle cx="${p[0]}" cy="${p[1]}" r="6" fill="#7a4632"/>`)}${cup(48,62,1,'#e9b98a')}${cup(208,60,.86,'#ffb3c8')}`},
  lucky: {name: 'Lucky year', bg: '#d93420', ink: '#ffe08a',
    text: [[126, 53, 30, '#b3261a', '福'], [126, 99, 21, '#ffe08a', 'Lucky year']],
    art: `<path d="M0 0H252V9H0Z" fill="#ffb52e"/>${lantern(34,46,1.050)}${lantern(218,46,1.050)}<g transform="translate(126 42) rotate(45)"><rect x="-23" y="-23" width="46" height="46" fill="#ffb52e"/><rect x="-19" y="-19" width="38" height="38" fill="none" stroke="#b3261a" stroke-width="2"/></g>`},
  festival: {name: 'Summer festival', bg: '#1f5fa8', ink: '#ffffff',
    text: [[126, 62, 36, '#fff', '夏祭り']],
    art: `${fw(38,38,30,'#ffd23f')}${fw(214,34,26,'#ff8fb0')}${fw(176,84,15,'#8fe0c0')}${fw(76,86,13,'#fff')}<g fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3"><path d="M-6 108a16 16 0 0 1 32 0M22 108a16 16 0 0 1 32 0M200 108a16 16 0 0 1 32 0M228 108a16 16 0 0 1 32 0"/></g>`},
  moon: {name: 'Moon rabbit', bg: '#41307c', ink: '#ffe9a8',
    text: [[126, 102, 19, '#ffe9a8', 'Moon rabbit']],
    art: `<circle cx="126" cy="44" r="38" fill="#ffe08a"/><g fill="${W}"><ellipse cx="117" cy="27" rx="5.500" ry="16" transform="rotate(-10 117 27)"/><ellipse cx="135" cy="27" rx="5.500" ry="16" transform="rotate(10 135 27)"/><ellipse cx="126" cy="52" rx="20" ry="17"/></g><circle cx="118" cy="50" r="2.600" fill="${K}"/><circle cx="134" cy="50" r="2.600" fill="${K}"/><path d="M123 55q3 4 6 0" fill="none" stroke="${K}" stroke-width="2.200" stroke-linecap="round"/><circle cx="112" cy="56" r="3" fill="#ff9dbb"/><circle cx="140" cy="56" r="3" fill="#ff9dbb"/>${star(30,28,.9,'#ffe08a',10)}${star(62,62,.55,'#fff')}${star(218,30,.75,'#fff',15)}${star(196,64,.5,'#ffe08a')}${star(234,72,.45,'#fff')}${star(18,72,.45,'#fff')}`},
  friends: {name: 'Best friends', bg: '#9bd0f5', ink: '#123f6b',
    text: [[126, 66, 22, '#123f6b', 'Best'], [126, 92, 22, '#123f6b', 'friends']],
    art: `${face(46,46,.98)}${face(206,46,.98,1)}${heart(126,24,1.300,'#d93420')}`},
  love: {name: 'Love', bg: '#ff8fb0', ink: '#8c0f38',
    text: [[126, 64, 34, '#8c0f38', 'Love']],
    art: `${heart(30,34,2,'#fff',-14)}${heart(222,34,2,'#fff',14)}${heart(66,82,1.100,'#d93420',12)}${heart(188,84,1.100,'#d93420',-12)}${heart(84,20,.8,'#d93420',-8)}${heart(170,18,.8,'#d93420',8)}${heart(14,86,.7,'#d93420')}${heart(240,86,.7,'#d93420')}`},
};

export const BOARD = [252, 108];

const open = (extra) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 252 108" ${extra}>`;

// For the page: drawing and words together.
export const bannerSvg = (b) => `${open('aria-hidden="true" preserveAspectRatio="xMidYMid slice"')}<rect width="252" height="108" fill="${b.bg}"/>${b.art}${
  b.text.map(([x, y, size, c, t]) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Dela Gothic One" font-weight="400" font-size="${size}" fill="${c}">${t}</text>`).join('')}</svg>`;

// For the strip: the drawing alone, as a picture.
const loaded = new Map();
export function bannerImage(key) {
  if (!loaded.has(key)) {
    const b = BANNERS[key], im = new Image();
    im.src = 'data:image/svg+xml,' + encodeURIComponent(`${open('width="1440" height="617"')}<rect width="252" height="108" fill="${b.bg}"/>${b.art}</svg>`);
    loaded.set(key, im.decode().then(() => im));
  }
  return loaded.get(key);
}
