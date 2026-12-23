<template>
  <g>
    <icon>
      <!-- the power sign, as on the title's console: a ring open at the top, a stroke down into it -->
      <g fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round">
        <path d="M -7.07 -8.43 A 11 11 0 1 0 7.07 -8.43" />
        <path d="M 0 -14 L 0 -2" />
      </g>
    </icon>
  </g>
</template>

<script>
import Icon from './_icon-container.svg'

export default {
  name: 'PowerIcon',
  components: {
    Icon
  }
}
</script>
