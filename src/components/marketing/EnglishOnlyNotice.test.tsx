import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import de from "../../../messages/de.json";
import { EnglishOnly } from "./EnglishOnlyNotice";

const path = vi.hoisted(() => ({ current: "/help/guides/send-e-invoices" }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));
afterEach(cleanup);

const page = () => render(<NextIntlClientProvider locale="de" messages={de}><EnglishOnly><p>Body</p></EnglishOnly></NextIntlClientProvider>);

it("a help page read in another language says help is English for now, and marks its body English", () => {
  page();
  expect(screen.getByRole("note")).toHaveTextContent(de.legal.helpEnglishOnly);
  expect(screen.getByText("Body").closest("[lang]")).toHaveAttribute("lang", "en");
  cleanup();
  path.current = "/helpful"; // not under /help
  page();
  expect(screen.queryByRole("note")).toBeNull();
  cleanup();
  path.current = "/changelog"; // English, and not called binding
  page();
  expect(screen.getByRole("note")).toHaveTextContent(de.legal.changelogEnglishOnly);
});
