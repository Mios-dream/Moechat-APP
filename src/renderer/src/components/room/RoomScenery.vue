<template>
  <div class="scenery" :class="phase" aria-hidden="true">
    <WindowView :phase="phase" />
    <svg viewBox="0 0 1440 900" preserveAspectRatio="none">
      <defs>
        <linearGradient id="wall" x2="1" y2=".7">
          <stop stop-color="#fff5e9" />
          <stop offset=".6" stop-color="#ffdecf" />
          <stop offset="1" stop-color="#d6a6af" />
        </linearGradient>
        <linearGradient id="desk" x2=".7" y2="1">
          <stop stop-color="#edae88" />
          <stop offset=".4" stop-color="#ffe0bb" />
          <stop offset=".8" stop-color="#f9c89b" />
          <stop offset="1" stop-color="#df9474" />
        </linearGradient>
        <linearGradient id="jade">
          <stop stop-color="#5e8394" />
          <stop offset=".16" stop-color="#8cbec9" />
          <stop offset=".33" stop-color="#c9f0e2" />
          <stop offset=".72" stop-color="#95d3cb" />
          <stop offset="1" stop-color="#689694" />
        </linearGradient>
        <linearGradient id="brass">
          <stop stop-color="#aa6c48" />
          <stop offset=".38" stop-color="#ffe6aa" />
          <stop offset=".87" stop-color="#e29960" />
          <stop offset="1" stop-color="#a35c3e" />
        </linearGradient>
        <pattern id="wallpaper" width="45" height="45" patternUnits="userSpaceOnUse">
          <path d="M22 0L45 22 22 45 0 22Z" stroke="white" fill="none" />
          <path d="M22 18l3 4-3 4-3-4z" fill="#ce8f89" />
        </pattern>
        <g id="plant">
          <path
            d="M-3 0Q-8-46-39-75M3-5Q10-39 54-65M0-4L1-91"
            stroke="#62947c"
            fill="none"
            stroke-width="4"
          />
          <path
            d="M0-63Q-36-87-4-122q28 33 4 59M-17-39q-51-9-54-51 49 0 54 51M12-32q6-47 60-46-12 46-60 46"
            fill="#7ab794"
          />
          <path
            d="M-10-20q-44 17-73-14 45-23 73 14M7-18q20-28 67-18-21 34-67 18m5-48q-3-27 27-35Q49-73 12-66"
            fill="#a9ce94"
          />
          <path
            d="M-14-37Q-40-70-61-82M13-34q19-26 52-39m-65 9v-45M8-18l56-15"
            stroke="#c2dfa8"
            stroke-width="3"
            fill="none"
          />
          <path
            d="M-53-14H53L42 44Q34 62 0 62t-43-18Z"
            fill="url(#wood)"
            stroke="#c79689"
            stroke-width="3"
          />
          <rect
            x="-57"
            y="-23"
            width="114"
            height="18"
            rx="8"
            fill="#fff5ee"
            stroke="#e6bcb5"
            stroke-width="3"
          />
          <path
            d="M-49 12q13 16 24 0 13 16 25 0 12 16 24 0 12 16 23 0"
            stroke="#ee999a"
            stroke-width="6"
            fill="none"
          />
        </g>
        <g id="stack">
          <g
            v-for="(color, i) in ['#7892b8', '#ffa995', '#ecd4ab', '#84bdba', '#ac8ba6']"
            :key="i"
            :transform="'translate(' + i * 31 + ' 0) scale(1 ' + (1 - (i % 3) * 0.1) + ')'"
          >
            <rect
              width="31"
              height="142"
              y="-142"
              rx="4"
              :fill="color"
              stroke="#79546c"
              stroke-opacity=".36"
              stroke-width="2"
            />
            <path d="M3-129h25M3-20h25M3-15h25" stroke="#ffdfaa" stroke-width="3" />
            <rect x="8" y="-113" width="15" height="41" rx="3" fill="#fff6e4" opacity=".76" />
          </g>
        </g>
        <g id="print">
          <rect x="-4" y="-2" width="111" height="125" fill="#8b5561" opacity=".22" />
          <rect width="108" height="118" fill="#fffdf3" />
          <rect x="7" y="7" width="94" height="86" fill="#aaceec" />
          <circle cx="68" cy="31" r="16" fill="#fff4c5" />
          <path d="M7 76l41-35 44 42 9-8v18H7z" fill="#747da8" />
          <path d="M32 55l16-14 17 16-16-5-5 6-4-5z" fill="#fbe7ed" />
          <path d="M7 74q32 8 94-14v33H7" fill="#ecabbe" />
          <path d="M7 79q47 8 94-8v22H7" fill="#89b9bf" />
          <path d="M32 0l46-5" stroke="#e9b984" stroke-width="15" opacity=".82" />
        </g>
        <radialGradient id="bulb">
          <stop stop-color="#fff2b7" stop-opacity=".9" />
          <stop offset=".45" stop-color="#ffae64" stop-opacity=".45" />
          <stop offset="1" stop-color="#ff8c55" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="beam" x2="0" y2="1">
          <stop stop-color="#fff3b2" stop-opacity=".66" />
          <stop offset="1" stop-color="#ffe3aa" stop-opacity="0" />
        </linearGradient>
      </defs>

      <g class="interior">
        <path d="M990 0h450v900H990z" fill="url(#wall)" />
        <path d="M990 0h450v900H990z" fill="url(#wallpaper)" opacity=".34" />
        <path d="M993 0v590" stroke="#9b695f" opacity=".22" stroke-width="16" />
        <path d="M1014 190h426v59h-375z" fill="#ae706b" opacity=".22" />
        <use href="#stack" transform="translate(1084 168) scale(.81)" />
        <use href="#stack" transform="translate(1247 167) skewX(17) scale(.54 .79)" />
        <use href="#plant" transform="translate(1392 117) scale(.83)" />
        <path
          d="M1066 181v75l73-75m196 0v75l73-75"
          fill="#b37b70"
          stroke="#cc9481"
          stroke-width="8"
        />
        <rect x="1020" y="165" width="438" height="31" rx="6" fill="#b97b72" />
        <rect
          x="1016"
          y="163"
          width="438"
          height="19"
          rx="4"
          fill="url(#desk)"
          stroke="#fce0b6"
          stroke-width="2"
        />
        <path d="M1009 221q220 102 449-6" stroke="#ba8972" stroke-width="3" fill="none" />
        <use href="#print" transform="translate(1063 248) rotate(10) scale(.84)" />
        <g transform="translate(1208 276) rotate(-9) scale(.74)">
          <use href="#print" />
          <path d="M7 7h94v86H7z" fill="#ffd6c6" />
          <circle cx="38" cy="48" r="21" fill="#fff7db" />
          <path d="M7 54h94v39H7z" fill="#98b8cc" />
          <path d="M69 19v45h-31zM73 33v30h16z" fill="#fff9ed" />
          <path d="M36 67h56l-12 10H45z" fill="#926887" />
          <path d="M9 61h19m-11 10h14m12 12h39" stroke="#ffeabd" stroke-width="3" />
        </g>
        <use href="#plant" transform="translate(210 486) scale(1.05)" />
        <path d="M0 706h361v194H0" fill="#cb8c84" />
        <path d="M0 719h355v181H0" fill="#fbccaa" />
        <path d="M0 730h334v170H0" fill="#916473" />
        <use href="#stack" transform="translate(-4 884)" />
        <use href="#stack" transform="translate(154 884)" />
        <path d="M0 674h380v39H0" fill="url(#desk)" stroke="#d68c77" stroke-width="4" />
        <use href="#stack" transform="translate(73 673) scale(1.04 .77)" />
        <use href="#stack" transform="translate(268 673) skewX(14) scale(.54 .76)" />
        <path d="M0 715l300-104H0" fill="#fff5d5" opacity=".25" />
        <path
          d="M256 905q-9-244 45-268t299-16q52 6 54 88v201"
          fill="#b87885"
          stroke="#915a78"
          stroke-width="6"
        />
        <path d="M279 905q-9-232 45-256t266-10q36 2 41 95v176" fill="#e8a5b1" />
      </g>

      <g class="interior">
        <path d="M738 793h714v125H747z" fill="#a96760" />
        <rect
          x="846"
          y="826"
          width="535"
          height="111"
          rx="12"
          fill="#dd9273"
          stroke="#92586b"
          stroke-width="6"
        />
        <path
          d="M930 882h96m175 0h96"
          stroke="url(#brass)"
          stroke-width="13"
          stroke-linecap="round"
        />
        <path d="M855 617h596v203H704v-29z" fill="#b56d62" stroke="#9c6262" stroke-width="6" />
        <path
          d="M844 598h610v193H701z"
          fill="url(#desk)"
          stroke="#fce1b3"
          stroke-width="6"
          stroke-linejoin="round"
        />
        <path
          d="M721 774h726m-685-60h728m-670-74h643m-447 87q113 4 201 0t154 2m-87 34h152m-493-88q73-7 195 2"
          fill="none"
          stroke="#c17e69"
          stroke-width="3"
          opacity=".24"
        />
        <ellipse cx="1383" cy="655" rx="124" ry="21" fill="#8d5457" opacity=".4" />
        <use href="#stack" transform="translate(1338 640) skewX(6) scale(.97 1.32)" />
        <path d="M855 617l109 3-102 162H727z" fill="#fff4ca" opacity=".28" />
      </g>
      <g class="lamp">
        <ellipse cx="1262" cy="657" rx="97" ry="20" fill="#7e4d56" opacity=".3" />
        <ellipse
          cx="1254"
          cy="643"
          rx="75"
          ry="21"
          fill="url(#brass)"
          stroke="#955d4a"
          stroke-width="3"
        />
        <path
          d="M1181 641q16-54 73-54 62 0 73 54-70 22-146 0Z"
          fill="url(#jade)"
          stroke="#8a6358"
          stroke-width="3"
        />
        <path d="M1254 613V477q0-44-49-61l-12-4" fill="none" stroke="#965b4d" stroke-width="22" />
        <path
          d="M1254 613V477q0-44-49-61l-12-4"
          fill="none"
          stroke="url(#brass)"
          stroke-width="17"
        />
        <circle cx="1254" cy="554" r="16" fill="url(#brass)" stroke="#9f5d48" stroke-width="3" />
        <path d="M1202 479v83" stroke="#cc9859" stroke-width="3" />
        <path
          d="M1202 552l5 10 11 2-8 7 2 11-10-5-10 5 2-11-8-7 11-2z"
          fill="#ffdb8d"
          stroke="#c18a58"
          stroke-width="2"
        />
        <g transform="rotate(-17 1168 479)">
          <rect
            x="1152"
            y="367"
            width="36"
            height="48"
            rx="13"
            fill="url(#brass)"
            stroke="#975d48"
            stroke-width="3"
          />
          <path
            d="M1078 484a91 90 0 0 1 182 0l-1 9h-179z"
            fill="url(#jade)"
            stroke="#926d5a"
            stroke-width="4"
          />
          <path
            d="M1102 452q9-24 35-33"
            stroke="#fffdeb"
            opacity=".83"
            stroke-width="9"
            fill="none"
            stroke-linecap="round"
          />
          <ellipse
            cx="1169"
            cy="486"
            rx="94"
            ry="18"
            fill="#fff6cc"
            stroke="url(#brass)"
            stroke-width="9"
          />
          <ellipse cx="1169" cy="491" rx="33" ry="16" fill="#fffcdd" />
        </g>
      </g>
      <g v-if="phase !== 'day'" :opacity="phase === 'night' ? 1 : 0.64">
        <ellipse cx="1148" cy="533" rx="310" ry="295" fill="url(#bulb)" />
        <path d="M1087 513L853 762h437l-40-304z" fill="url(#beam)" />
        <ellipse cx="1083" cy="717" rx="302" ry="109" fill="url(#bulb)" />
        <ellipse
          cx="1171"
          cy="489"
          rx="86"
          ry="13"
          fill="#fffddc"
          transform="rotate(-17 1171 489)"
        />
      </g>
      <g class="cup" transform="translate(883 619)">
        <ellipse cx="9" cy="72" rx="73" ry="13" fill="#a25e57" opacity=".37" />
        <ellipse cx="0" cy="66" rx="67" ry="14" fill="#fff2df" stroke="#cb9281" stroke-width="4" />
        <path d="M36 18q44-10 25 22-8 10-28 10" fill="none" stroke="#fff4e2" stroke-width="12" />
        <path
          d="M-43 0q-1 69 26 69h34Q43 69 43 0"
          fill="url(#wood)"
          stroke="#c98980"
          stroke-width="3"
        />
        <ellipse rx="43" ry="11" fill="#a66548" stroke="#fff4e5" stroke-width="6" />
        <path d="M0 51c-36-18-10-38 0-23 11-15 35 6 0 23" fill="#ee8091" />
        <path
          class="steam"
          d="M-15-18c-20-31 15-26-4-59M7-24c21-28-11-25 11-62"
          fill="none"
          stroke="#fff"
          opacity=".8"
          stroke-width="5"
          stroke-linecap="round"
        />
      </g>
      <g class="pen" transform="translate(1189 745) rotate(-21)">
        <path d="M0 8h140" stroke="#a36b73" stroke-width="13" opacity=".42" />
        <rect
          x="13"
          y="-7"
          width="133"
          height="14"
          rx="6"
          fill="#637592"
          stroke="#525273"
          stroke-width="2"
        />
        <path d="M-3 0l21-7V7zM102-8h7V8h-7zm32 0h6V8h-6Z" fill="#fac272" />
        <path d="M32-3h63" stroke="white" opacity=".7" stroke-width="2" />
      </g>
    </svg>
    <div class="light" />
    <div
      v-for="n in 16"
      :key="n"
      class="dust"
      :style="{
        left: ((n * 43) % 96) + '%',
        top: ((n * 17) % 85) + 14 + '%',
        animationDelay: -n * 1.4 + 's'
      }"
    />
  </div>
