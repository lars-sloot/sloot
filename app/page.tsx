import { ContactForm } from "./contact-form";
import Link from "next/link";
import { ArrowDown, ArrowRight, Camera, CheckCheck, ScanLine } from "lucide-react";

const steps = [
  { icon: Camera, title: "Pakbon toevoegen", text: "Maak een foto of kies een pdf. Voeg alle pagina’s van de pakbon in één keer toe.", color: "bg-[#dcf3db] text-[#23603a]" },
  { icon: ScanLine, title: "Gegevens controleren", text: "AI leest de pakbon uit. Controleer de leverancier, het filiaal en de aantallen.", color: "bg-[#dff1f7] text-[#206479]" },
  { icon: CheckCheck, title: "Levering beoordelen", text: "Klopt de levering? Accordeer de pakbon of wijs hem af en vermeld de reden.", color: "bg-[#fff0ce] text-[#855514]" },
];

function DeliveryRide() {
  return (
    <svg aria-hidden="true" viewBox="0 0 600 480" fill="none" className="block w-full self-end">
      <defs>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#faffb8"/><stop offset="1" stopColor="#b5ec86"/>
        </linearGradient>
        <linearGradient id="fade">
          <stop stopColor="#103f33"/><stop offset="1" stopColor="#103f33" stopOpacity="0"/>
        </linearGradient>
      </defs>
      <circle cx="398" cy="181" r="127" fill="url(#sun)"/>
      <path d="M0 192Q95 124 257 201T600 137V480H0Z" fill="#569775"/>
      <path d="M0 233Q110 279 325 214T600 233V480H0Z" fill="#33785d"/>
      <path d="M0 233Q128 179 315 272T600 215V480H0Z" fill="#215f4b"/>
      <path d="M0 364Q300 310 600 369V480H0Z" fill="#0c352c"/>
      <path fill="url(#fade)" d="M0 0H120V480H0Z"/>
      <g strokeLinecap="round" strokeLinejoin="round">
        <path stroke="#bce6c8" strokeWidth="4" d="M144 99h76m-43-15h67m251 40h67m-32-14h26"/>
        <path stroke="#195443" strokeWidth="4" d="M389 101q10-2 17 7 3-10 15-12m12 35q8-2 13 5 4-9 12-10"/>
        <ellipse cx="314" cy="414" rx="232" ry="12" fill="#082a23"/>
        {[165,462].map(x=><g key={x} transform={`translate(${x} 321)`}>
          <circle r="90" fill="#103a33" fillOpacity=".42" stroke="#092c26" strokeWidth="15"/>
          {[0,30,60,90,120,150].map(angle=><path key={angle} d="M0-85V85" transform={`rotate(${angle})`} stroke="#b3d5c7" strokeOpacity=".44" strokeWidth="2"/>)}
          <circle r="86" stroke="#e4f6db" strokeWidth="5"/>
          <circle r="8" fill="#edf6d9"/>
        </g>)}
        <path stroke="#92baa5" strokeWidth="5" d="M97 216h141m-125 0 52 105 50-105"/>
        <path fill="#f3b266" d="M111 140h111v73H111z"/>
        <path fill="#d88a46" d="M200 140h22v73h-22z"/>
        <path fill="#ffda91" d="M148 140h19v28l-9-5-10 5z"/>
        <path stroke="#89502e" strokeWidth="3" d="M124 197h25m-25-7h14"/>
        <path stroke="#cdf091" strokeWidth="10" d="M165 321l92-106 46 106H165m92-106 155-12-109 118m159 0-58-138m-147 32-13-34"/>
        <path stroke="#e8f6df" strokeWidth="7" d="M404 183l-11-30h51q17 0 17 13t-17 13"/>
        <path stroke="#0a2e28" strokeWidth="14" d="M223 179h48"/>
        <circle cx="303" cy="321" r="21" fill="#173f33" stroke="#e4f5d6" strokeWidth="5"/>
        <path stroke="#e4f5d6" strokeWidth="5" d="M303 321l18 26h16"/>
        <path stroke="#71a38a" strokeWidth="3" d="M120 442h69m16 0h18m158 0h85"/>
      </g>
    </svg>
  );
}

