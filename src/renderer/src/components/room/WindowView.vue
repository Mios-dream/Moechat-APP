<template>
  <svg class="window-view" viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="sky" x2="0" y2="1">
        <stop stop-color="var(--sky-top)" />
        <stop offset=".58" stop-color="var(--sky-mid)" />
        <stop offset="1" stop-color="var(--horizon)" />
      </linearGradient>
      <linearGradient id="cloud" x2=".3" y2="1">
        <stop stop-color="var(--cloud-top)" />
        <stop offset=".66" stop-color="var(--cloud-top)" />
        <stop offset="1" stop-color="var(--cloud-shadow)" />
      </linearGradient>
      <linearGradient id="bay" x2=".2" y2="1">
        <stop stop-color="var(--water)" />
        <stop offset="1" stop-color="var(--sky-mid)" />
      </linearGradient>
      <radialGradient id="shine">
        <stop stop-color="var(--sun)" stop-opacity=".95" />
        <stop offset=".23" stop-color="var(--sun)" stop-opacity=".52" />
        <stop offset="1" stop-color="var(--sun)" stop-opacity="0" />
      </radialGradient>
      <g id="cumulus" fill="url(#cloud)">
        <path
          d="M0 107q20-12 41-9 12-20 36-15 1-23 24-27 5-22 32-18 15-29 43-24 15-22 51-10 39-3 47 32 14 2 21 19 32-8 42 20 17-4 32 9l38 6-52 2q32 3 50 12l75 8-133 2-55-3-24 4-147-1-38-4z"
        />
        <path
          d="M61 96l81-6 41-9-29 12 63 4-51 3zm119-40q23-32 51-16l-14 2q27 3 35 19l-24-7-9 6-21-5-18 7zm105 33 23-8q17-1 21 8l17 5-32-2z"
          fill="var(--cloud-shadow)"
          opacity=".48"
        />
        <path d="M-73 115h94l-29 3zm235 7 85-2 38 3-102 2zm175-55 67-1 36 3-72 1z" />
      </g>
      <g id="roof">
        <path d="M0 0h68v75H0z" fill="var(--house)" />
        <path d="M0 0h26v75H0zM25 0h45v8H25z" fill="var(--roof)" opacity=".55" />
        <path d="M-8 0l18-22h49L77 0z" fill="var(--roof)" />
        <path d="M-4 0l16-19L27 0z" fill="var(--house)" />
        <path
          d="M6 13h12v16H6zm27 0h11v16H33zm19 0h11v16H52zm-20 29h30v13H32z"
          fill="var(--glass)"
        />
        <path
          d="M-4 0l16-19L27 0h50M11-21h48"
          stroke="var(--cloud-top)"
          fill="none"
          stroke-width="2"
        />
      </g>
      <g id="spark" fill="currentColor">
        <path d="M0-12Q1-1 8 0 1 1 0 12-1 1-8 0-1-1 0-12" />
      </g>
      <linearGradient id="wood" x2="1" y2=".3">
        <stop stop-color="#e5b6a7" />
        <stop offset=".18" stop-color="#ffdfc9" />
        <stop offset=".7" stop-color="#fff9ed" />
        <stop offset=".92" stop-color="#ffe6da" />
        <stop offset="1" stop-color="#cca298" />
      </linearGradient>
      <linearGradient id="drapes" x2="1" y2=".05">
        <stop stop-color="#b288a7" />
        <stop offset=".19" stop-color="#e8aebe" />
        <stop offset=".28" stop-color="#ffd9d8" />
        <stop offset=".5" stop-color="#f1b4c5" />
        <stop offset=".67" stop-color="#fff0e2" />
        <stop offset=".83" stop-color="#ffcfc9" />
        <stop offset="1" stop-color="#fff8ed" />
      </linearGradient>
      <g id="curtain">
        <path d="M0-5H314Q226 286 82 398q85 159 90 484H0" fill="#fff8f3" opacity=".48" />
        <path
          d="M290-5Q216 254 79 395Q213 242 264-5M186-5q-30 208-83 304Q174 186 208-5M91 406q70 182 70 392-19-235-82-372"
          fill="white"
          opacity=".5"
        />
        <path
          d="M0-5H246Q205 224 75 393q61 193 66 496L0 915Z"
          fill="url(#drapes)"
          stroke="#fff7e6"
          stroke-width="4"
        />
        <path
          d="M20-4q72 199 15 385 106-228 84-385M197-4Q161 245 65 381 185 227 214-4M47 408q50 198 12 448l-53 41q49-280 41-489M67 408q53 242 42 456L74 885q34-266-7-477"
          fill="#b77295"
          opacity=".27"
        />
        <path
          d="M22-5q36 162 1 327Q84 108 49-5M139-5q-7 202-93 371Q153 218 167-5M31 422Q47 589 5 809L0 530M48 411q33 134 17 382 39-241-17-382"
          fill="#fff8f0"
          opacity=".45"
        />
        <path
          d="M228-5Q186 219 72 382q60 217 53 487"
          stroke="#fff7eb"
          fill="none"
          stroke-width="6"
          opacity=".73"
        />
        <path
          d="M-5 377q38 18 85 3l-3 26q-37 16-82-5z"
          fill="url(#wood)"
          stroke="#e3a174"
          stroke-width="4"
        />
        <path
          d="M-5 390q43 18 80 0m-10 6q27 52 15 114"
          fill="none"
          stroke="#fdca83"
          stroke-width="5"
        />
        <circle cx="80" cy="489" r="10" fill="#fff0b7" stroke="#df9864" stroke-width="3" />
        <path d="M80 491l20 41-20 11-18-11z" fill="#ffc977" />
        <use href="#spark" transform="translate(75 382) scale(1.6)" color="#fffde1" />
      </g>
    </defs>
    <path d="M0 0h1060v568H0z" fill="url(#sky)" />
    <g v-if="phase === 'night'" fill="#fff8d9">
      <circle v-for="s in stars" :key="s.x" :cx="s.x" :cy="s.y" :r="s.r" :opacity="s.opacity" />
      <use
        v-for="x in [198, 298, 416, 668, 817]"
        :key="x"
        href="#spark"
        color="#fff9da"
        :transform="'translate(' + x + ' ' + (((x * 7) % 287) + 24) + ') scale(.65)'"
      />
      <path d="M377 99q102-33 206-49" stroke="white" stroke-width="1.5" fill="none" opacity=".5" />
      <use href="#spark" transform="translate(377 99)" color="white" />
    </g>
    <circle cx="754" :cy="sunY" :r="phase === 'night' ? 155 : 340" fill="url(#shine)" />
    <circle cx="754" :cy="sunY" :r="phase === 'night' ? 38 : 46" fill="var(--sun)" />
    <g class="cloud-line">
      <use href="#cumulus" transform="translate(60 100) scale(.84 .89)" opacity=".85" />
      <use href="#cumulus" transform="translate(588 235) scale(.84 .7)" opacity=".82" />
      <use href="#cumulus" transform="translate(30 215) scale(1.44 1.24)" />
      <use href="#cumulus" transform="translate(508 318) scale(.45 .3)" opacity=".9" />
      <path
        d="M190 64l142-7 199-31-165 30-78 7zm455 114 101 3 109-14-96 18-61-1zm-17 37 71 5h-86l-64-10z"
        fill="var(--cloud-top)"
        opacity=".7"
      />
    </g>
    <path
      d="M0 407l103-68 41 6 95-42 44 8 127 53 36-8 131 32 84-28 32 5 51-22 50 12 137-68 110-26v168H0z"
      fill="var(--far)"
    />
    <path
      d="M0 406l212-55 86 36 218 19 196-15 73-23 33 5 133-30 89 6v126H0z"
      fill="var(--roof)"
      opacity=".46"
    />
    <path d="M0 406h1040v151H0z" fill="url(#bay)" />
    <g fill="var(--sun)">
      <path
        v-for="i in 16"
        :key="i"
        :transform="
          'translate(' +
          (685 + ((i * 37) % 90)) +
          ' ' +
          (407 + i * 6) +
          ') scale(' +
          ((i % 4) + 0.5) +
          ' 1)'
        "
        d="M-11 0L3-2 34 0 0 2z"
        opacity=".52"
      />
      <path d="M114 422h188l-64 3zm482 29 64-2-24 4zm-9-27h52l-13 2zm-406 25h110l-29 2z" />
    </g>
    <path
      d="M0 490q128-74 277 6l70 13q56-24 114-23l140 32 118-18 118-36 170-57v171H0"
      fill="var(--far)"
    />
    <g>
      <use v-for="(roof, i) in roofs" :key="i" href="#roof" :transform="roof" />
      <path
        d="M217 435v-51m-18 10h36m-26 10h16m0 0q98 71 222 55m-240-65Q148 425 0 431"
        fill="none"
        stroke="var(--roof)"
        stroke-width="3"
      />
      <path
        d="M630 166q9-6 17 5 2-14 13-13M304 255q11-6 18 5 7-15 20-11m-78 28q12-6 21 5 4-13 13-12"
        stroke="var(--roof)"
        fill="none"
        stroke-linecap="round"
        stroke-width="3"
        opacity=".76"
      />
    </g>
    <g class="interior">
      <path d="M-5 559H1020V900H-5" fill="#f2c3ac" />
      <path d="M-5 621H1020V900H-5" fill="#ffe6cf" />
      <path
        d="M18 0v560h943V0M340 0v560M603 0v560M70 225h890"
        stroke="#a57982"
        stroke-width="32"
        opacity=".36"
        fill="none"
      />
      <path
        d="M18 0v560h943V0M340 0v560M603 0v560M70 225h890"
        stroke="url(#wood)"
        stroke-width="24"
        fill="none"
      />
      <path d="M333 0v561M596 0v561M70 217h890" stroke="#fff9e7" stroke-width="5" fill="none" />
      <path d="M0 553h1000v39H0" fill="#b67c77" />
      <path d="M0 551h1000v33H0" fill="url(#wood)" stroke="#ffefcf" stroke-width="5" />
      <path d="M0 559h966" stroke="#ce907b" opacity=".5" stroke-width="4" />
      <use href="#curtain" transform="translate(1020) scale(-.79 1)" />
      <use href="#curtain" />
    </g>
    <path
      v-if="phase !== 'night'"
      d="M190 0h92L0 543V368zm167 0h204L76 900H0V673zm220 0h46L150 900H95z"
      fill="#fff9ea"
      opacity=".19"
    />
  </svg>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import type { Phase } from './roomTime'
const props = defineProps<{ phase: Phase }>()
const sunY = computed(() => (props.phase === 'dusk' ? 324 : 126))
const stars = Array.from({ length: 100 }, (_, i) => ({
  x: 83 + ((i * 167) % 870),
  y: 5 + ((i * i * 31) % 330),
  r: 0.7 + (i % 5) * 0.28,
  opacity: 0.45 + (i % 6) * 0.1
}))
const roofs = Array.from({ length: 19 }, (_, i) => {
  const x = i * 55
  return (
    'translate(' +
    x +
    ' ' +
    (492 + ((i * 23) % 43) - Math.round(Math.abs(450 - x) * 0.078)) +
    ') scale(' +
    (0.9 + (i % 3) * 0.19) +
    ')'
  )
})
</script>
<style scoped>
.window-view {
  width: 100%;
  height: 100%;
  position: absolute;
  inset: 0;
}
.cloud-line {
  animation: cloud-drift 52s ease-in-out alternate infinite;
}
@keyframes cloud-drift {
  to {
    transform: translateX(-48px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .cloud-line {
    animation: none;
  }
}
</style>
