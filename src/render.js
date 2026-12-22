import { programs, method, contact } from './content.js';

const $ = (s) => document.querySelector(s);

/** Turns content.js into markup. */
export function render() {
  $('.compare table').style.setProperty('--longest', Math.max(...programs.map((p) => p.weeks)));

  $('.programs__panels').innerHTML = programs.map((p, i) => `
    <article class="program" style="color:${p.fg};--fg:${p.fg};--fg-contrast:${p.bg}">
      <h3>${p.title}</h3>
      <p class="program__blurb">${p.blurb}</p>
      <p class="program__facts"><span>${p.weeks} weeks</span><span>${p.format}</span><span>${p.level}</span></p>
      <p class="program__modules">Covers ${p.modules.slice(0, -1).join(', ')} and ${p.modules.at(-1)}.</p>
      <a class="button" href="#apply" data-pick="${i}">Apply for this course</a>
    </article>`).join('');

  $('.programs__index').innerHTML = programs
    .map((p, i) => `<li><button type="button" data-program="${i}">${p.title}</button></li>`).join('');

  $('.compare tbody').innerHTML = programs.map((p, i) => `
    <tr data-rise style="--i:${i};--weeks:${p.weeks};--pigment:${p.bg};--on-pigment:${p.fg}">
      <th scope="row"><a href="#apply" data-pick="${i}">${p.title}</a></th>
      <td><span class="length">${p.weeks} weeks <i></i></span></td>
      <td>${p.format}</td>
      <td>${p.level}</td>
    </tr>`).join('');

  $('.method ol').innerHTML = method.map((m, i) => `
    <li style="--i:${i}"><div data-rise style="--i:${i}"><h3>${m.word}</h3><p>${m.note}</p></div></li>`).join('');

  $('.form select').innerHTML = programs.map((p) => `<option>${p.title}</option>`).join('')
    + '<option>Not sure yet</option>';

  const fill = (name, text, href) => document.querySelectorAll(`[data-${name}]`).forEach((el) => {
    el.textContent = text;
    if (href) el.href = href;
  });
  fill('phone', contact.phone, `tel:${contact.phone.replaceAll(' ', '')}`);
  fill('instagram', `@${contact.instagram}`, `https://www.instagram.com/${contact.instagram}/`);
  fill('place', contact.place);
  $('[data-year]').textContent = new Date().getFullYear();
}