export default function Home() {
  return (
    <main className="min-h-screen bg-[#f5f8f3] px-4 pb-12 text-[#12392e] sm:px-7">
      <div className="mx-auto max-w-6xl">
        <nav className="flex items-center justify-between gap-2 py-5 sm:py-7">
          <div className="flex items-center gap-2 font-bold tracking-tight sm:gap-3 sm:text-xl">
            <span className="grid size-10 place-items-center rounded-xl bg-[#cef193] text-xl font-extrabold shadow-sm">S</span>
            Sloot pakbonnen
          </div>
          <div className="flex items-center gap-5">
            <a href="#contact" className="hidden text-sm font-medium hover:underline sm:block">Contact</a>
          <Link className="flex items-center gap-2 rounded-xl border border-[#c2d6c9] bg-white px-3 py-3 text-sm font-semibold shadow-sm hover:bg-[#eaf4e9] sm:px-5" href="/auth/login">
            Inloggen <ArrowRight size={16}/>
          </Link>
          </div>
        </nav>
        <section className="grid items-center overflow-hidden rounded-[1.75rem] bg-[#103f33] text-white shadow-xl shadow-green-950/10 lg:grid-cols-[1fr_1.04fr]">
          <div className="px-6 pt-9 sm:px-10 sm:pt-12 lg:py-14 lg:pl-14 lg:pr-0">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.15em] text-[#cef193]">
              <span className="size-2 rounded-full bg-[#cef193]"/> Sloot 2Wielers
            </p>
            <h1 className="mt-5 text-[clamp(2rem,8vw,4rem)] font-bold leading-[1.04] tracking-[-.055em]">
              Je pakbonnen<br/><span className="text-[#cef193]">op één plek.</span>
            </h1>
            <p className="mt-5 max-w-md leading-relaxed text-[#d3e7dd] sm:text-lg">
              Voeg leveringen toe, controleer de artikelen en accordeer pakbonnen voor Delden, Borne en Tubbergen.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link href="/protected" className="group inline-flex items-center gap-3 rounded-xl bg-[#cef193] px-5 py-4 font-semibold text-[#103f33] shadow-lg hover:bg-[#def9ac]">
                Open dashboard <ArrowRight size={19} className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1"/>
              </Link>
              <a href="#werking" className="inline-flex items-center gap-2 py-3 text-sm font-medium hover:underline">Hoe werkt het? <ArrowDown size={16}/></a>
              <a href="#contact" className="py-3 text-sm font-medium underline sm:hidden">Contact</a>
            </div>
          </div>
          <div className="relative self-end max-lg:mx-auto max-lg:w-full max-lg:max-w-lg">
            <DeliveryRide/>
            <div className="absolute inset-y-0 right-0 hidden w-16 bg-gradient-to-l from-[#103f33] sm:block lg:hidden"/>
          </div>
        </section>
        <section id="werking" aria-label="Hoe werkt het?" className="mt-6 grid gap-4 md:grid-cols-3">
          {steps.map(({icon: Icon,title,text,color},index)=>(
            <article key={title} className="rounded-3xl border border-[#dce7df] bg-white p-6 shadow-[0_6px_18px_-12px_#164e39aa]">
              <div className="flex items-center justify-between">
                <span className={`grid size-12 place-items-center rounded-2xl ${color}`}><Icon size={24}/></span>
                <span className="text-sm font-semibold tracking-widest text-[#60796a]">0{index+1}</span>
              </div>
              <h2 className="mt-5 text-xl font-semibold tracking-tight">{title}</h2>
              <p className="mt-2 leading-relaxed text-[#52685e]">{text}</p>
            </article>
          ))}
        </section>
        <ContactForm/>
      </div>
    </main>
  );
}

