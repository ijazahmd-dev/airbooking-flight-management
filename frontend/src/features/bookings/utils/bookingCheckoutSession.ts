export type SeatPreference = "ANY" | "WINDOW" | "AISLE";

export interface CheckoutTravelerDraft {
  passengers: string[];
  contactPhone: string;
  seatPreference: SeatPreference;
  maskedPaymentLabel?: string;
}

const KEY_PREFIX = "airbooking.checkout.v1.";

export function saveBookingCheckoutDraft(
  keyId: string,
  draft: CheckoutTravelerDraft,
): void {
  if (!keyId || typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      `${KEY_PREFIX}${keyId}`,
      JSON.stringify(draft),
    );
  } catch {
    // Ignore storage quota / privacy mode errors cleanly
  }
}

export function loadBookingCheckoutDraft(
  keyId: string | undefined,
): CheckoutTravelerDraft | null {
  if (!keyId || typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${KEY_PREFIX}${keyId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CheckoutTravelerDraft>;
    return {
      passengers: Array.isArray(parsed.passengers)
        ? parsed.passengers.filter((name): name is string => typeof name === "string")
        : [],
      contactPhone: typeof parsed.contactPhone === "string" ? parsed.contactPhone : "",
      seatPreference:
        parsed.seatPreference === "WINDOW" || parsed.seatPreference === "AISLE"
          ? parsed.seatPreference
          : "ANY",
      maskedPaymentLabel:
        typeof parsed.maskedPaymentLabel === "string"
          ? parsed.maskedPaymentLabel
          : undefined,
    };
  } catch {
    return null;
  }
}

export function updateBookingPaymentDisplayLabel(
  bookingId: string,
  maskedPaymentLabel: string,
): void {
  const existing = loadBookingCheckoutDraft(bookingId);
  saveBookingCheckoutDraft(bookingId, {
    passengers: existing?.passengers ?? [],
    contactPhone: existing?.contactPhone ?? "",
    seatPreference: existing?.seatPreference ?? "ANY",
    maskedPaymentLabel,
  });
}

