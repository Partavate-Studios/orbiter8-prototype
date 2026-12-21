<template>
  <!-- One of the small icons (libs/small-icons.js) as a round HUD button's icon: the list of what's in the
       system by default (a phone's Objects tab), or the one named. -->
  <g>
    <icon>
      <path :d="SMALL_ICONS[name]" transform="scale(1.6)" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
    </icon>
  </g>
</template>

<script>
import Icon from '@/components/star-map/hud/icons/_icon-container.svg'
import { SMALL_ICONS } from '@/libs/small-icons'

export default {
  name: 'ListIcon',
  components: { Icon },
  props: {
    name: { type: String, default: 'all' }
  },
  data() {
    return { SMALL_ICONS }
  }
}
</script>
