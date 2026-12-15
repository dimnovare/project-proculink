"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCopy } from "@/i18n/useCopy";
import { useCookieConsent } from "@/lib/cookie-consent";

const privacyLink = { color: "#1E6D29", textDecoration: "underline" } as const;

export function CookieConsentBanner() {
  const [consent, setConsent] = useCookieConsent();
  // Every visitor's first sight of the site, and consent must be informed: in their language.
  const { c, rich } = useCopy("cookies");

  // Render nothing until after hydration. The banner used to be SSR-rendered
  // (initial consent state is "unknown" on the server), which caused two real
  // bugs: (1) a click on "Accept analytics" during the hydration window hit a
  // button with no React handler attached yet — a silent no-op, so the banner
  // lingered after "accepting"; (2) returning visitors who had already chosen
  // saw the banner flash on every page load until the localStorage effect ran.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Publish the banner's occupied height as --plk-bottom-inset so bottom-pinned
  // primary action bars (upload/preview commit, mobile workshop send) can lift
  // clear of the fixed banner while it's visible. The banner is out of flow
  // (position: fixed) and reserves no layout space, so without this it overlaps
  // those bars on first visit. Reset to 0 whenever the banner is not shown —
  // no visual change once consent is chosen or when the banner never appears.
  const bannerRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const root = document.documentElement;
    const reset = () => root.style.setProperty("--plk-bottom-inset", "0px");
    const visible = mounted && consent === "unknown";
    if (!visible) {
      reset();
      return;
    }
    const el = bannerRef.current;
    if (!el) return;
    const apply = () => {
      // Occupied height from the viewport bottom = banner height + its 16px
      // bottom offset + a small breathing gap, measured live so it stays correct
      // across the compact-mobile / full-desktop variants and copy wrapping.
      const h = el.getBoundingClientRect().height;
      root.style.setProperty("--plk-bottom-inset", `${Math.ceil(h) + 16 + 10}px`);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => {
      ro.disconnect();
      reset();
    };
  }, [mounted, consent]);

  if (!mounted || consent !== "unknown") return null;

  return (
    <div
      ref={bannerRef}
      // NON-MODAL by design, and deliberately NOT focus-trapped. It carries no
      // `aria-modal`, no scrim, and does not block the page — the visitor must be
      // able to read the Privacy Policy and the page itself before choosing. A
      // focus trap here would be a WCAG 2.1.2 keyboard trap, and Escape is not
      // wired either: dismissing the banner without a choice is not a state this
      // component has (consent stays "unknown" and it reappears on next paint).
      // See src/test/dialogRegistry.ts — this is registered as kind "non-modal".
      role="dialog"
      aria-label={c("label", "Cookie consent")}
      data-plk-nonmodal="banner"
      // Compact on mobile (tighter padding, smaller gap) so the banner stays
      // ~110px tall and doesn't cover sticky action bars; roomier on sm+. On a short phone (iPhone SE) tighter still,
      // so the sign-in form above stays clear.
      className="plk-cookie-banner flex flex-wrap items-center justify-between gap-2.5 p-3.5 sm:gap-4 sm:p-[18px_20px] max-sm:[@media(max-height:640px)]:gap-1.5 max-sm:[@media(max-height:640px)]:p-2.5"
      style={{
        position: "fixed",
        bottom: "calc(16px + var(--plk-tabbar-h, 0px))",
        left: 16,
        right: 16,
        // The popover layer (tailwind.config.ts zIndex): below z-modal, so an open sheet or dialog is never covered.
        zIndex: 40,
        maxWidth: 720,
        margin: "0 auto",
        background: "#FFFFFF",
        border: "1px solid #E2E6EE",
        borderRadius: 12,
        boxShadow: "0 10px 30px rgba(11,26,47,0.12)",
      }}
    >
      {/* Compact copy on mobile — two short sentences + link. */}
      <p
        className="m-0 flex-1 basis-full text-[13.5px] leading-snug text-[#3D4A5C] sm:hidden [@media(max-height:640px)]:text-[12.5px] [@media(max-height:640px)]:leading-tight"
      >
        {rich(
          "short",
          <>
            We use cookies to keep you signed in. May we also use analytics cookies to improve ProcuLink?{" "}
            <Link href="/privacy" style={privacyLink}>Privacy Policy</Link>
          </>,
          { link: (t) => <Link href="/privacy" style={privacyLink}>{t}</Link> },
        )}
      </p>
      {/* Full copy on sm+ (desktop variant unchanged). */}
      <p
        className="hidden sm:block"
        style={{
          margin: 0,
          fontSize: 13.5,
          lineHeight: 1.6,
          color: "#3D4A5C",
          flex: "1 1 320px",
        }}
      >
        {rich(
          "long",
          <>
            ProcuLink uses functional cookies to keep you signed in, and optional analytics
            cookies to improve the product. We don&apos;t use advertising or cross-site tracking.{" "}
            <Link href="/privacy" style={privacyLink}>See our Privacy Policy</Link>.
          </>,
          { link: (t) => <Link href="/privacy" style={privacyLink}>{t}</Link> },
        )}
      </p>
      <div className="flex flex-1 gap-2 sm:flex-none">
        <button
          type="button"
          onClick={() => setConsent("functional-only")}
          className="flex-1 sm:flex-none max-sm:[@media(max-height:640px)]:!py-1.5"
          style={{
            background: "#FFFFFF",
            color: "#0B1A2F",
            border: "1px solid #C6CDDA",
            borderRadius: 6,
            padding: "8px 14px",
            fontSize: 13,
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          {c("reject", "Reject")}
        </button>
        <button
          type="button"
          onClick={() => setConsent("analytics-allowed")}
          className="flex-1 sm:flex-none max-sm:[@media(max-height:640px)]:!py-1.5"
          style={{
            background: "#0B1A2F",
            color: "#FFFFFF",
            border: "none",
            borderRadius: 6,
            padding: "8px 14px",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {c("accept", "Accept analytics")}
        </button>
      </div>
    </div>
  );
}
