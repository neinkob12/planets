import type { UncleDef, UncleId } from '../engine/types.ts';

// Portraits are plain inline SVG. Every id is prefixed with the uncle id, so all three can share a page.
const MICKE_PORTRAIT = `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Don Micke">
<defs>
<radialGradient id="micke-bg" cx=".5" cy=".4" r=".75"><stop offset="0" stop-color="#a5344a"/><stop offset=".55" stop-color="#551a30"/><stop offset="1" stop-color="#1d0a18"/></radialGradient>
<linearGradient id="micke-skin" x1="0" x2="1" y2=".4"><stop offset="0" stop-color="#f7c6a0"/><stop offset=".6" stop-color="#e6a57c"/><stop offset="1" stop-color="#b86f50"/></linearGradient>
<linearGradient id="micke-suit" x1="0" x2="1" y2=".5"><stop offset="0" stop-color="#434a66"/><stop offset="1" stop-color="#191c2c"/></linearGradient>
<linearGradient id="micke-hat" x1="0" x2="1"><stop offset="0" stop-color="#59607c"/><stop offset=".5" stop-color="#353a52"/><stop offset="1" stop-color="#171927"/></linearGradient>
<linearGradient id="micke-cola" x1="0" x2="1"><stop offset="0" stop-color="#7a3a20"/><stop offset=".35" stop-color="#3b170d"/><stop offset="1" stop-color="#180805"/></linearGradient>
<linearGradient id="micke-milk" x1="0" x2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfd8ea"/></linearGradient>
<clipPath id="micke-body"><path d="M12 200C14 164 42 150 76 141H124C158 150 186 164 188 200Z"/></clipPath>
</defs>
<rect width="200" height="200" fill="url(#micke-bg)"/>
<g fill="#ffb08a" opacity=".13"><path d="M0 22 200 6v9L0 31zM0 50 200 34v9L0 59zM0 78 200 62v9L0 87zM0 106 200 90v9L0 115zM0 134 200 118v9L0 143z"/></g>
<g clip-path="url(#micke-body)"><path d="M0 130H200V200H0z" fill="url(#micke-suit)"/>
<path d="M22 200 34 140M36 200 46 140M50 200 58 140M64 200 70 140M136 200 130 140M150 200 142 140M164 200 154 140M178 200 166 140" stroke="#aeb6d6" stroke-width="1.3" opacity=".6"/>
<path d="M150 140C176 150 188 170 190 200H165C166 175 162 155 150 140Z" fill="#080a14" opacity=".4"/></g>
<path d="M78 138 100 200 122 138Z" fill="#f4f1ea"/><path d="M78 138 100 158 122 138 118 130H82Z" fill="#cfc8c0"/>
<path d="M94 154H106L103 163 109 200H91L97 163Z" fill="#d42a45"/><path d="M101 163 109 200H101Z" fill="#8f1430"/>
<path d="M78 137 62 156 72 164 66 170 98 200 84 160Z" fill="#2b3046"/><path d="M122 137 138 156 128 164 134 170 102 200 116 160Z" fill="#1c2032"/>
<path d="M78 137 62 156 72 164 66 170 98 200M122 137 138 156 128 164 134 170 102 200" fill="none" stroke="#69718f" stroke-width="1.2"/>
<path d="M82 122H118V142Q100 158 82 142Z" fill="#b3694c"/>
<ellipse cx="61" cy="97" rx="8" ry="12" fill="#e0a07a"/><ellipse cx="139" cy="97" rx="8" ry="12" fill="#a9634a"/><path d="M58 92q5 4 3 10M142 92q-5 4-3 10" fill="none" stroke="#8a4a38" stroke-width="2"/>
<path d="M62 70C60 98 60 116 72 130 82 142 92 146 100 146S118 142 128 130C140 116 140 98 138 70Z" fill="url(#micke-skin)"/>
<path d="M122 72C130 100 124 126 100 146 112 146 120 140 128 130 140 116 140 98 138 70Z" fill="#8f4a3c" opacity=".3"/>
<path d="M62 70H138L139 84C116 77 84 77 61 84Z" fill="#5b2632" opacity=".55"/>
<path d="M66 116C70 132 84 143 100 143S130 132 134 116C128 124 118 127 100 127S72 124 66 116Z" fill="#6d4a4a" opacity=".3"/>
<path d="M63 74 62 100 68 92 69 74zM137 74 138 100 132 92 131 74z" fill="#2a1c20"/>
<ellipse cx="82" cy="96" rx="9" ry="6.5" fill="#fff8ee"/><ellipse cx="118" cy="96" rx="9" ry="6.5" fill="#f0e2d8"/>
<circle cx="84" cy="96" r="4" fill="#3a2013"/><circle cx="116" cy="96" r="4" fill="#3a2013"/><circle cx="85.500" cy="94.500" r="1.300" fill="#fff"/><circle cx="117.500" cy="94.500" r="1.300" fill="#fff"/>
<path d="M71 91Q82 86 93 96L93 91 72 86zM129 91Q118 86 107 96L107 91 128 86z" fill="#c98463"/>
<path d="M69 86Q82 80 95 91L93 95Q82 87 70 91zM131 86Q118 80 105 91L107 95Q118 87 130 91z" fill="#231519"/>
<path d="M74 104q8 5 15 1M126 104q-8 5-15 1" fill="none" stroke="#a5644c" stroke-width="1.8"/>
<path d="M95 92Q92 104 87 110 88 118 100 118T113 110Q108 104 105 92Z" fill="#edb088"/><path d="M103 93Q108 104 113 110 112 118 100 118 108 112 103 93Z" fill="#b86f50" opacity=".6"/><ellipse cx="96" cy="108" rx="4" ry="3" fill="#ffe0c0" opacity=".7"/>
<path d="M85 130Q102 137 118 126" fill="none" stroke="#6b2a2a" stroke-width="3.500" stroke-linecap="round"/><path d="M94 139q7 3 13 0" fill="none" stroke="#a5644c" stroke-width="2"/>
<path d="M100 117C92 113 82 117 77 123 73 127 68 126 66 122 66 131 77 134 86 131 93 129 97 126 100 125 103 126 107 129 114 131 123 134 134 131 134 122 132 126 127 127 123 123 118 117 108 113 100 117Z" fill="#241519"/>
<path d="M97 119C89 117 83 121 78 126M103 119C111 117 117 121 122 126" fill="none" stroke="#6b4a4c" stroke-width="1.500"/>
<path d="M84 131Q93 129 100 125 107 129 116 131 107 131 100 128 93 131 84 131Z" fill="#fff"/>
<path d="M60 68C60 40 66 20 82 19 92 18 96 25 101 25S112 17 121 20C136 24 140 44 140 68Z" fill="url(#micke-hat)"/>
<path d="M84 21Q98 34 101 48 108 32 119 21 108 20 101 26 94 20 84 21Z" fill="#12141f" opacity=".5"/><path d="M68 50Q70 30 80 24" fill="none" stroke="#98a0bd" stroke-width="3" opacity=".6" stroke-linecap="round"/>
<path d="M60 54Q100 64 140 54L141 70Q100 78 59 70Z" fill="#d42a45"/><path d="M112 59.500 140 54 141 70 112 74Z" fill="#7d1029" opacity=".6"/>
<path d="M30 72C42 62 52 66 60 66 86 74 114 74 140 66 148 66 160 60 171 68 166 82 134 86 100 86S36 86 30 72Z" fill="url(#micke-hat)"/><path d="M32 72C44 66 52 69 60 69 86 77 114 77 140 69 150 69 160 64 169 69" fill="none" stroke="#8991b0" stroke-width="1.800" opacity=".7"/>
<!-- milk -->
<path d="M17 138H57L52 192H22Z" fill="#dfeaff" opacity=".35"/><path d="M18.500 150Q37 155 55.500 150L51 190H23Z" fill="url(#micke-milk)"/><ellipse cx="37" cy="150" rx="18.500" ry="3.500" fill="#fff"/><path d="M17 138H57L52 192H22Z" fill="none" stroke="#eef4ff" stroke-width="2"/><path d="M24 156 27 184" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
<g fill="#e6a57c" stroke="#9c573f" stroke-width="1.300"><rect x="28" y="160" width="34" height="10" rx="5"/><rect x="26" y="169" width="36" height="10" rx="5"/><rect x="28" y="178" width="34" height="10" rx="5"/><path d="M52 200V164Q60 154 68 164L70 200Z"/></g><circle cx="35" cy="174" r="4" fill="#ffd24a" stroke="#93610d"/>
<!-- cola -->
<path d="M156 110H168V126C168 136 178 140 178 152V200H146V152C146 140 156 136 156 126Z" fill="url(#micke-cola)" stroke="#a7694a" stroke-width="1.200"/><path d="M154 104H170V112H154Z" fill="#e8364f"/><path d="M157 104v8M161 104v8M165 104v8" stroke="#8f1430"/><path d="M146 156H178V176H146Z" fill="#e8364f"/><path d="M146 168C156 158 166 174 178 162" fill="none" stroke="#fff" stroke-width="3.500"/><path d="M151 150Q152 142 158 136" fill="none" stroke="#e9b08d" stroke-width="2.500" stroke-linecap="round" opacity=".8"/>
<g fill="#cf8b66" stroke="#8a4a38" stroke-width="1.300"><path d="M130 200 134 172Q142 162 149 172L150 200Z"/><rect x="138" y="174" width="34" height="9" rx="4.500"/><rect x="138" y="182" width="36" height="9" rx="4.500"/><rect x="138" y="190" width="34" height="9" rx="4.500"/></g>
</svg>`;

