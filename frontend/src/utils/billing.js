import { useEffect, useState } from 'react';

// Same prices and coupons as backend/config/billing.js. The server recomputes every amount;
// these are only for showing prices before checkout.
export const PLAN_PRICES = {
  yearly: { premium: 25, max: 59 },
  monthly: { premium: 59, max: 149 }
};
export const COUPONS = { ONTRACK20: 0.2, STUDENT50: 0.5, SMU25: 0.25 };
export const PLAN_NAMES = { premium: 'OnTrack Premium', max: 'OnTrack Max' };

/** 1234.5 -> "1,234.500 DT"; whole amounts stay short ("708 DT"). */
export function formatDT(amount) {
  const value = Number(amount) || 0;
  const text = Number.isInteger(value)
    ? value.toLocaleString('en-US')
    : value.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  return `${text} DT`;
}

export function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function cardBrandLabel(brand) {
  const names = { visa: 'Visa', mastercard: 'Mastercard', amex: 'American Express', discover: 'Discover' };
  return names[String(brand || '').toLowerCase()] || 'Card';
}

/** Brand guess from the first digits, for the card field icon. */
export function detectBrand(digits) {
  if (/^4/.test(digits)) return 'visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'mastercard';
  if (/^3[47]/.test(digits)) return 'amex';
  return '';
}

export function formatCardNumber(value) {
  const digits = value.replace(/\D/g, '').slice(0, 19);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatExpiry(value) {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)} / ${digits.slice(2)}` : digits;
}

/** Seconds left until `endsAt`, updated every second (null when there is no end). */
export function useCountdown(endsAt) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [endsAt]);
  if (!endsAt) return null;
  return Math.max(0, Math.round((new Date(endsAt).getTime() - now) / 1000));
}

export function formatCountdown(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
