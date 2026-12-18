"use server";

import { headers } from "next/headers";
import { createHash } from "node:crypto";

// Best-effort throttle per warm instance. Never keep raw IPs or form contents.
const attempts = new Map<string, number[]>();
function allowed(ip: string) {
  const key = createHash("sha256").update(ip).digest("hex");
  const now = Date.now();
  const recent = (attempts.get(key) ?? []).filter(time => time > now - 600000);
  if (recent.length >= 4) return false;
  if (attempts.size >= 3000) attempts.delete(attempts.keys().next().value!);
  attempts.set(key, [...recent, now]);
  return true;
}

export async function sendQuestion(form: FormData) {
  const field = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const name = field("name"), email = field("email"), phone = field("phone");
  const company = field("company"), message = field("message");
  if (field("website") || !name || name.length > 100 || company.length > 120 ||
      [name, company, phone, email].some(value => /[\r\n]/.test(value)) ||
      email.length > 254 || !/^[^\s@,;<>"]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email) ||
      (phone && (!/^[+0-9(). -]{6,32}$/.test(phone) || phone.replace(/\D/g,"").length < 6)) ||
      !message || message.length > 2000) {
    return "Controleer je naam, contactgegevens en vraag.";
  }
  const h = await headers();
  if (!allowed(h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "unknown")) {
    return "Te veel pogingen. Probeer het over 10 minuten opnieuw of mail Lars rechtstreeks.";
  }
  const failure = "Verzenden is niet gelukt. Probeer het opnieuw of mail Lars rechtstreeks.";
  const key = process.env.RESEND_API_KEY;
  if (!key) return failure;
  const text = [
    "Vraag via Sloot pakbonnen", "", "Naam: " + name, "Bedrijfsnaam: " + (company || "–"),
    "Telefoon: " + (phone || "–"), "E-mail: " + email, "", message,
  ].join("\n");
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "Idempotency-Key": "contact-" + createHash("sha256").update(text + Math.floor(Date.now()/600000)).digest("hex"),
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "Sloot pakbonnen <onboarding@resend.dev>",
        to: ["lars@sloot2wielers.nl"],
        reply_to: email,
        subject: "Vraag over Sloot pakbonnen",
        text,
      }),
    });
    if (response.ok && (await response.json()).id) return null;
    console.error("Contact delivery failed", response.status);
  } catch {
    console.error("Contact service unavailable");
  }
  return failure;
}
