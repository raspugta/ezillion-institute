import './style.css';
import gsap from 'gsap';
import Lenis from 'lenis';
import { Stage } from './webgl/Stage.js';
import { render } from './render.js';
import { programs, contact } from './content.js';
import { stages, BUST, FIRST_PROGRAM, DUNE, WORD } from './stages.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (x) => x * x * (3 - 2 * x);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const body = document.body;
history.scrollRestoration = 'manual';
render();

// --- smooth scroll -------------------------------------------------------------
const lenis = new Lenis({ lerp: calm ? 1 : 0.1, autoRaf: false });

const scrollToEl = (y, immediate) => lenis.scrollTo(y, { immediate: immediate ?? calm, duration: 1.6, force: true });

// --- scroll → stage ------------------------------------------------------------
// A list of [scrollY, stage] points. Flat stretches hold a shape; slopes morph.
let anchors = [[0, 0], [1, 0]];
let programsTop = 0;
let programStep = 1;

function measure() {
  const vh = window.innerHeight;
  const top = (s) => $(s).getBoundingClientRect().top + window.scrollY;
  programStep = vh * 1.25;
  $('.programs').style.height = `${programStep * (programs.length - 1) + vh * 1.6}px`;
  lenis.resize(); // it caches the page length, which we just changed

  const statement = top('.statement');
  programsTop = top('.programs');
  const compare = top('.compare');
  const finale = top('.finale');

  anchors = [[vh * 0.12, 0], [statement - vh * 0.12, BUST], [programsTop - vh * 0.75, BUST]];
  programs.forEach((_, i) => {
    const y = programsTop + i * programStep;
    anchors.push([y - (i ? vh * 0.12 : 0), FIRST_PROGRAM + i], [y + vh * 0.55, FIRST_PROGRAM + i]);
  });
  anchors.push([compare - vh * 0.45, DUNE], [finale - vh * 0.35, DUNE], [finale + vh * 0.72, WORD]);
}

function stageAt(y) {
  if (y <= anchors[0][0]) return anchors[0][1];
  for (let i = 1; i < anchors.length; i++) {
    const [y1, s1] = anchors[i];
    if (y <= y1) {
      const [y0, s0] = anchors[i - 1];
      return s0 + (s1 - s0) * smooth((y - y0) / Math.max(1, y1 - y0));
    }
  }
  return anchors.at(-1)[1];
}

// --- things that follow the stage --------------------------------------------------
const backdrop = $('.backdrop');
const flood = $('.backdrop i');
const panels = $$('.program');
const indexButtons = $$('.programs__index button');
const hero = $('.hero');
const statementText = $('.statement__text');
const themeMeta = $('meta[name="theme-color"]');
let themed = -1;

// 1 near a stage, 0 away from it
const near = (stage, i) => 1 - clamp((Math.abs(stage - i) - 0.12) / 0.26);

function paint(stage, focus) {
  // the next colour opens as a circle from wherever the object is standing
  const from = Math.min(Math.floor(stage), stages.length - 2);
  const k = clamp((stage - from - 0.12) / 0.6);
  backdrop.style.backgroundColor = stages[from].bg;
  flood.style.backgroundColor = stages[from + 1].bg;
  flood.style.clipPath = `circle(${(smooth(k) * 125).toFixed(2)}% at ${focus.x * 100}% ${focus.y * 100}%)`;

  const current = Math.round(stage);
  if (current !== themed) {
    themed = current;
    const { bg, fg } = stages[current];
    document.documentElement.style.setProperty('--fg', fg);
    document.documentElement.style.setProperty('--fg-contrast', bg);
    themeMeta.content = bg;
    indexButtons.forEach((b, i) => b.setAttribute('aria-current', i === current - FIRST_PROGRAM));
    const active = indexButtons[current - FIRST_PROGRAM];
    const list = $('.programs__index');
    if (active && list.scrollWidth > list.clientWidth) list.scrollTo({ left: active.offsetLeft - 20, behavior: 'smooth' });
  }

  const show = (el, amount, dir) => {
    el.style.opacity = amount;
    el.style.visibility = amount > 0.01 ? 'visible' : 'hidden';
    el.style.transform = calm ? '' : `translateY(${((1 - amount) * dir * 3).toFixed(2)}rem)`;
  };
  hero.style.opacity = 1 - clamp((stage - 0.1) / 0.3);
  hero.style.visibility = stage < 0.4 ? 'visible' : 'hidden';
  show(statementText, near(stage, BUST), stage < BUST ? 1 : -1);
  panels.forEach((p, i) => show(p, near(stage, FIRST_PROGRAM + i), stage < FIRST_PROGRAM + i ? 1 : -1));
  show($('.programs__index'), clamp((stage - BUST - 0.6) / 0.3) * clamp((DUNE - 0.6 - stage) / 0.3), 0);
}

// --- links, form ------------------------------------------------------------------------
const goToProgram = (i, immediate) => scrollToEl(programsTop + i * programStep + window.innerHeight * 0.2, immediate);

