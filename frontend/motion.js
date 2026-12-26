// All movement of the cards is in this file.
//
// Each card has a normal place in the grid (its "home"). At the top of the page
// we push every card away from home, into a big floating circle. While you
// scroll, the push gets smaller, so the cards fly from the circle to the grid.

const Motion = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const root = document.documentElement
  const hero = document.getElementById('hero')

  let cards = []          // one entry for each card you can see
  let hovered = null      // the card under the mouse
  let pointerX = 0.5      // where on that card the mouse is, from 0 (left) to 1 (right)
  let ringX = 0, ringY = 0, ringScale = 1
  let startedAt = 0       // when the cards first came in
  let lastTime = 0, lastScroll = scrollY
  let dance = 0           // grows when you scroll fast
  let turn = 0            // slow turning of the circle

  const clamp = (value, low, high) => Math.min(high, Math.max(low, value))
  const mix = (from, to, amount) => from + (to - from) * amount
  const smooth = t => t * t * (3 - 2 * t)
  const settle = t => 1 - (1 - t) ** 4            // fast at first, then very gentle

  // Find the home of every card again. Call this when the list or the window changes.
  function measure() {
    const width = root.clientWidth
    ringX = Math.min(width * (width < 640 ? 0.3 : 0.385), 680)
    ringY = Math.min(innerHeight * 0.35, 360)
    ringScale = clamp(Math.min(width / 1700, innerHeight / 960), 0.4, 0.85)
    root.style.setProperty('--ring-x', ringX + 'px')
    root.style.setProperty('--ring-y', ringY + 'px')

    for (const card of cards) {
      const x = card.el.offsetLeft + card.el.offsetWidth / 2
      const y = card.el.offsetTop + card.el.offsetHeight / 2
      if (card.homeX !== undefined) {
        // The home moved: start from the old place and slide to the new one
        card.slideX += card.homeX - x
        card.slideY += card.homeY - y
      }
      card.homeX = x
      card.homeY = y
    }
  }

  // Tell this file which cards are on the page now
  function setCards(elements) {
    const known = new Map(cards.map(card => [card.el, card]))
    cards = elements.map((el, i) => known.get(el) || {
      el, slideX: 0, slideY: 0, pushX: 0, pushY: 0, glint: -45,
      angle: (i / elements.length) * Math.PI * 2
    })
    if (calm) return
    measure()
    if (!startedAt && cards.length) {
      startedAt = performance.now()
      requestAnimationFrame(frame)
    }
  }

  function frame(now) {
    const seconds = Math.min((now - lastTime) / 1000, 0.05)
    lastTime = now
    const follow = speed => 1 - Math.exp(-speed * seconds)

    const scrolled = clamp(scrollY / (hero.offsetHeight - innerHeight * 0.3), 0, 1)
    root.style.setProperty('--scrolled', scrolled.toFixed(4))

    dance += (clamp(scrollY - lastScroll, -45, 45) - dance) * follow(7)
    lastScroll = scrollY
    turn += seconds * 0.09

    const arrived = settle(clamp((now - startedAt) / 2200, 0, 1))
    const middleX = root.clientWidth / 2
    const middleY = innerHeight / 2

    cards.forEach((card, i) => {
      // 1. Place in the circle
      const wanted = (i / cards.length) * Math.PI * 2
      card.angle += (wanted - card.angle) * follow(5)
      const angle = card.angle + turn + scrolled * 2.6 - (1 - arrived) * 1.6
      const depth = Math.sin(angle)               // -1 is far away, 1 is close to you
      const circleX = middleX + Math.cos(angle) * ringX * arrived
      const circleY = middleY + depth * ringY * arrived + Math.sin(now / 1400 + i * 1.7) * 6
      const circleScale = ringScale * (1 + depth * 0.26) * arrived

      // 2. Fly home while scrolling. Later cards leave a little later.
      const home = smooth(clamp(scrolled * 1.45 - (i / cards.length) * 0.45, 0, 1))
      const homeY = card.homeY - scrollY
      let x = mix(circleX, card.homeX, home) - card.homeX
      let y = mix(circleY, homeY, home) - homeY
      const scale = mix(circleScale, 1, home)
      let turnY = Math.cos(angle) * 48 * (1 - home)   // cards at the sides turn away, like on a wheel
      let turnX = 0

      // 3. Float a little. When you scroll fast, a wave runs through the cards.
      const wave = Math.sin(now / 210 - i * 0.55)
      y += Math.sin(now / 1500 + i * 1.3) * 3 * home
      y += wave * dance * 0.55 * home
      turnX -= dance * 0.75 * home
      turnY += wave * dance * 0.7

      // 4. Make space around the card under the mouse
      let pushX = 0, pushY = 0
      if (hovered && hovered !== card && home > 0.9) {
        const gapX = card.homeX - hovered.homeX
        const gapY = card.homeY - hovered.homeY
        const gap = Math.hypot(gapX, gapY)
        const force = clamp(1 - gap / 460, 0, 1) * 18
        pushX = (gapX / gap) * force
        pushY = (gapY / gap) * force
      }
      card.pushX += (pushX - card.pushX) * follow(9)
      card.pushY += (pushY - card.pushY) * follow(9)

      // 5. Slide to a new home after a search
      card.slideX -= card.slideX * follow(7)
      card.slideY -= card.slideY * follow(7)

      x += card.pushX + card.slideX * home
      y += card.pushY + card.slideY * home

      card.el.style.transform =
        `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) perspective(1000px) ` +
        `rotateX(${turnX.toFixed(2)}deg) rotateY(${turnY.toFixed(2)}deg) scale(${scale.toFixed(3)})`
      const far = root.clientWidth < 640
        ? clamp(0.8 - depth, 0, 0.8)              // on a phone the side cards are behind the text
        : (0.5 - depth * 0.5) * 0.62
      card.el.style.setProperty('--far', (far * (1 - home)).toFixed(3))

      // The light on the metal moves when the card turns
      const glint = card === hovered ? pointerX * 70 - 35 : Math.cos(angle) * 40 * (1 - home) - 45 * home + wave * dance
      card.glint += (glint - card.glint) * follow(8)
      card.el.style.setProperty('--glint', card.glint.toFixed(1) + '%')
      card.el.style.zIndex = card === hovered ? 200 : Math.round(mix(60 + depth * 40, 60, home))
    })

    requestAnimationFrame(frame)
  }

  // The card leans towards the mouse
  addEventListener('pointermove', event => {
    const li = event.target.closest?.('.cards li')
    const next = li && cards.find(card => card.el === li) || null
    if (hovered && hovered !== next) {
      hovered.el.firstElementChild.style.removeProperty('--tilt-x')
      hovered.el.firstElementChild.style.removeProperty('--tilt-y')
    }
    hovered = next
    if (!hovered || calm || event.pointerType !== 'mouse') return

    const card = hovered.el.firstElementChild
    const box = hovered.el.getBoundingClientRect()
    const x = clamp((event.clientX - box.left) / box.width, 0, 1)
    const y = clamp((event.clientY - box.top) / box.height, 0, 1)
    pointerX = x
    card.style.setProperty('--tilt-x', (0.5 - y) * 20 + 'deg')
    card.style.setProperty('--tilt-y', (x - 0.5) * 22 + 'deg')
  })

  document.addEventListener('pointerleave', () => { hovered = null })
  if (!calm) {
    addEventListener('resize', measure)
    document.fonts?.ready.then(measure)
  }

  return { setCards, calm }
})()
