// The return address on the workspace gate must be a page of this site (isAppPath), never an outside address.
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";

const replaceSpy = vi.fn();
let query = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceSpy, refresh: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(query),
}));

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: true }),
  useUser: () => ({ user: { firstName: "Ada" } }),
  useOrganization: () => ({ organization: { id: "org_test" } }),
  useOrganizationList: () => ({ userMemberships: { data: [] }, setActive: undefined, createOrganization: undefined }),
  CreateOrganization: () => null,
  OrganizationList: () => null,
}));

vi.mock("@/lib/api-client", () => ({ isApiMockMode: false, isQaBypass: false }));

import SelectOrganizationPage from "./page";

afterEach(() => {
  cleanup();
  replaceSpy.mockClear();
});

describe("/onboarding/select-organization return address", () => {
  it.each(["https://evil.example/sign-in", "//evil.example", "javascript:alert(1)//"])(
    "sends %s to /documents",
    (asked) => {
      query = `redirect_url=${encodeURIComponent(asked)}`;
      render(<SelectOrganizationPage />);
      expect(replaceSpy).toHaveBeenCalledWith("/documents?org_set=1");
    },
  );

  it("keeps a same-site path", () => {
    query = `redirect_url=${encodeURIComponent("/flows?tab=a")}`;
    render(<SelectOrganizationPage />);
    expect(replaceSpy).toHaveBeenCalledWith("/flows?tab=a&org_set=1");
  });
});