function goToHash(hash, immediate) {
  if (hash === '#programs') return goToProgram(0, immediate);
  if (hash === '#main') return scrollToEl(0, immediate);
  const target = document.getElementById(hash.slice(1));
  if (!target) return;
  const offset = parseFloat(getComputedStyle(target).paddingTop) - 110;
  scrollToEl(target.getBoundingClientRect().top + window.scrollY + Math.max(0, offset), immediate);
}
indexButtons.forEach((b, i) => b.addEventListener('click', () => goToProgram(i)));

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (a) {
    e.preventDefault();
    if (a.dataset.pick) $('.form select').selectedIndex = Number(a.dataset.pick);
    goToHash(a.hash);
    history.replaceState(null, '', a.hash);
    return;
  }
  const row = e.target.closest('.compare tbody tr');
  if (row) row.querySelector('a').click();
});

$('.form').addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const { name, email, program, message } = form.elements;
  const badName = !name.value.trim();
  const badEmail = !email.value.trim() || !email.validity.valid;
  name.setAttribute('aria-invalid', badName);
  email.setAttribute('aria-invalid', badEmail);
  $('.form__error').textContent = badName ? 'Add your name so we know who is writing.'
    : badEmail ? 'That email address looks incomplete.' : '';
  if (badName || badEmail) return (badName ? name : email).focus();

  const subject = `Application: ${program.value}`;
  const text = `Name: ${name.value.trim()}\nEmail: ${email.value.trim()}\nCourse: ${program.value}\n\n${message.value.trim()}`;
  window.location.href = `mailto:${contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
});

// --- entrances -----------------------------------------------------------------------------
const seen = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    target.classList.add('is-in');
    seen.unobserve(target);
  }
}, { rootMargin: '0px 0px -12% 0px' });
$$('[data-rise]').forEach((el) => seen.observe(el));

function openPage(instant) {
  if (body.classList.contains('is-open')) return;
  body.classList.add('is-open');
  body.classList.remove('is-locked');
  lenis.start();
  const d = instant ? 0 : 1.1;
  gsap.to('.hero__title .line > span', { y: 0, yPercent: 0, duration: d, stagger: instant ? 0 : 0.12, ease: 'expo.out' });
  gsap.to('.hero__foot, .nav', { opacity: 1, duration: d, delay: instant ? 0 : 0.35 });
}
gsap.set('.hero__title .line > span', { y: 0, yPercent: 115 });

// nav steps aside on the way down
let lastY = 0;
lenis.on('scroll', ({ scroll }) => {
  if (Math.abs(scroll - lastY) < 6) return;
  $('.nav').classList.toggle('is-hidden', scroll > lastY && scroll > 200);
  lastY = scroll;
});

// --- run --------------------------------------------------------------------------------------
async function boot() {
  body.classList.add('is-locked');
  lenis.stop();
  measure();

  let stage = null;
  try {
    stage = new Stage($('.webgl'), {
      calm,
      onProgress: (p) => ($('[data-loaded]').textContent = Math.round(p * 100)),
    });
    await Promise.all([stage.load(), document.fonts.ready]);
  } catch (err) {
    console.error('3D scene unavailable, showing the page without it.', err);
    stage = null;
    body.classList.add('no-webgl');
  }

  body.classList.add('is-ready');
  measure();
  addEventListener('resize', () => { measure(); stage?.resize(); });
  new ResizeObserver(measure).observe($('main'));

  let shown = stageAt(window.scrollY);
  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add((time, delta) => {
    lenis.raf(time * 1000);
    const target = stageAt(window.scrollY);
    shown += (target - shown) * (calm ? 1 : 1 - Math.exp(-delta / 110));
    if (Math.abs(target - shown) < 0.0005) shown = target;
    paint(shown, stage?.focus ?? { x: 0.7, y: 0.5 });
    if (stage) {
      stage.state.stage = shown;
      stage.tick();
    }
  });

  if (!stage) return openPage(true);

  addEventListener('pointermove', (e) => {
    stage.setPointer((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  }, { passive: true });
  // click or tap an object to blow it apart
  const onObject = (e) => !e.target.closest('a, button, input, select, textarea, label')
    && stage.overObject((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  addEventListener('click', (e) => onObject(e) && stage.burst());
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') document.documentElement.classList.toggle('on-object', onObject(e));
  }, { passive: true });
  for (const type of ['pointerup', 'pointercancel']) {
    addEventListener(type, (e) => e.pointerType === 'touch' && stage.releasePointer());
  }

  $('[data-replay]').addEventListener('click', () => stage.letters.drop());
  if (import.meta.env.DEV) Object.assign(window, { __stage: stage, __lenis: lenis });

  const jump = location.hash.length > 1 && location.hash !== '#main';
  if (calm || jump) {
    stage.letters.settleAll();
    stage.state.dissolve = 2.5;
    openPage(true);
    if (jump) goToHash(location.hash, true);
    return;
  }

  // the letters drop, stand for a moment, then go
  const skip = $('.skip');
  const intro = gsap.timeline({ onComplete: end });
  intro
    .call(() => stage.letters.drop())
    .to(stage.state, { dissolve: 1.05, duration: 2.3, ease: 'sine.in' }, 3.3)
    .to(stage.state, { dissolve: 2.5, duration: 2.4, ease: 'none' })
    .call(() => openPage(false), null, 5.5);

  const hurry = () => {
    if (intro.time() < 3.3) { stage.letters.settleAll(); intro.time(3.3); }
    intro.timeScale(2.6);
  };
  const events = ['wheel', 'touchmove', 'keydown'];
  events.forEach((e) => addEventListener(e, hurry, { passive: true }));
  skip.hidden = false;
  skip.addEventListener('click', hurry);
  function end() {
    skip.remove();
    events.forEach((e) => removeEventListener(e, hurry));
  }
}

boot();