const STEFAN_PORTRAIT = `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Stefan">
<defs>
<radialGradient id="stefan-bg" cx=".5" cy=".4" r=".75"><stop offset="0" stop-color="#7a55a8"/><stop offset=".55" stop-color="#3a2563"/><stop offset="1" stop-color="#150d2c"/></radialGradient>
<linearGradient id="stefan-skin" x1="0" x2="1" y2=".4"><stop offset="0" stop-color="#fbd8bd"/><stop offset=".6" stop-color="#e9b595"/><stop offset="1" stop-color="#b87c6c"/></linearGradient>
<linearGradient id="stefan-hair" x1="0" x2="1" y2=".6"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#c3c8d8"/><stop offset="1" stop-color="#7b819c"/></linearGradient>
<linearGradient id="stefan-coat" x1="0" x2="1" y2=".4"><stop offset="0" stop-color="#8c2f6b"/><stop offset="1" stop-color="#3c1038"/></linearGradient>
<linearGradient id="stefan-fur" x1="0" x2="1" y2=".7"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#b9a893"/></linearGradient>
<linearGradient id="stefan-wine" x1="0" x2="1"><stop offset="0" stop-color="#d8234f"/><stop offset="1" stop-color="#690a2a"/></linearGradient>
</defs>
<rect width="200" height="200" fill="url(#stefan-bg)"/>
<path d="M0 0H30C36 60 24 130 8 200H0zM200 0H170C164 60 176 130 192 200H200z" fill="#8f1f45"/><path d="M12 0C18 60 12 120 2 170M22 0C28 60 20 120 8 180M188 0C182 60 188 120 198 170M178 0C172 60 180 120 192 180" fill="none" stroke="#4e0d2b" stroke-width="4" opacity=".7"/>
<circle cx="100" cy="84" r="66" fill="none" stroke="#f0c75e" stroke-width="2" opacity=".35"/>
<path d="M16 200C18 166 46 152 76 144H124C154 152 182 166 184 200Z" fill="url(#stefan-coat)"/><path d="M148 154C174 164 184 178 184 200H160C162 180 158 166 148 154Z" fill="#1c0420" opacity=".45"/>
<path d="M80 140H120L112 200H88Z" fill="#f7f1ff"/><path d="M104 140H120L112 200H104Z" fill="#c9bedb"/>
<path d="M85 120H115V146Q100 156 85 146Z" fill="#c08672"/>
<path d="M100 150C92 146 85 152 88 162 82 170 88 178 94 178 96 190 104 190 106 178 113 178 118 170 112 162 115 152 108 146 100 150Z" fill="#fff"/><path d="M100 154Q94 168 98 184M101 154Q109 166 104 182M92 160Q90 168 93 174M110 160Q111 168 108 174" fill="none" stroke="#b9accf" stroke-width="1.800"/><circle cx="100" cy="153" r="5.500" fill="#f0c75e" stroke="#8c5c12"/><circle cx="100" cy="153" r="2.800" fill="#3fd0a0"/>
<path d="M80 138C70 134 62 142 58 146 48 146 46 156 44 160 38 168 44 174 46 178 42 188 50 194 52 200H86C90 186 80 180 84 170 78 162 86 152 80 138Z" fill="url(#stefan-fur)"/><path d="M120 138C130 134 138 142 142 146 152 146 154 156 156 160 162 168 156 174 154 178 158 188 150 194 148 200H114C110 186 120 180 116 170 122 162 114 152 120 138Z" fill="url(#stefan-fur)"/>
<path d="M62 152l3 7M72 146l1 8M56 168l5 5M70 166l3 7M62 184l4 6M76 184l1 7M138 152l-3 7M128 146l-1 8M144 168l-5 5M130 166l-3 7M138 184l-4 6M124 184l-1 7" stroke="#6b5145" stroke-width="3" stroke-linecap="round"/>
<path d="M58 96C42 90 46 72 52 66 46 48 62 34 74 34 84 20 112 18 126 32 142 34 154 50 148 66 156 76 156 92 142 96Z" fill="url(#stefan-hair)"/>
<ellipse cx="65" cy="96" rx="6.500" ry="11" fill="#efc0a3"/><ellipse cx="135" cy="96" rx="6.500" ry="11" fill="#b57967"/>
<path d="M66 66C64 96 66 116 76 130 84 142 94 149 100 149S116 142 124 130C134 116 136 96 134 66 126 50 74 50 66 66Z" fill="url(#stefan-skin)"/><path d="M120 58C130 92 122 126 100 149 107 148 116 142 124 130 134 116 136 96 134 66Z" fill="#8c4a55" opacity=".28"/>
<path d="M75 112Q78 124 84 128 74 124 72 110zM125 112Q122 124 116 128 126 124 128 110z" fill="#9c5a55" opacity=".45"/>
<path d="M60 84C58 62 70 48 88 44 82 54 92 58 108 50 128 46 142 62 140 84 134 78 134 68 126 62 112 66 90 64 76 60 68 66 68 78 60 84Z" fill="url(#stefan-hair)"/><path d="M66 70Q68 56 82 50M90 56Q108 58 122 50M58 60Q62 44 76 40M92 36Q112 26 126 40M136 52q8 6 7 18" fill="none" stroke="#7f86a0" stroke-width="1.800" stroke-linecap="round"/>
<path d="M82 73q18-4 36 0M86 79q14-3 28 0" fill="none" stroke="#bd8470" stroke-width="1.500"/>
<ellipse cx="83" cy="96" rx="8" ry="5" fill="#fffaf2"/><ellipse cx="117" cy="96" rx="9" ry="7.500" fill="#fffaf2"/><circle cx="85" cy="96" r="3.500" fill="#466ea0"/><circle cx="117" cy="96" r="4.200" fill="#466ea0"/><circle cx="85" cy="96" r="1.700" fill="#111"/><circle cx="117" cy="96" r="2" fill="#111"/><circle cx="118.500" cy="94" r="1.300" fill="#fff"/><path d="M74 94Q83 87 92 95" fill="none" stroke="#9c6252" stroke-width="2.500"/>
<path d="M71 88Q82 81 95 90L94 85Q83 76 70 84zM105 82Q116 71 131 79L132 74Q117 65 104 77z" fill="#e9ebf4" stroke="#8b90a8" stroke-width=".8"/>
<circle cx="117" cy="96" r="13" fill="#cdf3ff" opacity=".18"/><circle cx="117" cy="96" r="13" fill="none" stroke="#a87219" stroke-width="4"/><circle cx="117" cy="96" r="13" fill="none" stroke="#ffd870" stroke-width="2"/><path d="M109 92 116 86" stroke="#fff" stroke-width="2.500" stroke-linecap="round" opacity=".9"/><path d="M129 101C140 116 138 136 130 152" fill="none" stroke="#ffd870" stroke-width="1.800" stroke-dasharray="3 1.500"/>
<path d="M97 92Q95 106 91 114 94 120 101 120T109 114Q105 106 104 92Z" fill="#f4c5a6"/><path d="M103 94 109 114Q108 120 100 120 106 112 103 94Z" fill="#b06f5f" opacity=".55"/><ellipse cx="95" cy="114" rx="4" ry="3" fill="#ec8c86" opacity=".55"/><ellipse cx="76" cy="110" rx="6" ry="4" fill="#ec8c86" opacity=".4"/>
<path d="M84 126Q101 136 119 122 117 138 102 139 90 138 84 126Z" fill="#5d1b2b"/><path d="M87 128Q101 136 117 125L115 130Q101 137 89 132Z" fill="#fff"/><path d="M82 125l3 3M121 120l-3 4" stroke="#8c4a45" stroke-width="2" stroke-linecap="round"/>
<path d="M82 124Q92 119 101 122 110 118 120 120 110 125 101 125 92 127 82 124Z" fill="#eceef6" stroke="#8b90a8" stroke-width=".8"/>
<!-- press card with a camera icon and a newspaper layout, no lettering -->
<path d="M126 148 140 170M156 154 146 170" stroke="#3fd0e8" stroke-width="3"/><g transform="rotate(6 145 183)"><rect x="124" y="168" width="44" height="30" rx="3" fill="#0b0716" opacity=".4"/><rect x="122" y="166" width="44" height="30" rx="3" fill="#fffdf4" stroke="#b8ae98"/><path d="M122 169Q122 166 125 166H163Q166 166 166 169V174H122Z" fill="#e23b4e"/><rect x="126" y="178" width="14" height="14" fill="#a8bdd8"/><circle cx="133" cy="183" r="3" fill="#e9b595"/><path d="M127 192Q133 184 139 192Z" fill="#8c2f6b"/><path d="M144 180h18M144 185h18M144 190h11" stroke="#59526b" stroke-width="2"/><circle cx="144" cy="170" r="1.700" fill="#fff"/></g>
<!-- wine -->
<path d="M38 150V188" stroke="#e9f4ff" stroke-width="4"/><ellipse cx="38" cy="190" rx="16" ry="3.500" fill="#dcebfa" opacity=".85"/><path d="M20 98C14 126 22 150 38 150S62 126 56 98Z" fill="#e4f2ff" opacity=".25"/><path d="M18 122Q38 114 58 124C56 140 50 150 38 150S20 140 18 122Z" fill="url(#stefan-wine)"/><ellipse cx="38" cy="121.500" rx="20" ry="4" fill="#f0567c"/><path d="M20 98C14 126 22 150 38 150S62 126 56 98" fill="none" stroke="#f2f8ff" stroke-width="2"/><ellipse cx="38" cy="98" rx="18" ry="3.500" fill="none" stroke="#f2f8ff" stroke-width="1.800"/><path d="M23 108Q21 126 27 138" fill="none" stroke="#fff" stroke-width="3" opacity=".75" stroke-linecap="round"/>
<g fill="#efc0a3" stroke="#a56b5b" stroke-width="1.300"><path d="M30 200Q26 182 30 172 34 160 44 158L48 164 44 172 58 176 58 200Z"/><rect x="24" y="166" width="24" height="8" rx="4"/><rect x="24" y="174" width="25" height="8" rx="4"/><rect x="26" y="182" width="22" height="8" rx="4"/></g><path d="M25 193H61V200H25Z" fill="#fff"/><rect x="30" y="175" width="6" height="6" rx="1" fill="#3fd0a0" stroke="#f0c75e" stroke-width="1.500"/>
</svg>`;

