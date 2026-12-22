export function Logo() {
  return <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <path d="M2 24 18 16 34 24 18 33Z" fill="#06664F"/>
    <path d="M2 17 18 9 34 17 18 26Z" fill="#10AB7C" stroke="var(--paper)" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="M2 10 18 2 34 10 18 19Z" fill="#40D5A0" stroke="var(--paper)" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="m10 10 8-4 8 4-8 4.4Z" fill="#087956"/>
  </svg>;
}

export function Stack() {
  return <svg viewBox="0 0 92 88" aria-hidden="true">
    <defs>
      <linearGradient id="stack-side"><stop stopColor="#84BDFF"/><stop offset=".5" stopColor="#4283F1"/><stop offset="1" stopColor="#2156CE"/></linearGradient>
      <linearGradient id="stack-top" x2=".7" y2="1"><stop stopColor="#DAEFFF"/><stop offset="1" stopColor="#71ABFE"/></linearGradient>
    </defs>
    {[32,16,0].map(y => <g key={y} transform={'translate(0 '+y+')'}>
      <path d="M10 22v9q0 3 4 5l27 14q5 3 10 0l27-14q4-2 4-5v-9Z" fill="url(#stack-side)"/>
      <path d="M13 19 41 5q5-2.5 10 0l28 14q6 3 0 7L51 40q-5 3-10 0L13 26q-6-4 0-7" fill="url(#stack-top)" stroke="#E0F1FF" strokeWidth="1.3"/>
      <path d="m20 34 8 4" fill="none" stroke="#D6F2FF" strokeWidth="2.4" strokeLinecap="round"/>
    </g>)}
    <path d="m28 22 18-9 18 9-18 9Z" fill="#DFEEFF" opacity=".78"/>
    <path d="m37 22 9-4.5 9 4.5-9 4.5Z" fill="#72A9FE"/>
  </svg>;
}

export function Chip() {
  return <svg viewBox="0 0 100 90" aria-hidden="true">
    <defs>
      <linearGradient id="chip-side"><stop stopColor="#11B583"/><stop offset=".5" stopColor="#04855D"/><stop offset="1" stopColor="#025F4C"/></linearGradient>
      <linearGradient id="chip-top" x2=".8" y2="1"><stop stopColor="#93F5D0"/><stop offset="1" stopColor="#12C78C"/></linearGradient>
    </defs>
    {[0,1].map(side => <g key={side} transform={side ? 'translate(100) scale(-1 1)' : ''}>
      {[0,1,2,3,4,5].map(i => <path key={i} d="M17 23 9 27v5 M18 53 9 58v6" transform={'translate('+i*5.8+' '+i*3.1+')'} fill="none" stroke="#70BCA9" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>)}
    </g>)}
    <path d="M9 37v12q0 4 4 6l32 18q5 3 10 0l32-18q4-2 4-6V37" fill="url(#chip-side)"/>
    <path d="M12 33 45 15q5-3 10 0l33 18q6 4 0 8L55 59q-5 3-10 0L12 41q-6-4 0-8" fill="url(#chip-top)" stroke="#A1F8DD" strokeWidth="1.4"/>
    <path d="M21 28v9q0 2 3 4l22 12q4 2 8 0l22-12q3-2 3-4v-9Z" fill="url(#chip-side)"/>
    <path d="M23 25 46 12q4-2 8 0l23 13q4 3 0 6L54 44q-4 2-8 0L23 31q-4-3 0-6" fill="url(#chip-top)" stroke="#CBFFEE" strokeWidth="1.3"/>
    <text transform="matrix(.91 .51 -.9 .51 30 24)" fill="#005C47" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="15">CPU</text>
  </svg>;
}

export function Hourglass() {
  return <svg viewBox="0 0 90 90" aria-hidden="true">
    <defs>
      <linearGradient id="gold"><stop stopColor="#FFDC85"/><stop offset=".55" stopColor="#FFB52F"/><stop offset="1" stopColor="#DE7B04"/></linearGradient>
      <linearGradient id="glass"><stop stopColor="#FFF0CE"/><stop offset=".35" stopColor="#FFFEF5"/><stop offset="1" stopColor="#FFDCA0"/></linearGradient>
    </defs>
    {[72,13].map(y => <g key={y} transform={'translate(0 '+y+')'}>
      <path d="M16 0v6a29 9 0 0 0 58 0V0" fill="url(#gold)"/>
      <ellipse cx="45" rx="29" ry="9" fill="#FFCD60"/>
    </g>)}
    <path d="M22 18q23 13 46 0 0 17-18 27 18 11 18 26-23 12-46 0 0-15 18-26-18-11-18-27" fill="url(#glass)" stroke="#F9BD56" strokeWidth="1.4"/>
    <path d="M27 29q19 6 36 0-3 6-17 16v11h-2V45Q30 36 27 29M26 70q9-10 19-11t19 11q-19 9-38 0" fill="url(#gold)"/>
    <ellipse cx="45" cy="13" rx="25" ry="6.6" fill="#FFDE8D"/>
    <path d="M28 26q1 5 6 9M28 64q1-4 5-7" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round"/>
  </svg>;
}
