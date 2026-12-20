import { clock, money } from './data.js';

const glyphs = { bolt:0xf0e7, pin:0xf3c5, arrow:0xf061, back:0xf060, chevron:0xf054, down:0xf078,
  store:0xf54e, student:0xf501, truck:0xf0d1, chart:0xf080, flask:0xf0c3, plus:0xf067,
  clock:0xf017, food:0xf2e7, receipt:0xf543, users:0xf0c0, shield:0xf3ed, check:0xf00c,
  search:0xf002, sliders:0xf1de, bag:0xf290, alert:0xf071, x:0xf00d, rupee:0xe1bc,
  link:0xf0c1, refresh:0xf021, spark:0xf0d0, bell:0xf0f3, box:0xf466, tag:0xf02b,
  book:0xf02d, dot:0xf111, info:0xf05a, menu:0xf0c9, cog:0xf013, fork:0xf126 };
export const icon = name => `<span aria-hidden="true" class="icon">${String.fromCodePoint(glyphs[name]??glyphs.info)}</span>`;
export const esc = value => String(value??'').replace(/[&<>"']/g,symbol=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[symbol]));
export const button = (label,action,{kind='secondary',glyph='',id='',extra='',type='button',disabled=false}={}) =>
  `<button type="${type}" class="btn ${kind}" ${action?`data-action="${action}"`:''} ${id?`data-id="${esc(id)}"`:''} ${extra} ${disabled?'disabled':''}>${glyph?icon(glyph):''}<span>${esc(label)}</span></button>`;
export const tag = (label,kind='neutral') => `<span class="tag ${kind}">${esc(label)}</span>`;
export const dateClock = (day,time) => `${day ? 'Tomorrow' : 'Today'}, ${clock(time)} IST`;
export const price = value => esc(money(value));
export const title = (heading,sub='', kicker='') => `<div class="page-heading">${kicker?`<p class="eyebrow">${esc(kicker)}</p>`:''}<h1>${esc(heading)}</h1>${sub?`<p>${esc(sub)}</p>`:''}</div>`;
export const section = (heading,sub='',action='') => `<div class="section-heading"><div><h2>${esc(heading)}</h2>${sub?`<p>${esc(sub)}</p>`:''}</div>${action}</div>`;
export const option = (value, label, selected) => `<option value="${esc(value)}" ${String(value)===String(selected)?'selected':''}>${esc(label)}</option>`;
export const field = (label, content, hint='') => `<label class="field"><span>${esc(label)}</span>${content}${hint?`<small>${esc(hint)}</small>`:''}</label>`;
export const empty = (symbol,heading,message,action='') => `<div class="empty"><span class="icon-tile">${icon(symbol)}</span><div><h3>${esc(heading)}</h3><p>${esc(message)}</p></div>${action}</div>`;
export const stat = (label,value,note='',glyph='chart',tone='') => `<div class="stat ${tone}"><div class="stat-icon">${icon(glyph)}</div><span>${esc(label)}</span><strong>${esc(value)}</strong>${note?`<small>${esc(note)}</small>`:''}</div>`;
export const progress = (n,total) => `<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${total || 1}" aria-valuenow="${Math.min(n,total||1)}" aria-label="Compatible demand"><span style="width:${Math.min(100,n/(total||1)*100)}%"></span></div>`;
export const assetUrl=name=>window.DEMANDDROP_ASSETS?.[name] ?? `./assets/${name}`;
export const mealImage=(meal,cls='')=>`<img class="${cls}" src="${assetUrl(meal.image+'.webp')}" alt="" loading="lazy" width="450" height="675">`;
export const callout=(glyph,head,copy,kind='')=>`<div class="callout ${kind}">${icon(glyph)}<div><strong>${esc(head)}</strong><p>${esc(copy)}</p></div></div>`;
export const row=(label,value)=>`<div class="line"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;
