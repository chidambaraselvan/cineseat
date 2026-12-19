/** @jest-environment node */

import { auth } from "@/auth";
import { listBookingsForUser } from "@/lib/bookings";
import { MyBookings } from "@/components/my-bookings";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("@/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/bookings", () => ({ listBookingsForUser: jest.fn() }));

const authMock = auth as jest.Mock;
const listMock = listBookingsForUser as jest.Mock;

describe("MyBookings", () => {
  beforeEach(() => {
    authMock.mockReset();
    listMock.mockReset();
  });

  it("renders nothing for a signed-out visitor", async () => {
    authMock.mockResolvedValue({ user: {} });
    expect(await MyBookings()).toBeNull();
    expect(listMock).not.toHaveBeenCalled();
  });

  it("renders nothing when the signed-in user has no bookings", async () => {
    authMock.mockResolvedValue({ user: { email: "guest@example.com" } });
    listMock.mockResolvedValue([]);
    expect(await MyBookings()).toBeNull();
  });

  it("renders the confirmed booking details and ID", async () => {
    authMock.mockResolvedValue({ user: { email: "guest@example.com" } });
    listMock.mockResolvedValue([{
      id: "booking-123",
      seat: { row: "E", number: 5 },
      showtime: { film: "Dune: Part Two" },
    }]);

    const html = renderToStaticMarkup(await MyBookings());
    expect(html).toContain("Your bookings");
    expect(html).toContain("Row E, seat 5");
    expect(html).toContain("Dune: Part Two");
    expect(html).toContain("booking-123");
    expect(listMock).toHaveBeenCalledWith("guest@example.com");
  });
});
