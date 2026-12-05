'use client';
import { flushSync } from 'react-dom';
import { useEffect, useId, useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent, type RefObject } from 'react';
import { ArrowUp, Check, LoaderCircle, Mic, PenLine, X } from 'lucide-react';
import { OPEN_LETTER } from './open-letter';
import { cleanDictation } from '@/lib/dictation';
import { CONTACT, CONTACT_FORM } from '@/lib/site';
import { ThinkingIndicator } from '@/components/ui/thinking-indicator';
import { PillFaces } from './pill-faces';
import { SignaturePad } from './signature-pad';
import { useDictation } from './use-dictation';
import './contact-form.css';

// The contact form. It POSTs { name, contact, about, message, botcheck } to the Worker's /contact
// route (worker/contact.js), which emails Andrew through Resend.
//
// The Worker URL is NEXT_PUBLIC_CHAT_URL, set at build time (the same Worker the chat uses).
// Without it, Send opens the visitor's mail app with the message filled in, and the hint beside the
// button says so before they press it, so the form never claims a "sent" that did not happen.
// Setup: worker/CONTACT.md.
//
// Simplified 2026-11-23 (Andrew: "way too packed. too many words ... like contact me's are usually
// formatted"): the usual contact form. Name and a way to reach them side by side, the message, Send.
// Gone: the placeholder letter with its Tab key, the word count and the route diagram.
//
// One form, on the page (2026-12-02, Andrew: "don't have the full screen button top right. instead
// just make it wider depending on the screen, and include the questionnaire and the signature
// option there"). The full-screen popup and its Open button went that day, and later the same day
// a popup came back in another shape: the header's Contact me fires OPEN_LETTER, this same card
// lifts into a modal (useLetterPopup, at the end of this file) and the page glides to #contact
// behind it (header.tsx). What moved from the old popup onto the card itself:
//   "I'm looking for": a row of lettered chips, any number, sent in the Worker's `about` field as
//     "Looking for: ...", so the Worker needed no new field for it. The last opens a box to say more.
//   the signature: a dashed "Sign here (optional)" pill under the message opens the pad in place
//     (signature-pad.tsx), no popup. The PNG goes as `signature` and the Worker attaches it. A Worker
//     from before the signature refuses the larger request (413), so that one case is sent again
//     without it and the sent line says so. Only through the Worker: a mail app cannot carry it.
// A sheet of letter paper (2026-12-02, Andrew: "It should be long ways vertically. Your name and
// email/phone on top, below it I'm looking for, and then below that the message with dictate bottom
// right in the box lightly, and then sign here underneath, left aligned"). One portrait column at
// every width, in that order, which is also the tab order. It replaced, the same day, a wide card
// split in two. Send is a round green arrow at the end of the message box, beside Dictate, like
// iMessage's composer ("have the send be like an iPhone messaging system ... with a green button,
// white arrow"). Send in the card's top right was tried too: it read as a header control, and a
// keyboard reached it before or after every field, never where the eye expects it.
//
// A way to write back and a message are required; the name is not, and a blank one goes out as
// CONTACT_FORM.anonName because the Worker wants one for the subject line.
//
// Validation runs twice: here for instant feedback, and in the Worker, which is the one that
// counts. The limits match worker/contact.js. Nothing is marked wrong until Send is pressed; from
// then on each message under a field updates as they fix it.
//
// Suspended (Andrew 2026-10-31): past the Worker's daily cap the form goes grey and unusable under
// an "Email suspended" chip. It asks on load (GET /contact) and also believes a refused send, so
// someone who had it open keeps what they typed.
//
// Sending (Andrew 2026-10-31): CONTACT_FORM.steps name the Worker's checks in order. The Worker
// answers all at once, so the steps run on a timer, describing the work and not reporting it. The
// green check and the ding wait for the Worker's real yes.
//
// Dictation (2026-11-01): the session lives in use-dictation.ts and the cleanup in lib/dictation.ts.
// This file only says where the words go. The mic shows only where the browser has speech
// recognition, so Firefox gets a form with no button, and typing always works. Setting a controlled
// textarea's value clears the browser's undo history, so Ctrl+Z will not undo a dictation.
//
// Used by: app/sections/contact.tsx.
// Uses: contact-form.css (prefix cf-), SignaturePad, PillFaces, useDictation and OPEN_LETTER (this
// folder), cleanDictation (lib/dictation.ts), the words in CONTACT_FORM (lib/site.ts).
// In this file: small helpers (reachKind, check, mailtoFor, ding), then ContactForm, then
// useLetterPopup, the hook that lifts the card into a modal.

