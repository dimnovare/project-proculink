import { describe, expect, it } from "vitest";
import { fileKind } from "./fileKinds";

// Analytics carries a file's kind, never its name: a name with no real extension sends "none".
describe("fileKind", () => {
  it("sends a short letters-and-digits extension, lower-cased, and nothing else", () => {
    expect(fileKind("Scan 12.PDF")).toBe("pdf");
    expect(fileKind("Invoice ACME 4411")).toBe("none");
    expect(fileKind(".hidden")).toBe("none");
    expect(fileKind("order.Supplier Name")).toBe("none");
    expect(fileKind("order.toolongext")).toBe("none");
  });
});
