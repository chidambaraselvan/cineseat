/** @jest-environment node */

import { auth } from "@/auth";
import { cancelBookingForUser } from "@/lib/bookings";
import { revalidatePath } from "next/cache";
import { POST } from "@/app/api/bookings/cancel/route";

jest.mock("@/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/bookings", () => ({ cancelBookingForUser: jest.fn() }));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

const authMock = auth as jest.Mock;
const cancelMock = cancelBookingForUser as jest.Mock;
const revalidateMock = revalidatePath as jest.Mock;

describe("POST /api/bookings/cancel", () => {
  beforeEach(() => {
    authMock.mockReset();
    cancelMock.mockReset();
    revalidateMock.mockReset();
  });

  it("invalidates the affected showtime when cancellation succeeds", async () => {
    authMock.mockResolvedValue({ user: { email: "guest@example.com" } });
    cancelMock.mockResolvedValue({
      ok: true,
      message: "Cancelled row E, seat 5.",
      showtimeId: "show_123",
    });

    const response = await POST({
      json: async () => ({ bookingId: "booking_123" }),
    } as Request);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, message: "Cancelled row E, seat 5." });
    expect(revalidateMock).toHaveBeenCalledWith("/showtimes/show_123");
  });

  it("does not invalidate a page when cancellation fails", async () => {
    authMock.mockResolvedValue({ user: { email: "guest@example.com" } });
    cancelMock.mockResolvedValue({ ok: false, message: "No booking found." });

    const response = await POST({
      json: async () => ({ bookingId: "missing" }),
    } as Request);

    expect(response.status).toBe(200);
    expect(revalidateMock).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated cancellation requests", async () => {
    authMock.mockResolvedValue(null);
    const response = await POST({ json: async () => ({ bookingId: "booking_123" }) } as Request);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ ok: false, message: "Sign in first." });
    expect(cancelMock).not.toHaveBeenCalled();
  });

  it.each([
    ["malformed JSON", async () => { throw new SyntaxError("invalid json"); }],
    ["missing booking id", async () => ({})],
    ["empty booking id", async () => ({ bookingId: "" })],
  ])("rejects %s", async (_label, json) => {
    authMock.mockResolvedValue({ user: { email: "guest@example.com" } });
    const response = await POST({ json } as unknown as Request);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ ok: false, message: "A bookingId is required." });
    expect(cancelMock).not.toHaveBeenCalled();
  });
});
