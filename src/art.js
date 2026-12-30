// Shapes and icons used all over the app.
export const zig=(n,d,top=true,bot=true)=>{const p=[];if(top)for(let i=0;i<=n;i++)p.push(`${(i/n*100).toFixed(2)}% ${i%2?0:d}px`);else p.push('0 0','100% 0');if(bot)for(let i=n;i>=0;i--)p.push(`${(i/n*100).toFixed(2)}% ${i%2?'100%':`calc(100% - ${d}px)`}`);else p.push('100% 100%','0 100%');return `polygon(${p.join(',')})`};
export const burst=(n,r=.84)=>{const p=[];for(let i=0;i<n*2;i++){const a=Math.PI*i/n-Math.PI/2,R=i%2?r*50:50;p.push(`${(50+R*Math.cos(a)).toFixed(1)}% ${(50+R*Math.sin(a)).toFixed(1)}%`)}return `polygon(${p.join(',')})`};
const S=(d,w=2)=>`<svg aria-hidden="true" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none">${d}</svg>`;
export const ic={
 point:S('<path d="M10 13V4.5a1.75 1.75 0 0 1 3.5 0V11m0-1.200a1.7 1.700 0 0 1 3.300 0V12m0-1a1.600 1.600 0 0 1 3.200.200V15c0 3.600-2.400 6-6 6h-1c-2 0-3.300-.800-4.400-2.300L4.700 14.600a1.650 1.650 0 0 1 2.600-2L10 15.200"/>'),
 open:S('<path d="M7 12.500V6.200a1.500 1.500 0 0 1 3 0V11m0-1.500V3.800a1.500 1.500 0 0 1 3 0V11m0-5.700a1.500 1.500 0 0 1 3 0V12m0-4a1.500 1.500 0 0 1 3 0v6.500c0 4-2.500 6.500-6 6.500-2.700 0-4.300-1-5.700-3.400L4.300 13a1.550 1.550 0 0 1 2.700-1.500z"/>'),
 fist:S('<path d="M5.500 12V9.200a1.700 1.700 0 0 1 3.400 0V8a1.700 1.700 0 0 1 3.400 0v.3a1.700 1.700 0 0 1 3.400 0v1a1.600 1.600 0 0 1 3.200 0V14c0 3.700-2.500 6-6.200 6-4 0-7.200-2-7.200-5.500V13a1.600 1.600 0 0 1 1.600-1.600h4.400a1.700 1.700 0 0 1 0 3.400H9.500M8.900 9v2M12.300 8.300V11M15.700 9.300V12"/>'),
 blow:S('<path d="M3 9h10.500a2.750 2.750 0 1 0-2.600-3.600M3 13h15.200a2.900 2.900 0 1 1-2.700 3.900M3 17h7.500a2 2 0 1 1-1.900 2.600"/>'),
 fog:S('<path d="M7 13.500a4 4 0 0 1 .600-7.950 5 5 0 0 1 9.500 1.450 3.300 3.300 0 0 1 .400 6.500M4 17h11M18.500 17H20M7 20.500h10"/>'),
 snow:S('<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500M4.300 11l3.400-.900-.900-3.400M19.700 13l-3.400.900.900 3.400M4.300 13l3.400.900-.900 3.400M19.700 11l-3.400-.900.900-3.400"/>',1.8),
 cam:S('<path d="M4 8h3l1.600-2.500h6.800L17 8h3a1 1 0 0 1 1 1v9.500a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.300" r="3.600"/>'),
 back:S('<path d="M14.500 5.500 8 12l6.500 6.500"/>',2.6), next:S('<path d="M9.500 5.500 16 12l-6.500 6.500"/>',2.6),
 down:S('<path d="M12 4v11M7 10.500 12 15.500l5-5M5 20h14"/>',2.4), play:`<svg aria-hidden="true" width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.800v14.400a1 1 0 0 0 1.500.860l12-7.200a1 1 0 0 0 0-1.720l-12-7.200A1 1 0 0 0 7 4.800z"/></svg>`,
 close:S('<path d="M6 6l12 12M18 6 6 18"/>',2.6), full:S('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',2.4),
 up:S('<path d="M12 20V5M6 10.500 12 4.500l6 6"/>',2.6), redo:S('<path d="M4 12a8 8 0 1 0 2.600-5.900M4 4.500V9h4.500"/>',2.4),
};
export const onigiri=(w,st='')=>`<svg aria-hidden="true" width="${w}" viewBox="0 0 200 190" style="display:block;${st}"><path d="M100 8 C120 8 130 20 142 42 L188 126 C202 154 188 178 158 178 L42 178 C12 178 -2 154 12 126 L58 42 C70 20 80 8 100 8Z" fill="#fff" stroke="#2a1710" stroke-width="7"/><path d="M62 178 V128 a12 12 0 0 1 12-12 h52 a12 12 0 0 1 12 12 v50z" fill="#1c5b3a" stroke="#2a1710" stroke-width="7"/><circle cx="70" cy="84" r="8" fill="#2a1710"/><circle cx="130" cy="84" r="8" fill="#2a1710"/><path d="M88 88 q12 15 24 0" fill="none" stroke="#2a1710" stroke-width="7" stroke-linecap="round"/><ellipse cx="50" cy="102" rx="13" ry="8" fill="#ff9dba"/><ellipse cx="150" cy="102" rx="13" ry="8" fill="#ff9dba"/></svg>`;

// Rays like the front of a snack bag.
export const sun = (a, b) => `repeating-conic-gradient(from 0deg at 50% 56%, ${a} 0 9deg, ${b} 9deg 18deg)`;
export const PINK = sun('#ee5380', '#e64674');
export const BLUE = sun('#3f97d3', '#338bc8');

const MINIS = [['#7fc7f2', '#fffdf6'], ['#ff8fb1', '#fff'], ['#fffdf6', '#e23a26'], ['#ff9e3d', '#fff'], ['#ffd84a', '#2a1710'], ['#c5a6f2', '#fff'], ['#fffdf6', '#0e7c4a']];
export const mini = (i, w = 150, h = 190) => {
  const [bag, dot] = MINIS[i % MINIS.length];
  return `<div class="mini" style="width:${w}px;height:${h}px"><div class="pk" style="background:${bag}"><div class="sheen"></div><i style="background:${dot}"></i></div></div>`;
};
export const SMILE = 'M50 6C20 6 6 28 6 50C6 74 24 94 50 94C76 94 94 74 94 50C94 26 76 6 50 6M34 36V46M66 36V46M28 60C38 78 62 78 72 60';
