import { describe, expect, it } from "vitest";
import { findTicketParser, ticketParserOf } from "./ticket-parsers";

describe("findTicketParser", () => {
  it.each([
    [{ filename: "mercadona.pdf" }, "Mercadona"],
    [{ text: "CENTROS COMERCIALES CARREFOUR" }, "Carrefour"],
    [{ text: "ALDI SUPERMERCADOS" }, "Aldi"],
  ])("recognises %o", (input, store) => {
    expect(findTicketParser(input)?.store).toBe(store);
  });

  it("finds nothing for another shop", () => {
    expect(findTicketParser({ text: "Corner shop" })).toBeUndefined();
  });
});

describe("ticketParserOf", () => {
  it("ignores capitals", () => {
    expect(ticketParserOf("ALDI")?.store).toBe("Aldi");
    expect(ticketParserOf("Corner shop")).toBeUndefined();
  });
});
