<template>
  <svg viewBox="0 0 256 191" class="piano-rabbit" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="key-tint" x2="0" y2="1">
        <stop stop-color="#fff" />
        <stop offset="1" stop-color="#fff3f8" />
      </linearGradient>
      <path id="ivory" d="M0 0v35q0 4 4 4h10q4 0 4-4V0z" fill="url(#key-tint)" stroke="#eab7cd" />
      <rect id="ebony" width="10" height="24" rx="3" fill="#a38ebc" />
      <path
        id="piano-note"
        d="M0 0v-18l15 -3v18m-15-2c-12-1-10 11 0 5zm15-3c-12-1-10 11 0 5z"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linejoin="round"
        fill="currentColor"
      />
      <path id="piano-spark" d="M0-10Q1 0 8 0Q1 0 0 10Q-1 0-8 0Q-1 0 0-10" fill="currentColor" />
    </defs>
    <g stroke="#dfa6c6" stroke-width="1.25" opacity=".42">
      <path
        v-for="n in 5"
        :key="n"
        d="M-10 62Q52 101 119 74T267 55"
        :transform="'translate(0 ' + n * 6 + ')'"
      />
    </g>
    <use href="#piano-note" transform="translate(42 78) rotate(-15)" color="#efa0bd" />
    <use href="#piano-note" transform="translate(216 109) rotate(12) scale(.78)" color="#bb9cde" />
    <use href="#piano-spark" x="193" y="34" color="#f7bb5b" />
    <use href="#piano-spark" x="63" y="106" color="#f7bb5b" />
    <use href="#piano-spark" x="78" y="40" color="#c6ace6" />
    <g stroke="#907895" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
      <path
        d="M88 142Q78 119 97 108Q70 85 107 62C81 4 115 -2 122 57H134C146 -4 178 14 149 62Q185 83 157 109Q174 122 166 142Z"
        fill="#fffbfa"
      />
      <path
        d="M111 56Q100 25 107 32L118 55M139 55Q155 17 152 36L145 58"
        stroke="#ffc5d6"
        fill="#ffc5d6"
      />
      <path d="M104 84q5 7 10 0m26 0q5 7 10 0m-28 8q2 5 5 1q3 4 5-1" />
      <path stroke="#ffafc8" stroke-width="6" d="M101 94h8m35 0h8" />
      <path d="M127 116Q100 96 111 123L127 119Q153 135 144 108Z" fill="#ffafc5" stroke="#ce789a" />
      <circle cx="127" cy="117" r="4" fill="#ffde91" />
    </g>
    <g transform="translate(-7 140)">
      <rect x="-4" y="-6" width="277" height="60" fill="#eeb4cf" rx="5" />
      <use v-for="i in 15" :key="i" :x="(i - 1) * 18" href="#ivory" />
      <use
        v-for="i in [1, 2, 4, 5, 6, 8, 9, 11, 12, 13, 15]"
        :key="'key' + i"
        :x="i * 18 - 5"
        href="#ebony"
      />
    </g>
    <g fill="#fffbfa" stroke="#907895" stroke-width="2.5">
      <ellipse cx="102" cy="137" rx="12" ry="10" />
      <ellipse cx="153" cy="137" rx="12" ry="10" />
    </g>
  </svg>
</template>
<style scoped>
.piano-rabbit {
  width: 100%;
  height: auto;
  max-height: 100%;
  display: block;
}
</style>
