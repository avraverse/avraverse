import { aldiParser } from "./aldi-ticket";
import { carrefourParser } from "./carrefour-ticket";
import { mercadonaParser } from "./mercadona-ticket";
import { withPack } from "./stock-units";
import type { TicketParser } from "./ticket-parser";

const enrich = (parser: TicketParser): TicketParser => ({
  ...parser,
  parse: async (input) => (await parser.parse(input)).map(withPack),
});
const parsers: readonly TicketParser[] = [mercadonaParser, carrefourParser, aldiParser].map(enrich);

/** The parser that recognises the ticket by its file name or its text. */
export const findTicketParser = (input: {
  filename?: string;
  text?: string;
}): TicketParser | undefined => parsers.find((parser) => parser.canParse(input));

/** The parser of a shop the family picked, in capitals or not. */
export const ticketParserOf = (store: string): TicketParser | undefined =>
  parsers.find((parser) => parser.store.toLowerCase() === store.toLowerCase());