// Inlined at build time, like the chat's ENDPOINT in components/chat/chat-panel.tsx.
const ENDPOINT = process.env.NEXT_PUBLIC_CHAT_URL ?? '';
const STEP_MS = 650; // long enough to read a step; the whole list always shows, however fast the Worker is
const { steps: STEPS, dictation: SAY } = CONTACT_FORM;
const LIVE_WORDS = 140; // characters of unsettled speech to show, the newest ones

// TypeScript: Record<Field, string> is an object with exactly these three keys, each a string.
// Partial<...> makes every key optional, so Errors holds a message only for the fields that are
// wrong. Status.kind is a union of string literals: one of these five words, nothing else.
type Field = 'name' | 'contact' | 'message';
type Values = Record<Field, string>;
type Errors = Partial<Record<Field, string>>;
type Status = { kind: 'idle' | 'sending' | 'sent' | 'handoff' | 'error'; text: string };

const EMPTY: Values = { name: '', contact: '', message: '' };
// A way to write back is required: an email address or a phone number (7 to 15 digits).
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_SHAPE = /^[+(]?\d[\d\s().-]*$/;
/** What the text is shaped like: an email address, a phone number, or neither yet. */
const reachKind = (text: string): 'email' | 'phone' | null => {
  const t = text.trim();
  if (EMAIL_SHAPE.test(t)) return 'email';
  const digits = t.replace(/\D/g, '').length;
  return PHONE_SHAPE.test(t) && digits >= 7 && digits <= 15 ? 'phone' : null;
};
const reachable = (text: string) => reachKind(text) !== null;
const FIELDS: Field[] = ['name', 'contact', 'message'];
const LOOKING = CONTACT_FORM.looking;
const OTHER = LOOKING.options[LOOKING.options.length - 1]; // the last answer opens a box to say more
/** The quiz answers, as the one line the Worker's `about` field carries. */
const lookingLine = (picked: readonly string[], more: string) =>
  picked.length ? `${LOOKING.sentAs} ${picked.map(o => (o === OTHER && more.trim() ? `${o} (${more.trim()})` : o)).join(', ')}` : '';
const LETTERS = 'ABCDEFGHIJ';
// The red asterisk on a required field (the field itself carries aria-required).
const REQ = <span className="cf-req" aria-hidden="true"> *</span>;
const E = CONTACT_FORM.errors;

const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;

// Validates the three fields and returns a message for each one that fails (an empty object
// means all good). Called on Send, and again per keystroke once a field has been marked.
function check(v: Values): Errors {
  const errors: Errors = {};
  const message = v.message.trim();
  const contact = v.contact.trim();
  if (v.name.trim().length > 100) errors.name = E.name;
  if (contact.length > 200) errors.contact = E.contact;
  else if (!reachable(contact)) errors.contact = E.contactNeeded;
  if (message.length < 10) errors.message = E.messageShort(wordCount(message));
  else if (message.length > 5000) errors.message = E.messageLong;
  return errors;
}

// The no-Worker path: a mailto link carrying the subject and the message, signed with what they
// typed so a reply has somewhere to go.
function mailtoFor(v: Values, about: string) {
  const sign = [v.name.trim(), v.contact.trim(), about].filter(Boolean).join('\n');
  const body = `${v.message.trim()}\n\n${sign}`;
  return `mailto:${CONTACT.email}?subject=${encodeURIComponent(CONTACT.mailSubject)}&body=${encodeURIComponent(body)}`;
}

// A small bell, made here and not downloaded: a high sine and its octave, fading in 0.7 seconds.
// Web Audio: each oscillator (the tone, in Hz) feeds a gain node (its volume), which feeds the
// speakers. The pairs in the loop are [frequency, peak volume]. Called by onSubmit on a real yes.
function ding(audio: AudioContext) {
  const now = audio.currentTime;
  for (const [frequency, peak] of [[1320, 0.16], [2640, 0.05]]) {
    const tone = audio.createOscillator();
    const level = audio.createGain();
    tone.frequency.value = frequency;
    level.gain.setValueAtTime(0.0001, now);
    level.gain.exponentialRampToValueAtTime(peak, now + 0.008);
    level.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
    tone.connect(level).connect(audio.destination);
    tone.start(now);
    tone.stop(now + 0.72);
  }
  window.setTimeout(() => void audio.close(), 900);
}

// The form on the contact page (contact.tsx). Ids come from useId, so they are unique on the page.
// Pattern: useId gives a string that is the same on the server and in the browser, which a
// random id would not be; fid('name') builds each field's id from it.
// How the body is laid out: state and refs first, then the effects, then the handlers (onChange,
// onSubmit), then the JSX in named pieces (mic, send, letterBox, who, quiz, sign), put together
// at the bottom.
export function ContactForm() {
  const uid = useId();
  const fid = (name: string) => `${uid}cf-${name}`;
  const [values, setValues] = useState<Values>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<Status>({ kind: 'idle', text: '' });
  const [suspended, setSuspended] = useState(false);
  const [step, setStep] = useState(0);
  // The quiz answers that are ticked, in the order the options are listed, and what they wrote
  // under the last one ("Something else").
  const [looking, setLooking] = useState<string[]>([]);
  const [more, setMore] = useState('');
  const moreRef = useRef<HTMLInputElement>(null);
  // Ticks or unticks one answer. Rebuilding the list from LOOKING.options keeps it in listed order.
  const toggleLooking = (option: string) => {
    const on = !looking.includes(option);
    setLooking(LOOKING.options.filter(o => (o === option ? on : looking.includes(o))));
    // Ticking "Something else" opens its box and puts the caret in it.
    if (option === OTHER && on) requestAnimationFrame(() => moreRef.current?.focus());
  };
  // The pad is open (it stays open once opened, so a half-drawn name is never hidden), the drawn
  // signature as a PNG data URL or null, and padKey, which wipes the pad after a send.
  const [signing, setSigning] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);
  const [padKey, setPadKey] = useState(0);
  const botRef = useRef<HTMLInputElement>(null);
  // Pattern: a ref per field, kept in one object, so a failed submit can move focus to the first bad field.
  const messageBox = useRef<HTMLTextAreaElement>(null);
  const refs = { name: useRef<HTMLInputElement>(null), contact: useRef<HTMLInputElement>(null), message: messageBox };
  const { sheetRef, popped, ghost } = useLetterPopup(refs.name);

  // A dictated write that React has not put on screen yet. Speech events can outrun a render, so
  // this is the newest text until then, and it carries the caret, because setting a textarea's
  // value sends the caret to the end.
  const unpainted = useRef<{ text: string; caret: number } | null>(null);

  const sending = status.kind === 'sending';
  const locked = sending || suspended;

  // The hook owns the speech session; these callbacks are how it reaches the message box. `read`
  // gives it the current text and caret, `write` is called with the new text as words arrive.
  const dictation = useDictation({
    clean: cleanDictation,
    read: () => {
      const box = messageBox.current;
      if (!box) return null;
      const value = unpainted.current?.text ?? box.value;
      if (unpainted.current) return { value, start: unpainted.current.caret, end: unpainted.current.caret };
      return { value, start: box.selectionStart, end: box.selectionEnd };
    },
    write: (text, caret) => {
      unpainted.current = { text, caret };
      setValues(prev => ({ ...prev, message: text }));
      if (touched.message || text.trim().length > 5000) setErrors(prev => ({ ...prev, message: check({ ...values, message: text }).message }));
      if (status.kind === 'error' || status.kind === 'handoff') setStatus({ kind: 'idle', text: '' });
    },
  });
  const { finish: finishDictation } = dictation;
  const listening = dictation.state === 'listening';
  const live = dictation.interim.length > LIVE_WORDS ? `...${dictation.interim.slice(-LIVE_WORDS)}` : dictation.interim;

  // The mic goes off when the form locks: on a send, or when the daily limit turns out to be spent.
  useEffect(() => {
    if (locked) finishDictation();
  }, [locked, finishDictation]);

  // Pattern: useLayoutEffect runs after React updates the page and before it paints, so the caret
  // never visibly jumps. It runs on every render and waits until the box shows the dictated text.
  useLayoutEffect(() => {
    const box = messageBox.current;
    const wrote = unpainted.current;
    if (!box || !wrote || box.value !== wrote.text) return;
    unpainted.current = null;
    box.setSelectionRange(wrote.caret, wrote.caret);
    // Setting the caret does not scroll to it, so keep the new words in a long letter on screen.
    box.scrollTop = (box.scrollHeight - box.clientHeight) * (wrote.caret / wrote.text.length);
  });

  // On mount, ask the Worker whether email is suspended. The cleanup aborts the request if the
  // form unmounts first (AbortController: see components/chat/chat-panel.tsx).
  useEffect(() => {
    if (!ENDPOINT) return;
    const ask = new AbortController();
    fetch(`${ENDPOINT.replace(/\/+$/, '')}/contact`, { signal: ask.signal })
      .then(res => res.json() as Promise<{ suspended?: boolean }>)
      .then(body => { if (body.suspended) setSuspended(true); })
      .catch(() => {}); // no answer: leave it open, and a refused send still flips it
    return () => ask.abort();
  }, []);

  // Walks the steps while sending, and rests on the last one if the Worker takes longer.
  useEffect(() => {
    if (!sending) return;
    const timer = window.setInterval(() => setStep(now => Math.min(now + 1, STEPS.length - 1)), STEP_MS);
    return () => window.clearInterval(timer);
  }, [sending]);

  // Pattern: controlled inputs. React state holds each value and the input shows what state says.
  // onChange is a function that returns a function: onChange('name') makes the handler for the
  // name field, so one definition serves all three (`[field]: value` sets the key named by field).
  const onChange = (field: Field) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    // Typing takes over from dictation, and what they typed stands.
    dictation.cancel();
    unpainted.current = null;
    const next = { ...values, [field]: event.target.value };
    // The updater form: a dictated write still on its way must not be lost to this keystroke.
    setValues(prev => ({ ...prev, [field]: next[field] }));
    if (touched[field]) setErrors(prev => ({ ...prev, [field]: check(next)[field] }));
    if (status.kind === 'error' || status.kind === 'handoff') setStatus({ kind: 'idle', text: '' });
  };
  // Marks every field as checked, shows the messages and moves focus to the first bad field.
  // Called by onSubmit, for our own check and for fields the Worker refuses.
  const showFieldErrors = (found: Errors) => {
    setErrors(found);
    setTouched({ name: true, contact: true, message: true });
    setStatus({ kind: 'error', text: E.fix });
    const first = FIELDS.find(field => found[field]);
    if (first) refs[first].current?.focus();
  };

  // Send. In order: validate; with no Worker, hand over to the mail app; otherwise POST the
  // letter and wait for both the answer and the step list's timer (Promise.all), then show sent,
  // suspended, rate limited, the Worker's field errors, or a plain failure.
  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); // no page reload: the browser would otherwise navigate to the form's action
    if (locked) return;
    // Send while still talking: the words on screen go too, so read the text after they land.
    finishDictation();
    const letter = unpainted.current ? { ...values, message: unpainted.current.text } : values;
    const found = check(letter);
    if (Object.keys(found).length) { showFieldErrors(found); return; }
    if (!ENDPOINT) {
      // Values stay in the form, in case the mail app did not open.
      window.location.href = mailtoFor(letter, lookingLine(looking, more));
      setStatus({ kind: 'handoff', text: CONTACT_FORM.handoff });
      return;
    }
    // Browsers only allow sound that starts from a press, so the bell is readied here and rung
    // after the answer. No audio on this device just means no ding.
    let audio: AudioContext | null = null;
    try { audio = new AudioContext(); void audio.resume(); } catch { audio = null; }
    setStep(0);
    setStatus({ kind: 'sending', text: '' });
    try {
      const everyStep = new Promise(done => window.setTimeout(done, STEP_MS * STEPS.length));
      const post = (withSignature: boolean) => fetch(`${ENDPOINT.replace(/\/+$/, '')}/contact`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...letter, name: letter.name.trim() || CONTACT_FORM.anonName, about: lookingLine(looking, more),
          ...(withSignature && signature ? { signature } : {}), botcheck: botRef.current?.value ?? '',
        }),
      });
      let [res] = await Promise.all([post(true), everyStep]);
      // A Worker from before the signature refuses the larger request: send the letter without it.
      let unsigned = false;
      if (res.status === 413 && signature) { unsigned = true; res = await post(false); }
      const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: { type?: string; fields?: Record<string, string> } } | null;
      if (res.ok && body?.ok) {
        if (audio) { ding(audio); audio = null; }
        setValues(EMPTY);
        setTouched({});
        setErrors({});
        setLooking([]);
        setMore('');
        setSigning(false);
        setSignature(null);
        setPadKey(key => key + 1);
        setStatus({ kind: 'sent', text: unsigned ? CONTACT_FORM.sentUnsigned : CONTACT_FORM.sent });
        return;
      }
      if (body?.error?.type === 'suspended') { setSuspended(true); setStatus({ kind: 'idle', text: '' }); return; }
      if (res.status === 429) { setStatus({ kind: 'error', text: E.rate }); return; }
      // The Worker named the bad fields: show them in our own words (the honeypot is never named).
      const named = body?.error?.fields ?? {};
      const server: Errors = {};
      if (named.name) server.name = E.name;
      if (named.contact) server.contact = E.contact;
      if (named.message) server.message = letter.message.trim().length > 5000 ? E.messageLong : E.messageShort(wordCount(letter.message));
      if (res.status === 400 && Object.keys(server).length) { showFieldErrors(server); return; }
      setStatus({ kind: 'error', text: E.failed });
    } catch {
      setStatus({ kind: 'error', text: E.failed });
    } finally {
      void audio?.close();
    }
  };

  // "Send another" on the sent screen: back to the empty form, caret in the name field.
  const again = () => {
    setStatus({ kind: 'idle', text: '' });
    requestAnimationFrame(() => refs.name.current?.focus());
  };

  // The props all three fields share, as one object; `{...common('name')}` on an input spreads
  // them on as if each had been written out.
  const common = (id: Field) => ({
    id: fid(id),
    name: id,
    value: values[id],
    onChange: onChange(id),
    disabled: locked,
    'aria-invalid': errors[id] ? true : undefined,
    'aria-describedby': `${fid(id)}-error`,
  });

  // Pattern: JSX kept in variables. Each piece below is built here and placed in `full` further
  // down. `cond && (<x />)` gives the element when cond is true and false otherwise, and React
  // renders false as nothing, so this is the usual way to write "show this only if".
  const mic = dictation.supported && (
    <>
      {/* Pressing keeps the caret in the letter: without this the box would blur, and leaving it
          empty would flag it before a word is said. Quiet until hovered, focused or listening
          (Andrew 2026-12-02: "dictate bottom right in the box lightly"). */}
      <button
        type="button" className="cf-mic" data-on={listening ? '' : undefined} disabled={locked}
        aria-describedby={fid('dictate-privacy')}
        onMouseDown={event => event.preventDefault()} onClick={dictation.toggle}
      >
        <Mic size={16} aria-hidden="true" />{dictation.state === 'off' ? SAY.start : SAY.stop}
      </button>
      {/* One steady line for screen readers: reading out each word into an open mic would dictate
          the screen reader, so the live words are not announced. */}
      <output className="cf-dictate-status" data-on={listening ? '' : undefined} data-note={dictation.note ? '' : undefined}>
        {dictation.note ? SAY[dictation.note] : listening ? SAY.listening : ''}
      </output>
    </>
  );
  // Where speech goes: shown while the mic is on, and read to a screen reader before that.
  const micNote = dictation.supported && (
    <div className="cf-dictate-notes">
      {live && <p className="cf-dictate-live">{live}</p>}
      <p className={listening ? 'cf-field-hint cf-privacy' : 'sr-only'} id={fid('dictate-privacy')}>{SAY.privacy}</p>
    </div>
  );
  const honeypot = (
    // Off screen and out of the tab order, so only a bot fills it.
    <div className="cf-bot" aria-hidden="true">
      <label htmlFor={fid('botcheck')}>{CONTACT_FORM.botcheck}</label>
      <input ref={botRef} id={fid('botcheck')} name="botcheck" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
    </div>
  );
  // iMessage's send: a green circle with a white up arrow, on the site's ink outline and lip
  // (.press). Icon only, so the name is the label; while sending it spins (still under reduced
  // motion) and says "Sending".
  const send = (
    <button className="press cf-send" type="submit" disabled={locked} aria-label={sending ? CONTACT_FORM.sending : CONTACT_FORM.send} title={CONTACT_FORM.send}>
      {sending ? <LoaderCircle className="cf-spin" size={22} strokeWidth={2.75} aria-hidden="true" /> : <ArrowUp size={24} strokeWidth={3} aria-hidden="true" />}
    </button>
  );
  // The message box is a composer: the textarea, then a bar inside the same outline with what
  // the mic is doing on the left and Dictate and Send at the bottom right. A bar under the text,
  // not buttons laid over it, so a long letter never runs underneath them.
  const letterBox = (
    <div className="cf-field cf-letter" data-invalid={errors.message ? '' : undefined}>
      <label className="cf-label" htmlFor={fid('message')}>{CONTACT_FORM.message}{REQ}</label>
      <div className="cf-compose">
        <textarea {...common('message')} ref={refs.message} rows={8} maxLength={5000} aria-required="true" placeholder={CONTACT_FORM.format} />
        <div className="cf-compose-bar">
          {mic}
          {send}
        </div>
      </div>
      <p className="cf-error" id={`${fid('message')}-error`}>{errors.message ?? ''}</p>
    </div>
  );
  // Who they are and how to reach them, side by side. A leaf chip confirms once the text is shaped
  // like an email address or a phone number.
  const kind = reachKind(values.contact);
  const who = (
    <div className="cf-pair">
      <div className="cf-field" data-invalid={errors.name ? '' : undefined}>
        <label className="cf-label" htmlFor={fid('name')}>{CONTACT_FORM.name}</label>
        <input {...common('name')} ref={refs.name} type="text" autoComplete="name" maxLength={100} placeholder={CONTACT_FORM.namePlaceholder} />
        <p className="cf-error" id={`${fid('name')}-error`}>{errors.name ?? ''}</p>
      </div>
      <div className="cf-field cf-reach" data-invalid={errors.contact ? '' : undefined}>
        <label className="cf-label" htmlFor={fid('contact')}>{CONTACT_FORM.contact}{REQ}</label>
        <div className="cf-reach-box">
          <input {...common('contact')} ref={refs.contact} type="text" inputMode="email" autoComplete="email" maxLength={200} aria-required="true" placeholder={CONTACT_FORM.contactPlaceholder} />
          {kind && (
            <output className="cf-verify" data-ok="">
              <Check size={14} aria-hidden="true" />
              {CONTACT_FORM.verify[kind]}
            </output>
          )}
        </div>
        <p className="cf-error" id={`${fid('contact')}-error`}>{errors.contact ?? ''}</p>
      </div>
    </div>
  );
  const progress = sending && <ThinkingIndicator className="cf-progress" words={[STEPS[step]]} />;
  const statusLine = (
    <p className="cf-status" role="status" aria-live="polite" data-kind={status.kind}>
      {status.kind === 'sent' && <Check size={18} aria-hidden="true" />}
      {status.text}
    </p>
  );

  // "I'm looking for": one question, lettered like a quiz; any number of answers (real
  // checkboxes, each label the whole chip). The last, "Something else", opens a box to say more.
  const quiz = (
    <fieldset className="cf-quiz" disabled={locked}>
      <legend className="cf-label">{LOOKING.label}</legend>
      <div className="cf-answers">
        {LOOKING.options.map((option, i) => (
          <label key={option} className="cf-answer">
            <input className="cf-answer-box" type="checkbox" name="looking" value={option} checked={looking.includes(option)} onChange={() => toggleLooking(option)} />
            <span className="cf-answer-key" aria-hidden="true">{LETTERS[i]}</span>
            <span className="cf-answer-text">{option}</span>
          </label>
        ))}
      </div>
      {looking.includes(OTHER) && (
        <input
          ref={moreRef} className="cf-more" type="text" value={more} maxLength={120} disabled={locked}
          aria-label={LOOKING.more} placeholder={LOOKING.more} onChange={event => setMore(event.target.value)}
        />
      )}
    </fieldset>
  );
  // Sign it by hand, if they like: the pill opens the pad right here, under the message. Only
  // through the Worker; without one, Send hands the letter to a mail app, which cannot carry it.
  const sign = ENDPOINT && (
    signing
      ? <SignaturePad onChange={setSignature} disabled={locked} labels={CONTACT_FORM.sign} resetKey={padKey} />
      : (
        <button type="button" className="cf-sign" disabled={locked} onClick={() => setSigning(true)}>
          <PenLine size={16} aria-hidden="true" />{CONTACT_FORM.sign.add}
        </button>
      )
  );

  // One column, top to bottom (2026-12-02): who, what they are after, the message with Dictate
  // and Send in it, then the signature. The sending steps and the status line sit right under
  // the message box, beside the Send they answer.
  const full = (
    <>
      {who}
      {quiz}
      {letterBox}
      {micNote}
      <div className="cf-foot">
        {progress}
        {!ENDPOINT && <p className="cf-hint">{CONTACT_FORM.viaMail}</p>}
        {statusLine}
      </div>
      {sign}
      {honeypot}
    </>
  );

  const required = <p className="cf-required" aria-hidden="true"><span>*</span> {CONTACT_FORM.required}</p>;
  const chip = (
    // The live region stays mounted so a screen reader hears the chip when it appears.
    <output>
      {suspended && <span className="cf-chip"><span className="cf-chip-dot" aria-hidden="true" />{CONTACT_FORM.suspended}</span>}
    </output>
  );
  const body = status.kind === 'sent' ? (
    <div className="cf-sent">
      {/* Focus moves here when it mounts, so a keyboard user is not left on Send, which is gone. */}
      <p className="display cf-sent-title" tabIndex={-1} ref={el => el?.focus()}>{CONTACT_FORM.sentTitle}</p>
      {statusLine}
      <button type="button" className="pill pill-light cf-again" onClick={again}><PillFaces>{CONTACT_FORM.again}</PillFaces></button>
    </div>
  ) : full;

  // The site's one card (.ink-card in app/globals.css), in paper, inside the <dialog> that lets
  // the same card pop up (useLetterPopup, below). No stamp and no Open button (2026-12-02).
  return (
    <>
      <dialog
        ref={sheetRef} className="cf-sheet" open aria-labelledby={fid('title')}
        data-lenis-prevent={popped ? '' : undefined} onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      >
        <form className="cf cf-page ink-card" data-fill="paper" onSubmit={onSubmit} noValidate aria-labelledby={fid('title')} aria-busy={sending} data-suspended={suspended ? '' : undefined}>
          <div className="cf-head">
            <h3 className="cf-title" id={fid('title')}>{CONTACT_FORM.heading.replace(/^Or w/, 'W')}</h3>
            {chip}
            {required}
            {/* Only in the popup (contact-form.css): the visible way out besides Esc. */}
            <button type="button" className="press cf-close" aria-label={CONTACT_FORM.close} onClick={() => sheetRef.current?.close()}>
              <X size={20} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
          {body}
        </form>
      </dialog>
      {/* Holds the card's place on the page while it is up in the popup, so the section behind
          keeps its height and the glide lands where the card will come back. */}
      {ghost > 0 && <div className="cf-ghost" style={{ blockSize: ghost }} aria-hidden="true" />}
    </>
  );
}

