import { ClerkProvider } from "@clerk/nextjs";
import { deDE, frFR, plPL } from "@clerk/localizations";
import type { ComponentProps } from "react";
import { AnalyticsIdentify } from "@/components/analytics/AnalyticsIdentify";
import { useCopy } from "@/i18n/useCopy";
import type { Locale } from "@/i18n/locales";

type LocalizationResource = NonNullable<ComponentProps<typeof ClerkProvider>["localization"]>;

// Clerk publishes no Estonian, so the lines a visitor meets on the sign-in and sign-up forms are written here;
// anything else Clerk shows stays English. Part of the native read with messages/et.json.
const etEE: LocalizationResource = {
  socialButtonsBlockButton: "Jätka teenusega {{provider|titleize}}",
  dividerText: "või",
  formButtonPrimary: "Jätka",
  backButton: "Tagasi",
  formFieldLabel__emailAddress: "E-posti aadress",
  formFieldInputPlaceholder__emailAddress: "Sisestage oma e-posti aadress",
  formFieldLabel__password: "Parool",
  formFieldAction__forgotPassword: "Unustasite parooli?",
  formFieldLabel__firstName: "Eesnimi",
  formFieldLabel__lastName: "Perekonnanimi",
  formFieldHintText__optional: "Valikuline",
  signIn: {
    start: { actionText: "Kontot pole?", actionLink: "Registreeru" },
    password: { actionLink: "Kasuta muud viisi" },
    emailCode: { formTitle: "Kinnituskood", resendButton: "Koodi ei tulnud? Saada uuesti" },
  },
  signUp: {
    start: { actionText: "Kas teil on juba konto?", actionLink: "Logi sisse" },
    emailCode: {
      formSubtitle: "Sisestage kinnituskood, mis saadeti teie e-posti aadressile",
      resendButton: "Koodi ei tulnud? Saada uuesti",
    },
  },
};

// The packs are typed against another patch of @clerk/shared than @clerk/nextjs's (they differ only in admin SSO
// screens), so they are cast here, once.
const pack = (resource: unknown) => resource as LocalizationResource;
/** Clerk's forms in the site's language (src/i18n/request.ts); English is Clerk's own default. */
const CLERK_LOCALIZATION: Partial<Record<Locale, LocalizationResource>> = { de: pack(deDE), fr: pack(frFR), pl: pack(plPL), et: etEE };

// Sign-in code loads only where someone signs in or works: the app, sign-in, sign-up, the workspace gate and
// /welcome. The public pages carry none of it (src/test/publicPagesNoClerk.test.ts).
//
// In mock / QA-bypass mode the provider gets an EMPTY publishable key, so it renders children in a dormant
// no-session state (hooks return safe defaults). An empty key alone is not enough in `next dev`: Clerk's
// KEYLESS mode would provision a throwaway app and hijack navigation, so it is switched off with
// NEXT_PUBLIC_CLERK_KEYLESS_DISABLED=true (playwright.config.ts webServer.env and the CI workflow env).
export function AppClerkProvider({ children }: { children: React.ReactNode }) {
  const dormant = process.env.NEXT_PUBLIC_USE_MOCK === "true" || process.env.NEXT_PUBLIC_QA_BYPASS_AUTH === "true";
  const { locale } = useCopy("auth");
  return (
    <ClerkProvider
      publishableKey={dormant ? "" : process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
      localization={CLERK_LOCALIZATION[locale]}
    >
      {children}
      <AnalyticsIdentify />
    </ClerkProvider>
  );
}

/** The layout for a route that needs sign-in code and has no layout of its own. */
export function ClerkLayout({ children }: { children: React.ReactNode }) {
  return <AppClerkProvider>{children}</AppClerkProvider>;
}
