import { createRouter, createWebHashHistory } from 'vue-router'
import Game from '@/components/playgame'
import TitleDeck from '@/components/title/title-deck.vue'
import { useGameStateStore } from '@/stores/gamestate'
import IntroScreen from '@/components/intro/intro-screen.vue'

export default createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      name: 'Title Screen',
      component: TitleDeck
    },
    {
      path: '/play',
      name: 'Play',
      component: Game,
      // The game needs a loaded player with a ship; anyone else starts at the title.
      beforeEnter: () => {
        const gameState = useGameStateStore()
        return gameState.gameDataLoaded && gameState.haveShip ? true : '/'
      }
    },
    {
      path: '/intro',
      name: 'Intro',
      component: IntroScreen,
      // A new pilot's way in: connected and read, with no ship yet.
      beforeEnter: () => {
        const gameState = useGameStateStore()
        if (!gameState.gameDataLoaded) return '/'
        return gameState.haveShip ? '/play' : true
      }
    },
    // Dev builds only: Minerva's face and its test console, and try-outs of new title screens.
    // Production builds drop them, files and all.
    ...(import.meta.env.DEV
      ? [
          { path: '/minerva-lab', name: 'Minerva Lab', component: () => import('@/components/minerva/minerva-lab.vue') },
          { path: '/title-lab', name: 'Title Lab', component: () => import('@/components/title/title-lab.vue') },
          // (one ship to turn round and look at: Koda, 2026-12-23)
          { path: '/ship-viewer', name: 'Ship Viewer', component: () => import('@/components/title/ship-viewer.vue') },
          // (the title before the observation deck: flat, the SVG scene behind its buttons)
          { path: '/title-flat', name: 'Flat Title', component: () => import('@/components/title/title-screen.vue') }
        ]
      : [])
  ]
})
