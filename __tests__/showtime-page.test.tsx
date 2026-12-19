/** @jest-environment node */

import ShowtimePage from "@/app/showtimes/[id]/page";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("@/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/prisma", () => ({ prisma: { showtime: { findUnique: jest.fn() } } }));
jest.mock("next/navigation", () => ({ notFound: jest.fn(() => { throw new Error("NOT_FOUND"); }) }));
jest.mock("next/link", () => ({ __esModule: true, default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
jest.mock("@/app/actions/book-seat", () => ({ bookSeat: jest.fn() }));
jest.mock("@/components/auth-buttons", () => ({ AuthButtons: () => <div>Auth actions</div> }));
jest.mock("@/components/my-bookings", () => ({ MyBookings: () => <div>Your bookings</div> }));
jest.mock("@/components/reelbot-panel", () => ({ ReelBotPanel: () => <div>ReelBot</div> }));
jest.mock("@/components/seat-map", () => ({
  SeatMap: ({ seats }: { seats: Array<{ id: string; status: string }> }) =>
    <div>Seat map: {seats.map((seat) => `${seat.id}:${seat.status}`).join(",")}</div>,
}));

const authMock = auth as jest.Mock;
const findUniqueMock = prisma.showtime.findUnique as jest.Mock;
const notFoundMock = notFound as unknown as jest.Mock;

describe("showtime page", () => {
  beforeEach(() => {
    authMock.mockReset();
    findUniqueMock.mockReset();
    notFoundMock.mockClear();
  });

  it("not-founds an unknown showtime", async () => {
    findUniqueMock.mockResolvedValue(null);
    await expect(ShowtimePage({ params: Promise.resolve({ id: "missing" }) })).rejects.toThrow("NOT_FOUND");
    expect(notFoundMock).toHaveBeenCalled();
  });

  it("renders showtime, seat states, and a signed-out notice", async () => {
    findUniqueMock.mockResolvedValue({
      id: "show-1", film: "Dune", screen: 2,
      seats: [
        { id: "seat-free", row: "A", number: 1, status: "available" },
        { id: "seat-old", row: "A", number: 2, status: "reserved" },
      ],
    });
    authMock.mockResolvedValue(null);

    const html = renderToStaticMarkup(await ShowtimePage({ params: Promise.resolve({ id: "show-1" }) }));
    expect(html).toContain("Dune");
    expect(html).toContain("Sign in to book a seat");
    expect(html).toContain("seat-free:available");
    expect(html).toContain("seat-old:available");
    expect(html).toContain("ReelBot");
    expect(html).toContain("Your bookings");
  });

  it("omits the sign-in warning for an authenticated user", async () => {
    findUniqueMock.mockResolvedValue({ id: "show-2", film: "Interstellar", screen: 3, seats: [] });
    authMock.mockResolvedValue({ user: { email: "guest@example.com" } });

    const html = renderToStaticMarkup(await ShowtimePage({ params: Promise.resolve({ id: "show-2" }) }));
    expect(html).toContain("Interstellar");
    expect(html).not.toContain("Sign in to book a seat");
  });
});
