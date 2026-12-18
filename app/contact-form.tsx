"use client";

import { useState, type FormEvent } from "react";
import { Mail, Send, CheckCircle2 } from "lucide-react";
import { sendQuestion } from "./actions/contact";

const fields = [
  ["name", "Naam", "text", "name", 100, true],
  ["company", "Bedrijfsnaam", "text", "organization", 120, false],
  ["email", "E-mailadres", "email", "email", 254, true],
  ["phone", "Telefoonnummer", "tel", "tel", 32, false],
] as const;
const input = "mt-1.5 block w-full min-w-0 rounded-xl border border-[#bfd1c5] bg-white px-3 py-3 text-base font-normal focus:border-[#297453] focus:outline-none focus:ring-2 focus:ring-green-800/15";

export function ContactForm() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const problem = await sendQuestion(new FormData(event.currentTarget));
      if (problem) setError(problem);
      else setSent(true);
    } catch {
      setError("Verzenden is niet gelukt. Mail Lars rechtstreeks of probeer het opnieuw.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section id="contact" className="mt-6 grid scroll-mt-4 gap-7 rounded-[1.75rem] border border-[#d1e4d7] bg-[#e6f2e8] p-5 sm:p-9 lg:grid-cols-[2fr_3fr] lg:gap-12 lg:p-12">
      <div>
        <span className="mb-5 grid size-12 place-items-center rounded-2xl bg-[#103f33] text-[#cef193]"><Mail/></span>
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Vragen over deze app?</h2>
        <p className="mt-4 leading-relaxed text-[#385a4c]">Neem contact op met Lars via het formulier of mail rechtstreeks naar</p>
        <a className="mt-1 inline-block break-all font-semibold underline underline-offset-4" href="mailto:lars@sloot2wielers.nl">lars@sloot2wielers.nl</a>
      </div>
      {sent ? <div role="status" className="self-center rounded-2xl bg-white p-6">
        <CheckCircle2 className="mb-3 text-green-700"/>
        <p className="text-xl font-semibold">Bedankt! Je vraag is verstuurd naar Lars.</p>
        <button type="button" className="mt-4 underline" onClick={()=>setSent(false)}>Nog een vraag stellen</button>
      </div> :
      <form method="post" onSubmit={submit} className="grid min-w-0 gap-4 text-sm font-medium sm:grid-cols-2">
        {fields.map(([name, label, type, autoComplete, maxLength, required]) =>
          <label key={name}>{label} {!required && <span className="font-normal text-[#52685e]">(optioneel)</span>}
            <input className={input} name={name} type={type} autoComplete={autoComplete} maxLength={maxLength} required={required}/>
          </label>
        )}
        <input hidden tabIndex={-1} autoComplete="off" name="website" aria-hidden="true"/>
        <label className="sm:col-span-2">Je vraag
          <textarea className={input} name="message" rows={4} required maxLength={2000} placeholder="Waar kan Lars je mee helpen?"/>
        </label>
        {error && <p role="alert" className="text-red-800 sm:col-span-2">{error}</p>}
        <button disabled={pending} className="inline-flex items-center justify-center gap-3 rounded-xl bg-[#103f33] px-5 py-4 text-base font-semibold text-white hover:bg-[#225b44] disabled:opacity-70 sm:col-span-2 sm:justify-self-start">
          {pending ? "Bezig met versturen…" : "Vraag versturen"} <Send size={18}/>
        </button>
      </form>}
    </section>
  );
}