</template>

<script setup lang="ts">
import WindowView from './WindowView.vue'
import type { Phase } from './roomTime'
defineProps<{ phase: Phase }>()
</script>

<style scoped>
.scenery,
.scenery > svg,
.light {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.scenery {
  background: #ffdcbe;
  --sky-top: #64b6f2;
  --sky-mid: #a0dcff;
  --horizon: #fffbe5;
  --water: #79cfdd;
  --cloud-top: #fffefb;
  --cloud-shadow: #cddffb;
  --sun: #fffee3;
  --far: #8ab6d0;
  --roof: #708fc0;
  --house: #fff2de;
  --glass: #96c6de;
  --shade: none;
}
.dusk {
  --sky-top: #8884d5;
  --sky-mid: #ffa4a0;
  --horizon: #ffdb9c;
  --water: #fcaf89;
  --cloud-top: #ffe3b8;
  --cloud-shadow: #e4989b;
  --sun: #fff6be;
  --far: #b5809e;
  --roof: #80678e;
  --house: #ffc9a0;
  --glass: #fff1ac;
  --shade: sepia(0.28) saturate(1.5) hue-rotate(-15deg) brightness(0.88);
}
.night {
  --sky-top: #152355;
  --sky-mid: #364c97;
  --horizon: #928bce;
  --water: #5366ac;
  --cloud-top: #5766a8;
  --cloud-shadow: #394a87;
  --sun: #fff8ce;
  --far: #545591;
  --roof: #343661;
  --house: #696897;
  --glass: #ffda90;
}
.scenery :deep(.interior),
.lamp {
  filter: var(--shade);
  transition: filter 0.65s;
}
.night :deep(.interior) {
  filter: brightness(0.55) saturate(0.8) hue-rotate(230deg);
}
.night .lamp {
  filter: brightness(0.9) saturate(0.72);
}
.light {
  background:
    radial-gradient(ellipse at 45% 33%, #fffef62e 0, transparent 55%),
    linear-gradient(110deg, #9239711f, transparent 24%, transparent 82%, #883d5826);
}
.night .light {
  background: radial-gradient(ellipse at 76% 62%, transparent 13%, #35326e24 30%, #17164744 85%);
}
.dusk .light {
  background:
    linear-gradient(25deg, #a84a732c, transparent 66%),
    radial-gradient(ellipse at 54% 40%, #ffdd7433, transparent 66%);
}
.dust {
  position: absolute;
  border-radius: 50%;
  width: 5px;
  height: 5px;
  box-shadow: 0 0 7px 1px #fff8c4;
  background: #fff9de;
  animation: float 11s infinite ease-in-out;
}
.dust:nth-child(even) {
  width: 3px;
  height: 3px;
  animation-duration: 8s;
}
.steam {
  animation: float 4s ease-in-out infinite;
}
@keyframes float {
  from {
    opacity: 0;
  }
  48% {
    opacity: 0.84;
  }
  to {
    transform: translate(13px, -45px);
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .dust,
  .steam {
    animation: none;
  }
}
</style>
