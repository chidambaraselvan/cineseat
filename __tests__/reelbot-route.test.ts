/** @jest-environment node */

import { POST } from "@/app/api/reelbot/route";
import { convertToCoreMessages, streamText } from "ai";
import { groq } from "@ai-sdk/groq";
import { offlineStreamResponse } from "@/lib/ai/offline-stream";

jest.mock("@ai-sdk/groq", () => ({ groq: jest.fn(() => "mock-model") }));
jest.mock("ai", () => ({
  convertToCoreMessages: jest.fn((messages) => messages),
  streamText: jest.fn(),
}));
jest.mock("@/lib/ai/offline-stream", () => ({
  ERROR_NOTICE: "safe error",
  OFFLINE_NOTICE: "offline notice",
  offlineStreamResponse: jest.fn((text) => new Response(text)),
}));
jest.mock("@/lib/tools/search-showtimes", () => ({ searchShowtimes: {} }));
jest.mock("@/lib/tools/book-seat", () => ({ bookSeatTool: {} }));
jest.mock("@/lib/tools/cancel-booking", () => ({ cancelBookingTool: {} }));

const streamTextMock = streamText as jest.Mock;
const offlineMock = offlineStreamResponse as jest.Mock;
const validRequest = () => new Request("http://localhost/api/reelbot", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ messages: [{ role: "user", content: "Hi" }] }),
});

describe("POST /api/reelbot", () => {
  const originalKey = process.env.GROQ_API_KEY;

  beforeEach(() => {
    jest.resetAllMocks();
    (convertToCoreMessages as jest.Mock).mockImplementation((messages) => messages);
    (groq as unknown as jest.Mock).mockReturnValue("mock-model");
    offlineMock.mockImplementation((text) => new Response(text));
    process.env.GROQ_API_KEY = "test-key";
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterAll(() => {
    if (originalKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalKey;
    jest.restoreAllMocks();
  });

  it("rejects malformed or invalid request bodies", async () => {
    const malformed = await POST(new Request("http://localhost/api/reelbot", {
      method: "POST", body: "not-json",
    }));
    expect(malformed.status).toBe(400);
    expect(await malformed.text()).toBe("Invalid chat request.");

    const invalid = await POST(new Request("http://localhost/api/reelbot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [] }),
    }));
    expect(invalid.status).toBe(400);
    expect(streamTextMock).not.toHaveBeenCalled();
  });

  it("returns the scripted offline stream when no Groq key is configured", async () => {
    delete process.env.GROQ_API_KEY;
    const response = await POST(validRequest());
    expect(response.status).toBe(200);
    expect(offlineMock).toHaveBeenCalledWith("offline notice");
  });

  it("returns the model data stream for a valid request", async () => {
    const streamResponse = new Response("stream");
    streamTextMock.mockReturnValue({
      toDataStreamResponse: jest.fn(() => streamResponse),
    });

    const response = await POST(validRequest());
    expect(response).toBe(streamResponse);
    expect(streamTextMock).toHaveBeenCalledWith(expect.objectContaining({
      messages: [{ role: "user", content: "Hi" }],
      tools: expect.objectContaining({ bookSeat: expect.anything() }),
      maxSteps: 3,
    }));
  });

  it("logs the underlying response-stream error but returns a safe message", async () => {
    const hiddenError = new Error("provider secret details");
    streamTextMock.mockReturnValue({
      toDataStreamResponse: jest.fn(({ getErrorMessage }) => {
        expect(getErrorMessage(hiddenError)).toBe("safe error");
        return new Response("stream");
      }),
    });
    const errorLog = jest.spyOn(console, "error");

    await POST(validRequest());
    expect(errorLog).toHaveBeenCalledWith("[reelbot] data stream error:", hiddenError);
  });

  it("falls back safely when creating the model stream throws", async () => {
    streamTextMock.mockImplementation(() => {
      throw new Error("provider unavailable");
    });

    const response = await POST(validRequest());
    expect(response.status).toBe(200);
    expect(offlineMock).toHaveBeenCalledWith("safe error");
  });
});
