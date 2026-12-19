import { tool } from "ai";
import { z } from "zod";

/**
 * Booking is destructive and must be approved by the customer in the UI.
 * Deliberately omit `execute`: only the authenticated Server Action called
 * after confirmation is allowed to create the booking.
 */
export const bookSeatTool = tool({
  description:
    "Book an available seat the customer selected from searchShowtimes. " +
    "Ask for explicit confirmation before booking. Never invent a seatId, " +
    "and never say the seat is booked until the customer confirms and the " +
    "booking action succeeds.",
  parameters: z.object({
    seatId: z.string().trim().min(1).describe("Exact id of the available seat selected by the customer."),
  }),
  // no execute - booking requires explicit confirmation in the browser.
});

export const bookSeatArgs = z.object({ seatId: z.string().trim().min(1) });
