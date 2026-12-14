import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import de from "../../../messages/de.json";
import { CookieConsentBanner } from "./CookieConsentBanner";

afterEach(cleanup);
// jsdom has no ResizeObserver; the banner measures itself to lift bottom bars clear.
vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });

it("asks for consent in the visitor's language, so the consent is informed", async () => {
  localStorage.clear();
  render(<NextIntlClientProvider locale="de" messages={de}><CookieConsentBanner /></NextIntlClientProvider>);
  expect(await screen.findByRole("button", { name: de.cookies.reject })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: de.cookies.accept })).toBeInTheDocument();
  expect(screen.getByRole("dialog", { name: de.cookies.label })).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: "Datenschutzerklärung" })[0]).toHaveAttribute("href", "/privacy");
});
