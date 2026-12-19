"use client";

import type { Message } from "ai";
import { ConfirmToolCall } from "@/components/confirm-tool-call";
import { ConfirmSeatBooking } from "@/components/confirm-seat-booking";
import { ToolCallDisplay } from "@/components/tool-call-display";

export type MessageBubbleProps = {
  message: Message;
  onApproveCancel: (toolCallId: string, bookingId: string) => void;
  onRejectCancel: (toolCallId: string) => void;
  onApproveBook: (toolCallId: string, seatId: string) => void;
  onRejectBook: (toolCallId: string) => void;
};

export function MessageBubble({
  message,
  onApproveCancel,
  onRejectCancel,
  onApproveBook,
  onRejectBook,
}: MessageBubbleProps) {
  return (
    <div className={`bubble bubble--${message.role}`}>
      {message.content && <p className="bubble__text">{message.content}</p>}

      {message.toolInvocations?.map((invocation) => {
        // Gate by tool NAME. searchShowtimes renders normally; only the
        // destructive one gets a confirmation card. Slide 40.
        const needsConfirmation =
          invocation.toolName === "cancelBooking" && invocation.state === "call";
        const needsBookingConfirmation =
          invocation.toolName === "bookSeat" && invocation.state === "call";

        if (needsBookingConfirmation) {
          const seatId = String(
            (invocation.args as { seatId?: unknown } | undefined)?.seatId ?? "",
          );

          return (
            <ConfirmSeatBooking
              key={invocation.toolCallId}
              seatId={seatId}
              onApprove={() => onApproveBook(invocation.toolCallId, seatId)}
              onReject={() => onRejectBook(invocation.toolCallId)}
            />
          );
        }

        if (!needsConfirmation) {
          return <ToolCallDisplay key={invocation.toolCallId} invocation={invocation} />;
        }

        const bookingId = String(
          (invocation.args as { bookingId?: unknown } | undefined)?.bookingId ?? "",
        );

        return (
          <ConfirmToolCall
            key={invocation.toolCallId}
            bookingId={bookingId}
            onApprove={() => onApproveCancel(invocation.toolCallId, bookingId)}
            onReject={() => onRejectCancel(invocation.toolCallId)}
          />
        );
      })}
    </div>
  );
}