const FLORIAN_PORTRAIT = `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Florian">
<defs>
<radialGradient id="florian-bg" cx=".5" cy=".4" r=".75"><stop offset="0" stop-color="#2f9c9a"/><stop offset=".55" stop-color="#14505f"/><stop offset="1" stop-color="#071a2b"/></radialGradient>
<linearGradient id="florian-skin" x1="0" x2="1" y2=".4"><stop offset="0" stop-color="#f5b98a"/><stop offset=".6" stop-color="#d98f61"/><stop offset="1" stop-color="#9c5638"/></linearGradient>
<linearGradient id="florian-beard" x1="0" x2="1" y2=".5"><stop offset="0" stop-color="#e88436"/><stop offset=".55" stop-color="#b54f1c"/><stop offset="1" stop-color="#652409"/></linearGradient>
<linearGradient id="florian-hat" x1="0" x2="1" y2=".4"><stop offset="0" stop-color="#4d4468"/><stop offset=".5" stop-color="#2b2440"/><stop offset="1" stop-color="#110d1f"/></linearGradient>
<linearGradient id="florian-coat" x1="0" x2="1" y2=".4"><stop offset="0" stop-color="#d1433d"/><stop offset="1" stop-color="#5f1322"/></linearGradient>
<linearGradient id="florian-gold" x1="0" x2="1"><stop offset="0" stop-color="#ffe794"/><stop offset="1" stop-color="#c98a1c"/></linearGradient>
</defs>
<rect width="200" height="200" fill="url(#florian-bg)"/>
<g fill="#d8fff5"><circle cx="18" cy="24" r="1.500"/><circle cx="42" cy="12" r="1"/><circle cx="182" cy="18" r="1.700"/><circle cx="12" cy="92" r="1.200"/><circle cx="188" cy="82" r="1"/><circle cx="26" cy="122" r="1.500"/></g><circle cx="168" cy="44" r="24" fill="#c6fff0" opacity=".16"/><circle cx="168" cy="44" r="17" fill="#e4fff6" opacity=".35"/>
<path d="M14 200C16 168 44 154 76 146H124C156 154 184 168 186 200Z" fill="url(#florian-coat)"/><path d="M78 144H122L114 200H86Z" fill="#f6efdc"/><path d="M84 168h32M85 178h30M86 188h28" stroke="#2f7c98" stroke-width="5"/>
<path d="M78 142 54 154 62 200H90Z" fill="#a62a31"/><path d="M122 142 146 154 138 200H110Z" fill="#6f1826"/><path d="M78 142 54 154 62 200M122 142 146 154 138 200" fill="none" stroke="url(#florian-gold)" stroke-width="3"/><circle cx="72" cy="176" r="4" fill="#ffd45c" stroke="#8b5a10"/><circle cx="74" cy="192" r="4" fill="#ffd45c" stroke="#8b5a10"/>
<path d="M56 76C46 96 50 122 58 138L74 132V76zM144 76C154 96 150 122 142 138L126 132V76z" fill="#702a0c"/><path d="M57 92Q53 112 61 130M143 92Q147 112 139 130" fill="none" stroke="#b9602a" stroke-width="2"/>
<ellipse cx="62" cy="98" rx="7" ry="10" fill="#eba778"/><circle cx="60" cy="113" r="6" fill="none" stroke="#ffd45c" stroke-width="3"/>
<path d="M64 66C62 96 64 116 74 130 84 142 116 142 126 130 136 116 138 96 136 66Z" fill="url(#florian-skin)"/><path d="M122 66Q130 100 116 138 134 130 136 100V66Z" fill="#7a3324" opacity=".3"/><path d="M64 66H136L137 82Q100 70 63 82Z" fill="#4b1f24" opacity=".5"/>
<path d="M63 98C66 108 74 112 84 111 92 108 108 108 116 111 126 112 134 108 137 98 144 122 138 148 122 160 114 166 110 176 101 182 92 176 88 166 79 160 62 148 56 122 63 98Z" fill="url(#florian-beard)"/><path d="M124 111Q136 108 137 98 144 122 138 148 122 160 114 166 110 176 101 182 122 150 124 111Z" fill="#451405" opacity=".4"/>
<path d="M69 116Q70 138 84 152M78 122Q82 146 96 166M122 122Q118 146 106 166M131 116Q130 138 118 152M100 148V174" fill="none" stroke="#f3a45c" stroke-width="1.800" opacity=".55" stroke-linecap="round"/><path d="M96 166h10M96 170h10" stroke="#ffd45c" stroke-width="3"/>
<path d="M78 120Q100 128 122 118 121 142 101 143 82 142 78 120Z" fill="#4d1018"/><path d="M80 121Q100 128 121 119L119 129Q100 136 82 130Z" fill="#fffaf0"/><path d="M90 125v7M100 126v7M110 124v7" stroke="#c9b9a5"/><path d="M103 126.500 110 125 109.500 132 103 133Z" fill="#ffd45c"/><path d="M89 138Q100 132 112 138 108 143 101 143 93 142 89 138Z" fill="#dd5a62"/>
<path d="M100 111C92 106 78 108 68 118 80 124 92 122 100 117 108 122 120 124 132 114 122 106 108 106 100 111Z" fill="#c65f25"/><path d="M96 113Q84 111 75 117M104 113Q116 110 125 114" fill="none" stroke="#f3a45c" stroke-width="1.600"/>
<ellipse cx="83" cy="92" rx="9.500" ry="7.500" fill="#fffaf0"/><circle cx="85" cy="92" r="4.500" fill="#2a9d72"/><circle cx="85" cy="92" r="2.200" fill="#111"/><circle cx="87" cy="90" r="1.500" fill="#fff"/><path d="M72 90Q83 80 94 91" fill="none" stroke="#8a4630" stroke-width="2.500"/><path d="M70 83Q82 73 96 81L95 86Q82 79 71 88Z" fill="#a34716"/><path d="M74 101q9 4 16 0" fill="none" stroke="#a45d3d" stroke-width="1.600"/>
<path d="M64 74 108 86M128 86 138 80" stroke="#0d0a16" stroke-width="3.500"/><path d="M105 83Q118 78 131 83 132 101 119 104 106 102 105 83Z" fill="#171224"/><path d="M109 86Q118 83 127 86" fill="none" stroke="#6b628a" stroke-width="2" stroke-linecap="round"/><path d="M114 89 122 97M122 89 114 97" stroke="#d9d2ea" stroke-width="2" stroke-linecap="round"/>
<path d="M96 88Q95 100 89 106 91 113 101 113T111 106Q105 100 104 88Z" fill="#eaa273"/><path d="M103 90 111 106Q109 113 100 113 107 106 103 90Z" fill="#96492f" opacity=".6"/><ellipse cx="97" cy="104" rx="3.500" ry="2.500" fill="#ffd9b0" opacity=".75"/>
<path d="M62 69Q100 57 138 69L137 80Q100 68 63 80Z" fill="#e0413d"/><g fill="#fff"><circle cx="74" cy="72" r="1.800"/><circle cx="88" cy="69" r="1.800"/><circle cx="103" cy="68" r="1.800"/><circle cx="118" cy="70" r="1.800"/><circle cx="130" cy="73" r="1.800"/></g>
<path d="M28 60C40 58 54 44 62 28 76 12 90 20 100 14 110 20 124 12 138 28 146 44 160 58 172 60 168 74 150 78 138 73 116 62 84 62 62 73 50 78 32 74 28 60Z" fill="url(#florian-hat)"/><path d="M28 60C40 58 54 44 62 28 76 12 90 20 100 14 110 20 124 12 138 28 146 44 160 58 172 60" fill="none" stroke="url(#florian-gold)" stroke-width="3.500" stroke-linejoin="round"/><path d="M60 62Q68 38 82 28" fill="none" stroke="#877aa9" stroke-width="3" opacity=".5" stroke-linecap="round"/>
<path d="M84 53 116 33M84 33 116 53" stroke="#e8dfcb" stroke-width="4" stroke-linecap="round"/><path d="M88 37C88 24 112 24 112 37 112 43 108 45 107 50H93C92 45 88 43 88 37Z" fill="#fffaf0"/><path d="M106 29Q114 34 111 41 108 45 107 50H102Q108 40 106 29Z" fill="#c6b9a4"/><circle cx="95" cy="38" r="3.300" fill="#1c1630"/><circle cx="105" cy="38" r="3.300" fill="#1c1630"/><path d="M100 41l-2 4h4zM97 47v3M100 47v3M103 47v3" fill="#1c1630" stroke="#1c1630"/>
<!-- fist bump -->
<path d="M136 200 142 170H186L194 200Z" fill="url(#florian-coat)"/><path d="M138 166H188L190 180H136Z" fill="url(#florian-gold)"/><path d="M174 167H188L190 180H176Z" fill="#8b5a10" opacity=".5"/>
<path d="M140 126Q138 118 146 116H182Q191 118 190 130L186 160Q184 168 176 168H150Q142 166 140 156Z" fill="url(#florian-skin)"/>
<g fill="#eba778" stroke="#8a4630" stroke-width="1.500"><rect x="136" y="112" width="14" height="29" rx="7"/><rect x="149" y="109" width="14" height="31" rx="7"/><rect x="162" y="110" width="14" height="30" rx="7"/><rect x="175" y="114" width="13" height="27" rx="6.500"/><path d="M138 142Q150 134 168 140 176 144 172 151 160 156 146 154 136 152 138 142Z"/></g><path d="M140 118q3-3 6 0M153 115q3-3 6 0M166 116q3-3 6 0M178 120q3-3 6 0" fill="none" stroke="#ffe0bd" stroke-width="2.500" stroke-linecap="round"/><rect x="161.500" y="127" width="15" height="6" rx="2" fill="url(#florian-gold)" stroke="#8b5a10"/>
<path d="M130 108 124 101M150 102 148 93M170 102 173 93M190 109 197 102" stroke="#ffe794" stroke-width="3.500" stroke-linecap="round"/>
</svg>`;

