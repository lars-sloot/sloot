import { LoginForm } from "@/components/login-form";

export default function Page() {
  return (
    <main className="sloot-login">
      <section className="login-box">
        <div className="login-scene">
          <div className="flex items-center gap-3 text-lg font-semibold">
            <span className="sloot-mark grid size-10 place-items-center rounded-xl">S</span>
            Sloot pakbonnen
          </div>
          <svg aria-hidden="true" viewBox="0 0 440 370" fill="none" className="login-ride">
            <circle cx="305" cy="104" r="72" fill="#d0ed94"/>
            <path fill="#407d66" d="M0 113Q80 82 204 148T440 105V370H0Z"/>
            <path fill="#306954" d="M0 196Q95 215 214 149T440 143V370H0Z"/>
            <path fill="#205441" d="M0 164Q125 129 256 206T440 167V370H0Z"/>
            <path d="M0 266Q218 205 440 261V370H0Z" fill="#103c31"/>
            <g strokeLinecap="round" strokeLinejoin="round">
              <g stroke="#d9efe3" strokeWidth="5">
                <circle cx="117" cy="222" r="65"/><circle cx="319" cy="222" r="65"/>
              </g>
              <g stroke="#cdf091" strokeWidth="7">
                <path d="M117 222L178 136L210 222H117L178 136L275 128L210 222M319 222L274 128L264 103H292Q315 103 308 119Q305 128 294 128M178 136L167 108"/>
                <path d="M148 106H184" stroke="#fff"/>
              </g>
              <circle cx="210" cy="222" r="13" fill="#205441" stroke="#f4faec" strokeWidth="4"/>
              <path d="M210 222L225 242H238M83 308H164M206 308H323" stroke="#8ebca4" strokeWidth="3"/>
              <path d="M58 67H107M81 52H143M357 51l9 5 10-7" stroke="#a9d8bd" strokeWidth="3"/>
            </g>
          </svg>
        </div>
        <div className="login-fields"><LoginForm /></div>
      </section>
    </main>
  );
}
