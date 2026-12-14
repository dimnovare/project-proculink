import { EARLY_ACCESS, EINVOICE_STEPS } from "@/lib/marketing/earlyAccess";
import { useMDXComponents } from "@/mdx-components";
import { Step } from "@/components/help/guide";
import { Card } from "@/components/bridge/layout/Card";

/** `**label**` as bold, the rest as text. */
const bold = (s: string) => s.split("**").map((t, i) => (i % 2 ? <strong key={i}>{t}</strong> : t));

/** The early-access steps of the e-invoice guide, numbered from `from`. Their names come only from earlyAccess.ts (publicCopyDrift). */
export function EInvoiceSteps({ from }: { from: number }) {
  const { p: P = "p", a: A = "a" } = useMDXComponents({});
  return (
    <div data-early-access="">
      {EINVOICE_STEPS.map((s, i) => (
        <Step key={s.title} n={from + i} title={s.title}>
          {/* The note sits inside the first early-access step, so the step line runs unbroken. */}
          {i === 0 && (
            <Card edge="none" className="mt-4">
              <p className="m-0 text-[15px] font-semibold">{EARLY_ACCESS.heading}</p>
              <div className="guide-callout-body"><P>{EARLY_ACCESS.lead} <A href={EARLY_ACCESS.cta.href}>{EARLY_ACCESS.cta.label}</A></P></div>
            </Card>
          )}
          {s.body.map((line) => <P key={line}>{bold(line)}</P>)}
        </Step>
      ))}
    </div>
  );
}