export const UNCLES: Record<UncleId, UncleDef> = {
  micke: {
    id: 'micke', name: 'Don Micke', title: 'Godfather of the Milky Way', planet: 'Casa Cola', color: '#ff7088', portrait: MICKE_PORTRAIT,
    greetings: [
      'You come to me, on the day of my milk delivery, and you ask for a favor?',
      'Sit. Have a milk. Have a cola. Never ask what happens when I mix them.',
      'They call me Don Micke. My mother calls me Michael. You are not my mother.',
      'I am a simple man. I want respect, loyalty and a glass with exactly three ice cubes.',
      'Nice little empire you got there. Would be a shame if somebody spilled cola on it.',
    ],
    eventLines: [
      'Protection money day! I took {amount} credits. You are now protected from me, until next time.',
      'My boys stopped by {planet} and collected {amount} credits. They also finished your milk. Sorry about the milk.',
      'The cola fund was looking a little flat, so you just donated {amount} credits. Very generous. Very voluntary.',
      '{planet} had no milk in the fridge when I visited. That is a fine of {amount} credits. I do not make the rules. Wait, I do.',
      'I made your treasurer an offer he could not refuse. It was a cola. He gave me {amount} credits.',
    ],
    quests: [
      { title: 'A Small Favor', brief: 'My milk fridge has a wobbly leg and it is embarrassing the family. Bring me 40 minerals and I will give you 200 credits.', done: 'Look at that. Level. Not one drop spilled. You are a good kid.', need: { resource: 'minerals', amount: 40 }, reward: { credits: 200 }, turns: 10 },
      { title: 'The Cola Investment', brief: 'I am opening a cola fountain, totally legal, stop asking. Bring me 120 credits and you get back 320.', done: 'The fountain is flowing and nobody asked for a permit. Here is your cut.', need: { resource: 'credits', amount: 120 }, reward: { credits: 320 }, turns: 10 },
      { title: 'The Golden Cow', brief: 'Every Don needs a statue. Mine is a cow, life size, very tasteful. Bring me 130 minerals and one of my frigates is yours, plus 150 credits.', done: 'She is beautiful. I am not crying, it is condensation from the glass. Take the frigate.', need: { resource: 'minerals', amount: 130 }, reward: { ship: 'frigate', credits: 150 }, turns: 12 },
      { title: 'An Offer You Cannot Refuse', brief: 'I am buying the Milky Way. The name alone is worth it. Bring me 350 credits and you get a family cruiser and 300 credits.', done: 'You are family now. Family gets a cruiser. Family also does the dishes on Sunday.', need: { resource: 'credits', amount: 350 }, reward: { ship: 'cruiser', credits: 300 }, turns: 15 },
    ],
  },
  stefan: {
    id: 'stefan', name: 'Stefan', title: 'Oligarch and Editor in Chief of The Stefan Times', planet: 'Chateau Stefan', color: '#d9a8ff', portrait: STEFAN_PORTRAIT,
    greetings: [
      'Breaking news: you are standing on my carpet. More at eight.',
      'Welcome! I plan to destroy everyone, but first we let the wine breathe.',
      'The Stefan Times, all the news that I decide is news. Would you like to be a headline or an obituary?',
      'I own forty moons, nine newspapers and one good corkscrew. I would only miss the corkscrew.',
      'Ah, a visitor! Tonight I pair a dry red with the total collapse of civilization.',
    ],
    eventLines: [
      'BREAKING: {planet} shelled by a handsome billionaire! Defense levels lost: {amount}. Photos on page two.',
      'I asked for a red with more punch and my gunners misheard me. {planet} is down {amount} on defense. Cheers!',
      'Slow news day, so I made some. Defense at {planet} just dropped by {amount}. Exclusive interview, please?',
      'Today in The Stefan Times: my plan to destroy everyone begins at {planet}. Defense damage: {amount}. Weather: sunny.',
      'I rate the defenses of {planet} two stars, with hints of rust and panic. I removed {amount} of the weaker levels.',
    ],
    quests: [
      { title: 'Stop the Presses', brief: 'My printing press broke while printing my own face, it was simply too much glory. Bring me 50 minerals for new parts and earn 240 credits.', done: 'The presses roll again! Page one is me. Page two is also me. You are in the crossword.', need: { resource: 'minerals', amount: 50 }, reward: { credits: 240 }, turns: 10 },
      { title: 'Subscriber of the Year', brief: 'Buy the platinum subscription to The Stefan Times. Bring me 150 credits and the welcome gift is a frigate plus 100 credits.', done: 'Congratulations, you can never cancel. Your frigate is parked behind the wine cellar.', need: { resource: 'credits', amount: 150 }, reward: { ship: 'frigate', credits: 100 }, turns: 10 },
      { title: 'The Orbital Wine Cellar', brief: 'Gravity is bad for my vintage, so the cellar must go to space. Bring me 160 minerals and I will pay you 550 credits.', done: 'Forty thousand bottles in orbit! If one falls, it is a weapon. If none fall, it is a party.', need: { resource: 'minerals', amount: 160 }, reward: { credits: 550 }, turns: 12 },
      { title: 'The Doomsday Edition', brief: 'I am funding a machine that destroys everyone, with a free poster inside. Bring me 400 credits and you get a cruiser and 400 credits.', done: 'The machine works! Sadly it only opens bottles. Doom is postponed, take the cruiser and a glass.', need: { resource: 'credits', amount: 400 }, reward: { ship: 'cruiser', credits: 400 }, turns: 15 },
    ],
  },
  florian: {
    id: 'florian', name: 'Florian', title: 'Pirate Captain of the Sticky Fingers', planet: 'Ahoi Cove', color: '#4fe8c4', portrait: FLORIAN_PORTRAIT,
    greetings: [
      'Ahoi! Fist bump! Do not check your pockets yet.',
      'Ahoi ahoi! Bring it in, knuckles first. Nice ring, by the way. It is mine now.',
      'Ahoi, landlubber! I would never steal from you. Again. Today. Before lunch.',
      'Ahoi! Welcome to my cove. Everything you see here fell off a freighter.',
      'Ahoi, best friend! One bump for luck, one bump for trust, one bump while my parrot takes your wallet.',
    ],
    eventLines: [
      'Ahoi! I borrowed {amount} minerals from {planet}. Borrowed forever, that is. Fist bump!',
      'Ahoi from {planet}! Great party, lovely people, unlocked warehouse. I left with {amount} minerals.',
      'Your guards at {planet} wanted a fist bump. While they were bumping, I was pumping {amount} minerals into my hold. Ahoi!',
      'Ahoi! If you are missing {amount} minerals at {planet}, it was not me. If you are not missing them yet, count again.',
      'X marks the spot, and the spot was {planet}. I dug up {amount} minerals, right out of your storage. Ahoi and bye!',
    ],
    quests: [
      { title: 'Ahoi, Leaky Ship', brief: 'Ahoi! My ship has a hole in it, and the hole has a hole. Bring me 30 minerals and I will hand you a scout and 80 credits, almost legally mine.', done: 'Ahoi, she floats! Fist bump! Take the scout, and please repaint it soon.', need: { resource: 'minerals', amount: 30 }, reward: { ship: 'scout', credits: 80 }, turns: 8 },
      { title: 'Bail Out the Parrot', brief: 'Ahoi! My parrot got arrested for stealing crackers, I am so proud. Bring me 100 credits for bail and I will dig up 300 for you.', done: 'Ahoi, he is free! He already stole the keys. And your pen. Here is your treasure.', need: { resource: 'credits', amount: 100 }, reward: { credits: 300 }, turns: 10 },
      { title: 'The Giant Fist', brief: 'Ahoi! I am building a fist so big it can bump a moon. Bring me 150 minerals and you get a frigate and 200 credits.', done: 'BOOM! Did you feel that? The moon bumped back! Ahoi, the frigate is yours.', need: { resource: 'minerals', amount: 150 }, reward: { ship: 'frigate', credits: 200 }, turns: 12 },
      { title: 'The Last Honest Heist', brief: 'Ahoi! I want to steal the biggest treasure in the galaxy and I need a chest to put it in. Bring me 200 minerals and your share is 900 credits.', done: 'Ahoi, we are rich! I counted your share twice and only stole a little. Fist bump, partner!', need: { resource: 'minerals', amount: 200 }, reward: { credits: 900 }, turns: 15 },
    ],
  },
};
