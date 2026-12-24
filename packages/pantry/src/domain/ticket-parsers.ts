import { aldiParser } from "./aldi-ticket";
import { carrefourParser } from "./carrefour-ticket";
import { mercadonaParser } from "./mercadona-ticket";
import type { TicketParser } from "./ticket-parser";

const parsers: readonly TicketParser[] = [mercadonaParser, carrefourParser, aldiParser];

/** The parser that recognises the ticket by its file name or its text. */
export const findTicketParser = (input: {
  filename?: string;
  text?: string;
}): TicketParser | undefined => parsers.find((parser) => parser.canParse(input));

/** The parser of a shop the family picked, in capitals or not. */
export const ticketParserOf = (store: string): TicketParser | undefined =>
  parsers.find((parser) => parser.store.toLowerCase() === store.toLowerCase());
