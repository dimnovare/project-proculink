import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { AuthShell, AuthHeading, AUTH_FOOT, AUTH_LINK, clerkAppearance } from "@/components/auth/AuthSurface";
import { ClerkAvailabilityGate } from "@/components/bridge/ClerkAvailabilityGate";
import { useCopy } from "@/i18n/useCopy";
import { PLAN_BY_ID, TRIAL_DAYS } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/sign-up",
  title: "Start your free trial — ProcuLink",
  description: `Try ProcuLink free for ${TRIAL_DAYS} days, no credit card: upload a document, check what we read beside the original, and send the data on.`,
});

/* The trial allowance in the sub-heading is read off the ladder, not typed: it is the first
   promise a new buyer reads, on a screen no pricing change would ever bring anyone back to.
   `priceCadence` is the trial tier's window ("30 days"); `orderLimit` and `flowLimit` are its allowance (C8). */
const TRIAL = PLAN_BY_ID.pilot;
// A non-breaking space before each dot, so a wrapped line never starts with one.
const TRIAL_OFFER = `Free for ${TRIAL.priceCadence}\u00a0· ${TRIAL.orderLimit} documents\u00a0· ${TRIAL.flowLimit} flows\u00a0· no credit card`;

/* The shell, the brand panel and the Clerk appearance object live in
   @/components/auth/AuthSurface and are shared with /sign-in — which is how the
   "Last used" badge fix now reaches this page. It did not before: /sign-in hid
   that badge and this file, holding its own copy of the same object, did not, so
   the clipped notch rendered on the first screen a new buyer sees. */

export default function SignUpPage() {
  const { c, rich } = useCopy("auth");
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <AuthShell variant="sign-up">
        <h1 className="text-xl font-semibold text-foreground">Sign-up is not configured</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Add the Clerk environment variables in Vercel to enable authentication.
        </p>
      </AuthShell>
    );
  }

  if (!process.env.CLERK_SECRET_KEY) {
    return (
      <AuthShell variant="sign-up">
        <h1 className="text-xl font-semibold text-foreground">Server auth is not configured</h1>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          Add CLERK_SECRET_KEY in Vercel for Production and Preview, then redeploy.
        </p>
      </AuthShell>
    );
  }

  return (
    // Same shape and same failure as /sign-in (WP-32 follow-up, F1): outside
    // (app), so the layout gate never reached it, and <SignUp/> never mounts
    // without the hosted script. Middleware does not route anyone here, but
    // every marketing "Start for free" call to action does.
    <ClerkAvailabilityGate surface="auth">
      <AuthShell variant="sign-up">
        <AuthHeading
          title={c("signUpTitle", "Start your free trial")}
          sub={c("trialOffer", TRIAL_OFFER, { days: TRIAL_DAYS, docs: String(TRIAL.orderLimit), flows: String(TRIAL.flowLimit) })}
        />
        <SignUp
          appearance={clerkAppearance}
          fallbackRedirectUrl="/onboarding/select-organization"
          signInFallbackRedirectUrl="/onboarding/select-organization"
        />
        <p className={AUTH_FOOT}>
          {rich(
            "agree",
            <>
              By creating an account you agree to the{" "}
              <Link href="/terms" className={AUTH_LINK}>
                Terms
              </Link>{" "}
              and the{" "}
              <Link href="/privacy" className={AUTH_LINK}>
                Privacy policy
              </Link>
              .
            </>,
            {
              terms: (t) => <Link href="/terms" className={AUTH_LINK}>{t}</Link>,
              privacy: (t) => <Link href="/privacy" className={AUTH_LINK}>{t}</Link>,
            },
          )}
        </p>
        <p className="mt-2 text-[14px] leading-[1.5] text-ink-muted">
          {rich(
            "talkFirst",
            <>
              Rather talk first?{" "}
              <Link href="/book-demo" className={AUTH_LINK}>
                Talk to us
              </Link>
            </>,
            { link: (t) => <Link href="/book-demo" className={AUTH_LINK}>{t}</Link> },
          )}
        </p>
      </AuthShell>
    </ClerkAvailabilityGate>
  );
}