// The letter as a popup (2026-12-02, Andrew: "Maybe the Contact me comes up as a popup and then in
// the background the page scrolls down to Let's compare notes"). The header's Contact me and the
// chat fire OPEN_LETTER; the header glides the page to #contact behind it (header.tsx), and this
// lifts the card itself into a modal. Not a second copy: the card always sits in a <dialog>,
// shown in place (the `open` attribute, laid out as if the dialog were not there), and
// showModal() raises that same element into the top layer, so the name, the picks, the half
// written message, the signature's canvas and a send in progress are simply the same ones on the
// page when it closes, and a send counts once. showModal gives the rest: the page behind goes
// inert, Esc closes. On close it drops back into the page; focus goes back to Contact me, or, if
// that has stepped aside because Contact is on screen (header.tsx, data-here), to the field they
// were in. The first form on the page answers (`handled`), so the header can tell a page with no
// letter on it and go home to one instead.
// Called once, by ContactForm, with the name field's ref. Returns the dialog's ref, whether it is
// up as a popup (popped) and the placeholder's height in px (ghost, 0 when not needed).
// flushSync makes React apply the state change before the next line runs (see chat-dock.tsx).
type LetterEvent = Event & { handled?: boolean };
function useLetterPopup(first: RefObject<HTMLInputElement | null>) {
  const sheetRef = useRef<HTMLDialogElement>(null);
  const [popped, setPopped] = useState(false);
  const [ghost, setGhost] = useState(0);
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    let last: HTMLElement | null = null;
    const track = (event: FocusEvent) => { const el = event.target as HTMLElement; if (!el.matches('.cf-close')) last = el; };
    const open = (event: Event) => {
      const ask = event as LetterEvent;
      if (ask.handled) return;
      ask.handled = true;
      if (sheet.matches(':modal')) return;
      // The placeholder goes in before the card leaves, so the page never shortens under the
      // header's jump (a shorter page clamped it short of the section).
      const height = Math.round(sheet.firstElementChild?.getBoundingClientRect().height ?? 0);
      flushSync(() => setGhost(height));
      // showModal() refuses a dialog already open in place, so it closes quietly first.
      sheet.removeAttribute('open');
      sheet.showModal();
      setPopped(true);
      first.current?.focus({ preventScroll: true }); // the name, not the close button showModal picks
    };
    const closed = () => {
      if (sheet.open) return; // a late close from the quiet one above, with the popup still up
      sheet.setAttribute('open', ''); // back in place on the page
      setPopped(false);
      setGhost(0);
      // The browser has put focus back on Contact me. If that pill has stepped aside, it is out of
      // the tab order, so go back into the letter instead.
      requestAnimationFrame(() => {
        const back = document.activeElement;
        if (!back || back === document.body || back.closest('[aria-hidden="true"]')) (last ?? first.current)?.focus({ preventScroll: true });
      });
    };
    sheet.addEventListener('focusin', track);
    sheet.addEventListener('close', closed);
    window.addEventListener(OPEN_LETTER, open);
    return () => {
      sheet.removeEventListener('focusin', track);
      sheet.removeEventListener('close', closed);
      window.removeEventListener(OPEN_LETTER, open);
    };
  }, [first]);
  return { sheetRef, popped, ghost };
}


export default ContactForm;
