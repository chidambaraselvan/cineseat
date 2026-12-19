"use client";

export type ConfirmSeatBookingProps = {
  seatId: string;
  onApprove: () => void;
  onReject: () => void;
};

export function ConfirmSeatBooking({ seatId, onApprove, onReject }: ConfirmSeatBookingProps) {
  return (
    <div className="confirm" role="group" aria-labelledby="confirm-seat-heading">
      <p id="confirm-seat-heading" className="confirm__title">
        Book seat {seatId}?
      </p>
      <p className="muted">The seat will only be booked after you confirm, and availability will be checked again.</p>
      <div className="confirm__actions">
        <button type="button" className="button" onClick={onApprove}>
          Confirm booking
        </button>
        <button type="button" className="button button--quiet" onClick={onReject}>
          Don’t book
        </button>
      </div>
    </div>
  );
}
