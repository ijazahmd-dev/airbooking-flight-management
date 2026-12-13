import {
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { formatCurrency } from "@/utils/formatters";
import type { PaymentMethod } from "../types/booking.types";

interface SimulatedGatewayFormProps {
  amount: string;
  bookingReference: string;
  defaultCardholderName?: string;
  defaultEmail?: string;
  busy: boolean;
  isCancelling: boolean;
  isPaying: boolean;
  onCancelReservation: () => void;
  onAuthorizePayment: (params: {
    paymentMethod: PaymentMethod;
    instrumentLabel: string;
  }) => void;
}

const PAYMENT_TABS: Array<{
  value: PaymentMethod;
  label: string;
  caption: string;
  icon: typeof CreditCard;
}> = [
  {
    value: "CARD",
    label: "Credit / Debit Card",
    caption: "Visa, Mastercard, Amex",
    icon: CreditCard,
  },
  {
    value: "UPI",
    label: "UPI / QR",
    caption: "Instant VPA or Scan",
    icon: Smartphone,
  },
  {
    value: "NET_BANKING",
    label: "Net Banking",
    caption: "Retail & Corporate",
    icon: Landmark,
  },
  {
    value: "WALLET",
    label: "Digital Wallet",
    caption: "Express Pay",
    icon: Wallet,
  },
];

const POPULAR_BANKS = [
  { id: "HDFC", name: "HDFC Bank", code: "HDFC" },
  { id: "ICICI", name: "ICICI Bank", code: "ICICI" },
  { id: "SBI", name: "State Bank of India", code: "SBI" },
  { id: "AXIS", name: "Axis Bank", code: "AXIS" },
  { id: "CHASE", name: "Chase Bank", code: "JPM" },
  { id: "HSBC", name: "HSBC Global", code: "HSBC" },
];

const EXTRA_BANKS = [
  "Kotak Mahindra Bank",
  "Citibank Online",
  "Standard Chartered",
  "Barclays UK",
  "Federal Bank",
];

const WALLET_PROVIDERS = [
  { id: "Google Pay", hint: "Linked UPI / Wallet" },
  { id: "Apple Pay", hint: "Express Touch / Face ID" },
  { id: "PayPal", hint: "Instant Buyer Protection" },
  { id: "Amazon Pay", hint: "Vault Balance Ready" },
];

const UPI_HANDLES = ["@okaxis", "@okhdfcbank", "@ybl", "@oksbi"];

function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function detectCardBrand(digits: string): string {
  if (digits.startsWith("4")) return "VISA";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "MASTERCARD";
  if (/^3[47]/.test(digits)) return "AMEX";
  if (/^6/.test(digits)) return "RUPAY";
  return "CARD";
}

function isValidExpiry(expiry: string): boolean {
  const match = /^(\d{2})\/(\d{2})$/.exec(expiry.trim());
  if (!match) return false;
  const month = Number.parseInt(match[1], 10);
  const year = 2000 + Number.parseInt(match[2], 10);
  if (month < 1 || month > 12) return false;
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return year > currentYear || (year === currentYear && month >= currentMonth);
}

export function SimulatedGatewayForm({
  amount,
  bookingReference,
  defaultCardholderName = "",
  defaultEmail = "",
  busy,
  isCancelling,
  isPaying,
  onCancelReservation,
  onAuthorizePayment,
}: SimulatedGatewayFormProps) {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>("CARD");

  // Card state
  const [cardNumber, setCardNumber] = useState("");
  const [cardholderName, setCardholderName] = useState(defaultCardholderName);
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [showCvv, setShowCvv] = useState(false);
  const [billingCountry, setBillingCountry] = useState("India");
  const [billingZip, setBillingZip] = useState("");
  const [saveCardPreview, setSaveCardPreview] = useState(true);

  // UPI state
  const [upiMode, setUpiMode] = useState<"vpa" | "qr">("vpa");
  const [upiId, setUpiId] = useState("");
  const [vpaVerified, setVpaVerified] = useState(false);
  const [qrApproved, setQrApproved] = useState(false);

  // Net banking state
  const [selectedBank, setSelectedBank] = useState("HDFC Bank");
  const [bankUserRef, setBankUserRef] = useState("");

  // Wallet state
  const [selectedWallet, setSelectedWallet] = useState("Google Pay");
  const [walletContact, setWalletContact] = useState(defaultEmail);

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (defaultCardholderName && !cardholderName) {
      setCardholderName(defaultCardholderName);
    }
  }, [defaultCardholderName, cardholderName]);

  useEffect(() => {
    if (defaultEmail && !walletContact) {
      setWalletContact(defaultEmail);
    }
  }, [defaultEmail, walletContact]);

  const cardDigits = cardNumber.replace(/\D/g, "");
  const cardBrand = detectCardBrand(cardDigits);
  const maskedPreviewDigits =
    cardDigits.length > 0
      ? cardDigits
          .padEnd(16, "•")
          .replace(/(.{4})/g, "$1 ")
          .trim()
      : "•••• •••• •••• ••••";

  const handleMethodSwitch = (method: PaymentMethod) => {
    setSelectedMethod(method);
    setFormErrors({});
  };

  const applySandboxCard = (type: "visa" | "mc") => {
    setCardNumber(
      type === "visa" ? "4242 4242 4242 4242" : "5555 5555 5555 4444",
    );
    setCardholderName(defaultCardholderName || "IJAZ AHMED");
    setExpiry("12/29");
    setCvv("424");
    setBillingZip("682001");
    setFormErrors({});
  };

  const handleVerifyVpa = () => {
    const trimmed = upiId.trim();
    if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/.test(trimmed)) {
      setVpaVerified(false);
      setFormErrors({
        upiId: "Enter a valid UPI ID (example: name@okaxis).",
      });
      return;
    }
    setFormErrors({});
    setVpaVerified(true);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;

    const nextErrors: Record<string, string> = {};
    let instrumentLabel = "";

    if (selectedMethod === "CARD") {
      if (cardDigits.length < 13 || cardDigits.length > 16) {
        nextErrors.cardNumber = "Enter a valid 13 to 16-digit card number.";
      }
      if (cardholderName.trim().length < 2) {
        nextErrors.cardholderName = "Enter the name printed on your card.";
      }
      if (!isValidExpiry(expiry)) {
        nextErrors.expiry = "Enter a valid future expiry (MM/YY).";
      }
      if (!/^\d{3,4}$/.test(cvv.trim())) {
        nextErrors.cvv = "Enter a valid 3 or 4-digit CVV.";
      }
      if (billingZip.trim().length < 3) {
        nextErrors.billingZip = "Enter a billing postal / ZIP code.";
      }
      const last4 = cardDigits.slice(-4) || "4242";
      instrumentLabel = `${cardBrand} •••• ${last4}`;
    } else if (selectedMethod === "UPI") {
      if (upiMode === "vpa") {
        if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/.test(upiId.trim())) {
          nextErrors.upiId = "Enter a valid UPI ID (for example: name@okaxis).";
        }
        instrumentLabel = `UPI • ${upiId.trim()}`;
      } else {
        if (!qrApproved) {
          nextErrors.qrApproved =
            "Confirm QR authorization toggle to simulate app approval.";
        }
        instrumentLabel = "UPI QR Instant Scan";
      }
    } else if (selectedMethod === "NET_BANKING") {
      if (!selectedBank.trim()) {
        nextErrors.selectedBank = "Select a bank to continue.";
      }
      instrumentLabel = `${selectedBank} NetBanking`;
    } else if (selectedMethod === "WALLET") {
      if (walletContact.trim().length < 5) {
        nextErrors.walletContact = "Enter your wallet email or mobile number.";
      }
      instrumentLabel = `${selectedWallet} Wallet`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return;
    }

    setFormErrors({});
    onAuthorizePayment({
      paymentMethod: selectedMethod,
      instrumentLabel,
    });
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6">
        <div>
          <h2 className="text-base font-semibold text-[#1E2C35]">
            Payment Method &amp; Gateway Details
          </h2>
          <p className="mt-0.5 text-xs text-[#5E717D]">
            Encrypted sandbox checkout &mdash; enter simulated payment details to authorize your reservation.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5E0E6] bg-white px-3 py-1 text-[11px] font-medium text-[#334856]">
          <Lock className="h-3 w-3 text-emerald-600" />
          TLS 1.3 Gateway
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 p-4 sm:p-6" noValidate>
        {/* Method Tabs */}
        <div
          role="radiogroup"
          aria-label="Payment method"
          className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {PAYMENT_TABS.map((option) => {
            const Icon = option.icon;
            const active = selectedMethod === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={busy}
                onClick={() => handleMethodSwitch(option.value)}
                className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-left transition-all ${
                  active
                    ? "border-[#334856] bg-[#F4F7F9] ring-1 ring-[#334856]/25"
                    : "border-[#D5E0E6] bg-white hover:border-[#9CB5C4]"
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <Icon
                    className={`h-4 w-4 ${active ? "text-[#334856]" : "text-[#7C9BAE]"}`}
                  />
                  {active && (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#334856] text-white">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#1E2C35]">
                    {option.label}
                  </p>
                  <p className="text-[11px] text-[#6E808C]">{option.caption}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Dynamic Method Panels */}
        {selectedMethod === "CARD" && (
          <div className="space-y-5 rounded-2xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#506573]">
                Card Information
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => applySandboxCard("visa")}
                  className="inline-flex items-center gap-1 rounded-full border border-[#D5E0E6] bg-white px-3 py-1 text-[11px] font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
                >
                  <Sparkles className="h-3 w-3 text-[#5C7A8C]" />
                  Auto-fill Visa •••• 4242
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => applySandboxCard("mc")}
                  className="inline-flex items-center gap-1 rounded-full border border-[#D5E0E6] bg-white px-3 py-1 text-[11px] font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
                >
                  Mastercard •••• 4444
                </button>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-5 lg:items-start">
              {/* Live Interactive Card Preview */}
              <div className="min-w-0 lg:col-span-2">
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1E2C35] via-[#2C404D] to-[#435F70] p-4 text-white shadow-sm sm:p-5">
                  <div
                    className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/5"
                    aria-hidden="true"
                  />
                  <div className="flex items-center justify-between">
                    <div className="h-7 w-10 rounded-md border border-white/25 bg-white/15" />
                    <span className="text-xs font-bold tracking-[0.2em] text-white/90">
                      {cardBrand}
                    </span>
                  </div>

                  <p className="mt-6 whitespace-nowrap font-mono text-sm tracking-[0.08em] text-white/95 sm:text-base lg:text-xs xl:text-sm xl:tracking-[0.12em]">
                    {maskedPreviewDigits}
                  </p>

                  <div className="mt-6 flex items-end justify-between gap-2 text-[11px]">
                    <div className="min-w-0">
                      <p className="text-[9px] uppercase tracking-widest text-white/60">
                        Cardholder
                      </p>
                      <p className="truncate font-semibold uppercase tracking-wide text-white">
                        {cardholderName.trim() || "TRAVELER NAME"}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[9px] uppercase tracking-widest text-white/60">
                        Expires
                      </p>
                      <p className="font-mono font-semibold text-white">
                        {expiry || "MM/YY"}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="mt-2.5 text-[11px] text-[#6E808C]">
                  Card data validates locally for sandbox realism and is never stored on disk.
                </p>
              </div>

              {/* Card Form Fields */}
              <div className="min-w-0 space-y-4 lg:col-span-3">
                <div>
                  <label
                    htmlFor="card-number-input"
                    className="mb-1 block text-xs font-medium text-[#4D616E]"
                  >
                    Card Number
                  </label>
                  <div className="relative">
                    <input
                      id="card-number-input"
                      type="text"
                      inputMode="numeric"
                      autoComplete="cc-number"
                      disabled={busy}
                      value={cardNumber}
                      placeholder="4242 4242 4242 4242"
                      onChange={(e) => {
                        setCardNumber(formatCardNumber(e.target.value));
                        if (formErrors.cardNumber) {
                          setFormErrors((prev) => ({ ...prev, cardNumber: "" }));
                        }
                      }}
                      className="w-full rounded-xl border border-[#D5E0E6] bg-white py-2.5 pl-3.5 pr-16 font-mono text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md bg-[#EEF2F4] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#334856]">
                      {cardBrand}
                    </span>
                  </div>
                  {formErrors.cardNumber && (
                    <p className="mt-1 text-xs text-rose-600">
                      {formErrors.cardNumber}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="cardholder-name-input"
                    className="mb-1 block text-xs font-medium text-[#4D616E]"
                  >
                    Name on Card
                  </label>
                  <input
                    id="cardholder-name-input"
                    type="text"
                    autoComplete="cc-name"
                    disabled={busy}
                    value={cardholderName}
                    placeholder="Full name as shown on card"
                    onChange={(e) => {
                      setCardholderName(e.target.value);
                      if (formErrors.cardholderName) {
                        setFormErrors((prev) => ({ ...prev, cardholderName: "" }));
                      }
                    }}
                    className="w-full rounded-xl border border-[#D5E0E6] bg-white px-3.5 py-2.5 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
                  />
                  {formErrors.cardholderName && (
                    <p className="mt-1 text-xs text-rose-600">
                      {formErrors.cardholderName}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="card-expiry-input"
                      className="mb-1 block text-xs font-medium text-[#4D616E]"
                    >
                      Expiry Date
                    </label>
                    <input
                      id="card-expiry-input"
                      type="text"
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      disabled={busy}
                      value={expiry}
                      placeholder="MM/YY"
                      onChange={(e) => {
                        setExpiry(formatExpiry(e.target.value));
                        if (formErrors.expiry) {
                          setFormErrors((prev) => ({ ...prev, expiry: "" }));
                        }
                      }}
                      className="w-full rounded-xl border border-[#D5E0E6] bg-white px-3.5 py-2.5 font-mono text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
                    />
                    {formErrors.expiry && (
                      <p className="mt-1 text-xs text-rose-600">
                        {formErrors.expiry}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="card-cvv-input"
                      className="mb-1 block text-xs font-medium text-[#4D616E]"
                    >
                      CVV / CVC
                    </label>
                    <div className="relative">
                      <input
                        id="card-cvv-input"
                        type={showCvv ? "text" : "password"}
                        inputMode="numeric"
                        autoComplete="cc-csc"
                        maxLength={4}
                        disabled={busy}
                        value={cvv}
                        placeholder="•••"
                        onChange={(e) => {
                          setCvv(e.target.value.replace(/\D/g, "").slice(0, 4));
                          if (formErrors.cvv) {
                            setFormErrors((prev) => ({ ...prev, cvv: "" }));
                          }
                        }}
                        className="w-full rounded-xl border border-[#D5E0E6] bg-white py-2.5 pl-3.5 pr-10 font-mono text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
                      />
                      <button
                        type="button"
                        aria-label={showCvv ? "Hide CVV" : "Show CVV"}
                        onClick={() => setShowCvv((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E808C] hover:text-[#1E2C35]"
                      >
                        {showCvv ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {formErrors.cvv && (
                      <p className="mt-1 text-xs text-rose-600">
                        {formErrors.cvv}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="billing-country-select"
                      className="mb-1 block text-xs font-medium text-[#4D616E]"
                    >
                      Billing Country
                    </label>
                    <select
                      id="billing-country-select"
                      disabled={busy}
                      value={billingCountry}
                      onChange={(e) => setBillingCountry(e.target.value)}
                      className="w-full rounded-xl border border-[#D5E0E6] bg-white px-3 py-2.5 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
                    >
                      <option value="India">India</option>
                      <option value="United States">United States</option>
                      <option value="United Kingdom">United Kingdom</option>
                      <option value="United Arab Emirates">United Arab Emirates</option>
                      <option value="Singapore">Singapore</option>
                      <option value="Thailand">Thailand</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="billing-zip-input"
                      className="mb-1 block text-xs font-medium text-[#4D616E]"
                    >
                      Postal / ZIP Code
                    </label>
                    <input
                      id="billing-zip-input"
                      type="text"
                      autoComplete="postal-code"
                      disabled={busy}
                      value={billingZip}
                      placeholder="682001"
                      onChange={(e) => {
                        setBillingZip(e.target.value);
                        if (formErrors.billingZip) {
                          setFormErrors((prev) => ({ ...prev, billingZip: "" }));
                        }
                      }}
                      className="w-full rounded-xl border border-[#D5E0E6] bg-white px-3.5 py-2.5 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
                    />
                    {formErrors.billingZip && (
                      <p className="mt-1 text-xs text-rose-600">
                        {formErrors.billingZip}
                      </p>
                    )}
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-[#506573]">
                  <input
                    type="checkbox"
                    checked={saveCardPreview}
                    disabled={busy}
                    onChange={(e) => setSaveCardPreview(e.target.checked)}
                    className="rounded border-[#C9D6DE] accent-[#334856]"
                  />
                  <span>
                    Save billing country preference for faster sandbox checkout
                  </span>
                </label>
              </div>
            </div>
          </div>
        )}

        {selectedMethod === "UPI" && (
          <div className="space-y-4 rounded-2xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#506573]">
                Instant UPI Settlement
              </span>
              <div className="inline-flex rounded-full border border-[#D5E0E6] bg-white p-0.5 text-xs">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setUpiMode("vpa");
                    setFormErrors({});
                  }}
                  className={`rounded-full px-3 py-1 font-medium transition ${
                    upiMode === "vpa"
                      ? "bg-[#334856] text-white"
                      : "text-[#506573] hover:text-[#1E2C35]"
                  }`}
                >
                  UPI ID / VPA
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setUpiMode("qr");
                    setFormErrors({});
                  }}
                  className={`rounded-full px-3 py-1 font-medium transition ${
                    upiMode === "qr"
                      ? "bg-[#334856] text-white"
                      : "text-[#506573] hover:text-[#1E2C35]"
                  }`}
                >
                  Scan QR Code
                </button>
              </div>
            </div>

            {upiMode === "vpa" ? (
              <div className="space-y-3">
                <label
                  htmlFor="upi-vpa-input"
                  className="block text-xs font-medium text-[#4D616E]"
                >
                  Enter UPI ID (VPA)
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="upi-vpa-input"
                    type="text"
                    disabled={busy}
                    value={upiId}
                    placeholder="yourname@okaxis"
                    onChange={(e) => {
                      setUpiId(e.target.value);
                      setVpaVerified(false);
                      if (formErrors.upiId) {
                        setFormErrors((prev) => ({ ...prev, upiId: "" }));
                      }
                    }}
                    className="w-full flex-1 rounded-xl border border-[#D5E0E6] bg-white px-3.5 py-2.5 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleVerifyVpa}
                    className="w-full shrink-0 rounded-xl border border-[#D5E0E6] bg-white px-4 py-2.5 text-xs font-semibold text-[#334856] transition hover:bg-[#EEF2F4] sm:w-auto"
                  >
                    Verify VPA
                  </button>
                </div>

                {vpaVerified && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    VPA verified &mdash; ready for collect request
                  </p>
                )}
                {formErrors.upiId && (
                  <p className="text-xs text-rose-600">{formErrors.upiId}</p>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] text-[#6E808C]">Quick suffix:</span>
                  {UPI_HANDLES.map((handle) => (
                    <button
                      key={handle}
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const base = upiId.split("@")[0].trim() || "traveler";
                        setUpiId(`${base}${handle}`);
                        setVpaVerified(false);
                        setFormErrors({});
                      }}
                      className="rounded-full border border-[#D5E0E6] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#4D616E] hover:bg-[#EEF2F4]"
                    >
                      {handle}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                <div className="flex h-36 w-36 shrink-0 flex-col items-center justify-center rounded-2xl border border-[#D5E0E6] bg-white p-3">
                  <QrCode className="h-24 w-24 text-[#1E2C35]" strokeWidth={1.35} />
                  <span className="mt-1 font-mono text-[10px] text-[#6E808C]">
                    {bookingReference}
                  </span>
                </div>
                <div className="space-y-2.5 text-xs text-[#506573]">
                  <p className="font-semibold text-[#1E2C35]">
                    Scan with any UPI App to pay {formatCurrency(amount)}
                  </p>
                  <p>
                    Merchant VPA:{" "}
                    <span className="break-all font-mono text-[#1E2C35]">
                      airbooking.reserve@okhdfcbank
                    </span>
                  </p>
                  <p className="text-[11px] text-[#6E808C]">
                    Supports Google Pay, PhonePe, Paytm, and BHIM UPI.
                  </p>
                  <label className="flex cursor-pointer items-center gap-2 pt-1 font-medium text-[#1E2C35]">
                    <input
                      type="checkbox"
                      checked={qrApproved}
                      disabled={busy}
                      onChange={(e) => {
                        setQrApproved(e.target.checked);
                        if (e.target.checked) {
                          setFormErrors((prev) => ({ ...prev, qrApproved: "" }));
                        }
                      }}
                      className="rounded border-[#C9D6DE] accent-[#334856]"
                    />
                    <span>Simulate QR payment confirmation from mobile app</span>
                  </label>
                  {formErrors.qrApproved && (
                    <p className="text-xs text-rose-600">
                      {formErrors.qrApproved}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {selectedMethod === "NET_BANKING" && (
          <div className="space-y-4 rounded-2xl border border-[#E6EDF1] bg-[#FAFBFB] p-5">
            <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#506573]">
              Select Your Bank
            </span>

            <div className="grid gap-2.5 sm:grid-cols-3">
              {POPULAR_BANKS.map((bank) => {
                const active = selectedBank === bank.name;
                return (
                  <button
                    key={bank.id}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setSelectedBank(bank.name);
                      setFormErrors({});
                    }}
                    className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-[#334856] bg-white ring-1 ring-[#334856]/25"
                        : "border-[#D5E0E6] bg-white hover:border-[#9CB5C4]"
                    }`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF2F4] text-[10px] font-bold text-[#334856]">
                      {bank.code}
                    </span>
                    <span className="text-xs font-semibold text-[#1E2C35]">
                      {bank.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="other-bank-select"
                  className="mb-1 block text-xs font-medium text-[#4D616E]"
                >
                  Or Choose Another Bank
                </label>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C9BAE]" />
                  <select
                    id="other-bank-select"
                    disabled={busy}
                    value={selectedBank}
                    onChange={(e) => {
                      setSelectedBank(e.target.value);
                      setFormErrors({});
                    }}
                    className="w-full rounded-xl border border-[#D5E0E6] bg-white py-2.5 pl-9 pr-3 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
                  >
                    {POPULAR_BANKS.map((bank) => (
                      <option key={bank.id} value={bank.name}>
                        {bank.name}
                      </option>
                    ))}
                    {EXTRA_BANKS.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="netbanking-ref-input"
                  className="mb-1 block text-xs font-medium text-[#4D616E]"
                >
                  Customer / Account Ref (Optional)
                </label>
                <input
                  id="netbanking-ref-input"
                  type="text"
                  disabled={busy}
                  value={bankUserRef}
                  placeholder="Optional reference ID"
                  onChange={(e) => setBankUserRef(e.target.value)}
                  className="w-full rounded-xl border border-[#D5E0E6] bg-white px-3.5 py-2.5 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
                />
              </div>
            </div>
            {formErrors.selectedBank && (
              <p className="text-xs text-rose-600">{formErrors.selectedBank}</p>
            )}
          </div>
        )}

        {selectedMethod === "WALLET" && (
          <div className="space-y-4 rounded-2xl border border-[#E6EDF1] bg-[#FAFBFB] p-5">
            <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#506573]">
              Express Wallet Checkout
            </span>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {WALLET_PROVIDERS.map((wallet) => {
                const active = selectedWallet === wallet.id;
                return (
                  <button
                    key={wallet.id}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setSelectedWallet(wallet.id);
                      setFormErrors({});
                    }}
                    className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
                      active
                        ? "border-[#334856] bg-white ring-1 ring-[#334856]/25"
                        : "border-[#D5E0E6] bg-white hover:border-[#9CB5C4]"
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#1E2C35]">
                        {wallet.id}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#6E808C]">
                        {wallet.hint}
                      </p>
                    </div>
                    {active && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#334856]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div>
              <label
                htmlFor="wallet-contact-input"
                className="mb-1 block text-xs font-medium text-[#4D616E]"
              >
                Linked Wallet Email or Mobile Number
              </label>
              <input
                id="wallet-contact-input"
                type="text"
                disabled={busy}
                value={walletContact}
                placeholder="traveler@example.com or +91 98765 43210"
                onChange={(e) => {
                  setWalletContact(e.target.value);
                  if (formErrors.walletContact) {
                    setFormErrors((prev) => ({ ...prev, walletContact: "" }));
                  }
                }}
                className="w-full rounded-xl border border-[#D5E0E6] bg-white px-3.5 py-2.5 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
              />
              {formErrors.walletContact && (
                <p className="mt-1 text-xs text-rose-600">
                  {formErrors.walletContact}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Sandbox Guarantee Banner */}
        <div className="flex items-start gap-2.5 rounded-xl border border-[#E6EDF1] bg-[#F8FAFB] p-3.5 text-xs text-[#506573]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            Idempotent simulated gateway prevents duplicate charges on repeat clicks, and failed attempts automatically restore reserved seats. No real money is debited.
          </span>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-[#E6EDF1] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="secondary"
            className="w-full rounded-full px-5 sm:w-auto"
            disabled={busy}
            isLoading={isCancelling}
            onClick={onCancelReservation}
          >
            Cancel Reservation
          </Button>

          <Button
            type="submit"
            size="lg"
            className="w-full rounded-full px-7 sm:w-auto"
            isLoading={isPaying}
            disabled={busy}
          >
            <Lock className="h-4 w-4" />
            Pay {formatCurrency(amount)} Securely
          </Button>
        </div>
      </form>
    </section>
  );
}

