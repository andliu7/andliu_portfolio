import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { CONTACT, MICROCOPY, RESUME, sectionAttrs } from '@/lib/site';
import { FlipHeading } from '@/components/site/flip-heading';
import { FlipLink } from '@/components/ui/flip-links';
import { SocialButton, socialKind } from '@/components/site/social-button';
import { StackBand } from '@/components/site/stack-band';
import { ContactForm } from '@/components/site/contact-form';
import { TextBlockAnimation } from '@/components/ui/text-block-animation';
import { PillFaces } from '@/components/site/pill-faces';
import CopyEmail from '../copy-email';
import './contact.css';

// The contact page (SITE-PLAN.md 4.9). Rethink 2026-11-03 ("one day, scrolled"): contact is
// twilight, so nothing here is boxed but the letter. The eyebrow, the crushed headline and the
// one-tap way to reach him (the invitation, Copy email, the address, GitHub, LinkedIn
// and the résumé; the Email me pill left on 2026-11-19, the address itself opens a draft) stand
// straight on the berry sky in paper and apricot type. The form is the one
// card (.ink-card, components/site/contact-form.tsx): name and contact side by side, the message,
// Send (2026-11-23; the envelope and paper plane toys left with the letter's extras). It used to be a blue form box inside a big apricot box; Andrew: it did not
// fit the rest of the site. The sitemap and copyright live in the site footer
// (components/site/footer.tsx). Each link appears once.
//
// FooterCard is exported for About; its signature is fixed:
//   variant 'home'   the page, then the "Résumé below" cue
//   variant 'about'  the page with a pill back to the home page (MICROCOPY.backHome), then the
//                    stack band, which has no other place on About
//
// Used by: app/page.tsx (the default export, Contact) and app/about/page.tsx (FooterCard).
// Uses: ContactForm, CopyEmail (app/copy-email.tsx), SocialButton, StackBand, CONTACT in
// lib/site.ts. A server component; the form and the copy button are its client pieces.

// It sorts CONTACT.links into three: the résumé (its own pill), the mail link (the big address)
// and the rest (GitHub, LinkedIn: a SocialButton when socialKind knows the site, else a FlipLink).

export function FooterCard({ variant }: { variant: 'home' | 'about' }) {
  const resume = CONTACT.links.find(link => link.href === RESUME);
  const mail = CONTACT.links.find(link => link.href.startsWith('mailto:'));
  const links = CONTACT.links.filter(link => link !== resume && link !== mail);
  // Email me and the address open a draft with the subject already filled in (2026-10-20).
  const mailto = `${mail?.href ?? `mailto:${CONTACT.email}`}?subject=${encodeURIComponent(CONTACT.mailSubject)}`;
  return (
    // A fragment (<>...</>): the page and what follows it are siblings in the section, no wrapper.
    <>
    {/* No fill and no data-ground: it takes the section's sky (berry at home, ink on About). */}
    <div className="ct-card">
      <div className="ct-body">
        <TextBlockAnimation as="span" className="eyebrow">{CONTACT.eyebrow}</TextBlockAnimation>
        <FlipHeading id="contact-title" text={CONTACT.headline} max={170} />
        <div className="ct-split">
          {/* The quick way, on the sky: one column beside the letter on a wide screen, above it on a phone. */}
          <div className="ct-reach">
            <TextBlockAnimation as="p" className="ct-invite" delay={0.2}>{CONTACT.invite}</TextBlockAnimation>
            <div className="row-actions ct-actions">
              {/* Email me is gone (2026-11-19): the letter itself is right here now. */}
              <CopyEmail email={CONTACT.email} />
            </div>
            <p className="ct-email">
              <a className="display ct-mail" href={mailto}>{CONTACT.email}</a>
            </p>
            <ul className="ct-links">
              {links.map(link => {
                const kind = socialKind(link.href);
                return (
                  <li key={link.label} className="ct-pill">
                    {kind
                      ? <SocialButton className="ct-social" href={link.href} label={link.label} kind={kind} extra={CONTACT.handles[kind]} />
                      : <FlipLink href={link.href} external={link.external}>{link.label}</FlipLink>}
                  </li>
                );
              })}
              {resume && (
                <li>
                  <a className="pill pill-light press ct-resume" href={resume.href} target="_blank" rel="noreferrer">
                    {resume.label} <ArrowUpRight size={18} aria-hidden="true" />
                  </a>
                </li>
              )}
            </ul>
          </div>
          {/* The form, the only one on the site (2026-12-02: the popup is gone). The header's
              Contact me scrolls here (header.tsx). */}
          <ContactForm />
        </div>
      </div>
      {variant === 'about' && (
        <a className="pill pill-light ct-home" href="/"><ArrowLeft size={16} aria-hidden="true" /> {MICROCOPY.backHome}</a>
      )}
    </div>
    {variant === 'about' && <StackBand className="ct-band" />}
    {/* "Résumé below", the cue under the page: a pill and a bobbing arrow in apricot. Home only. */}
    {variant === 'home' && (
      <div className="ct-cue">
        <a className="pill ct-down" href="#resume"><PillFaces>{CONTACT.down}</PillFaces></a>
        <svg className="ct-arrow" width="36" height="44" viewBox="0 0 36 44" aria-hidden="true">
          <path d="M18 2 V38 M4 26 L18 40 L32 26" fill="none" stroke="var(--apricot)" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M18 2 V38 M4 26 L18 40 L32 26" fill="none" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    )}
    </>
  );
}

// The landing page's section: the section attributes for 'contact', then the home variant.
export default function Contact() {
  return (
    <section {...sectionAttrs('contact')} className="contact" aria-labelledby="contact-title">
      {/* The first stars of the evening, carried on into the résumé's night sky (Andrew 2026-10-17:
          "basically the same background"). No fade here, so it runs on without a jump.
          No longer true as of 2026-12-04: no star element is rendered here; the sky is the shared
          ground (components/site/ground.tsx). */}
      {/* The frame: the page and the cue together (contact.css). */}
      <div className="ct-frame">
        <FooterCard variant="home" />
      </div>
    </section>
  );
}
