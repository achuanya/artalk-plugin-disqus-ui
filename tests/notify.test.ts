import type { EditorRefs } from '../src/shared/types'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { computeNotifyPlacement, setupNotify } from '../src/editor/notify'

// Minimal DOMRect stand-in: jsdom has no layout engine, and the placement
// math only reads top/bottom/width/height/left/right.
function makeRect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({}),
  } as DOMRect
}

function flushMutation(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('computeNotifyPlacement', () => {
  it('places the toast above the anchor when there is enough room', () => {
    const placement = computeNotifyPlacement({
      boundsTop: 0,
      boundsBottom: 900,
      formTop: 256,
      anchorTop: 256,
      anchorBottom: 304,
      notifyHeight: 30,
    })
    expect(placement).toEqual({ side: 'top', top: -38 })
  })

  it('flips below the anchor when the visible bounds have no room above', () => {
    const placement = computeNotifyPlacement({
      boundsTop: 0,
      boundsBottom: 768,
      formTop: 10,
      anchorTop: 10,
      anchorBottom: 160,
      notifyHeight: 30,
    })
    expect(placement).toEqual({ side: 'bottom', top: 158 })
  })

  it('clamps inside the bounds when neither side has enough room', () => {
    const placement = computeNotifyPlacement({
      boundsTop: 0,
      boundsBottom: 80,
      formTop: 0,
      anchorTop: 20,
      anchorBottom: 70,
      notifyHeight: 30,
    })
    expect(placement).toEqual({ side: 'top', top: 8 })
  })

  it('clamps a bottom placement inside the bounds', () => {
    const placement = computeNotifyPlacement({
      boundsTop: 0,
      boundsBottom: 70,
      formTop: 0,
      anchorTop: 5,
      anchorBottom: 40,
      notifyHeight: 30,
    })
    expect(placement).toEqual({ side: 'bottom', top: 32 })
  })

  it('handles an editor scrolled above the visible bounds', () => {
    const placement = computeNotifyPlacement({
      boundsTop: 0,
      boundsBottom: 800,
      formTop: -100,
      anchorTop: -100,
      anchorBottom: -50,
      notifyHeight: 30,
    })
    expect(placement).toEqual({ side: 'bottom', top: 108 })
  })

  it('keeps the toast inside bounds shorter than the toast itself', () => {
    const placement = computeNotifyPlacement({
      boundsTop: 0,
      boundsBottom: 20,
      formTop: 0,
      anchorTop: 100,
      anchorBottom: 150,
      notifyHeight: 30,
    })
    expect(placement).toEqual({ side: 'top', top: 8 })
  })

  it('flips below when a clipping ancestor cuts off the space above', () => {
    const placement = computeNotifyPlacement({
      boundsTop: 232,
      boundsBottom: 900,
      formTop: 253,
      anchorTop: 253,
      anchorBottom: 303,
      notifyHeight: 32,
    })
    expect(placement).toEqual({ side: 'bottom', top: 58 })
  })

  it('clamps inside a clipping ancestor bounds', () => {
    const placement = computeNotifyPlacement({
      boundsTop: 232,
      boundsBottom: 340,
      formTop: 253,
      anchorTop: 253,
      anchorBottom: 303,
      notifyHeight: 32,
    })
    expect(placement).toEqual({ side: 'bottom', top: 47 })
  })
})

describe('setupNotify', () => {
  function buildRefs(container: HTMLElement = document.body) {
    const $form = document.createElement('div')
    const $inputBox = document.createElement('div')
    const $plugPanelWrap = document.createElement('div')
    const $notifyWrap = document.createElement('div')
    $plugPanelWrap.style.display = 'none'
    $form.append($inputBox, $plugPanelWrap, $notifyWrap)
    container.appendChild($form)

    let formRect = makeRect(381, 256, 578, 10)
    let boxRect = makeRect(381, 256, 578, 50)
    let panelRect = makeRect(381, 0, 578, 0)

    vi.spyOn($form, 'getBoundingClientRect').mockImplementation(() => formRect)
    vi.spyOn($inputBox, 'getBoundingClientRect').mockImplementation(() => boxRect)
    vi.spyOn($plugPanelWrap, 'getBoundingClientRect').mockImplementation(() => panelRect)
    Object.defineProperty($notifyWrap, 'offsetHeight', {
      configurable: true,
      get: () => ($notifyWrap.childElementCount > 0 ? 30 : 0),
    })

    // setupNotify only touches these four nodes; the remaining EditorRefs
    // entries belong to other controllers and are irrelevant here.
    const refs = { $form, $inputBox, $plugPanelWrap, $notifyWrap } as unknown as EditorRefs

    return {
      refs,
      $notifyWrap,
      setRects(next: { form?: DOMRect; box?: DOMRect; panel?: DOMRect }) {
        if (next.form) formRect = next.form
        if (next.box) boxRect = next.box
        if (next.panel) panelRect = next.panel
      },
    }
  }

  function appendNotify($notifyWrap: HTMLElement): void {
    const el = document.createElement('div')
    el.className = 'atk-notify atk-fade-in'
    el.textContent = '内容已自动恢复'
    $notifyWrap.appendChild(el)
  }

  it('anchors above the input box and flips below when space above runs out', async () => {
    const { refs, $notifyWrap, setRects } = buildRefs()
    const controller = setupNotify(refs)

    appendNotify($notifyWrap)
    await flushMutation()
    expect($notifyWrap.classList.contains('atk-notify-placed')).toBe(true)
    expect($notifyWrap.style.getPropertyValue('--atk-notify-top')).toBe('-38px')
    expect($notifyWrap.getAttribute('data-atk-notify-place')).toBe('top')

    // Editing state: guest fields push the form bottom below the input box and
    // the editor is near the top of the viewport, so the toast flips below.
    setRects({
      form: makeRect(381, 10, 578, 150),
      box: makeRect(381, 10, 578, 114),
    })
    appendNotify($notifyWrap)
    await flushMutation()
    expect($notifyWrap.getAttribute('data-atk-notify-place')).toBe('bottom')
    expect($notifyWrap.style.getPropertyValue('--atk-notify-top')).toBe('158px')

    controller.dispose()
  })

  it('treats a floating plug panel as part of the protected area', async () => {
    const { refs, $notifyWrap, setRects } = buildRefs()
    const controller = setupNotify(refs)

    const panel = refs.$plugPanelWrap
    panel.style.display = 'block'
    panel.style.position = 'absolute'
    setRects({
      form: makeRect(381, 100, 578, 50),
      box: makeRect(381, 100, 578, 50),
      panel: makeRect(381, 60, 578, 40),
    })

    appendNotify($notifyWrap)
    await flushMutation()
    controller.refresh?.()
    expect($notifyWrap.getAttribute('data-atk-notify-place')).toBe('top')
    expect($notifyWrap.style.getPropertyValue('--atk-notify-top')).toBe('-78px')

    controller.dispose()
  })

  it('flips below when a clipping ancestor cuts off the space above', async () => {
    const $card = document.createElement('div')
    $card.style.overflow = 'hidden'
    document.body.appendChild($card)
    vi.spyOn($card, 'getBoundingClientRect').mockReturnValue(makeRect(290, 232, 700, 668))

    const { refs, $notifyWrap } = buildRefs($card)
    const controller = setupNotify(refs)

    appendNotify($notifyWrap)
    await flushMutation()
    expect($notifyWrap.getAttribute('data-atk-notify-place')).toBe('bottom')
    expect($notifyWrap.style.getPropertyValue('--atk-notify-top')).toBe('58px')

    controller.dispose()
  })

  it('maps core inline colors to theme level attributes', async () => {
    const { refs, $notifyWrap } = buildRefs()
    const controller = setupNotify(refs)

    const cases = [
      ['#2ebcfc', 'i'],
      ['#ffc721', 'w'],
      ['#ff6f6c', 'e'],
      ['#57d59f', 's'],
    ] as const
    for (const [color, level] of cases) {
      const el = document.createElement('div')
      el.className = 'atk-notify atk-fade-in'
      el.style.backgroundColor = color
      el.textContent = 'notice'
      $notifyWrap.appendChild(el)
      await flushMutation()
      expect(el.getAttribute('data-atk-notify-level')).toBe(level)
    }

    // Unknown colors fall back to the default info palette (no level attr).
    const custom = document.createElement('div')
    custom.className = 'atk-notify'
    custom.style.backgroundColor = '#123456'
    $notifyWrap.appendChild(custom)
    await flushMutation()
    expect(custom.hasAttribute('data-atk-notify-level')).toBe(false)

    controller.dispose()
    for (const el of Array.from($notifyWrap.children)) {
      expect(el.hasAttribute('data-atk-notify-level')).toBe(false)
    }
  })

  it('resets placement when the stack empties and on dispose', async () => {
    const { refs, $notifyWrap } = buildRefs()
    const controller = setupNotify(refs)

    appendNotify($notifyWrap)
    await flushMutation()
    expect($notifyWrap.classList.contains('atk-notify-placed')).toBe(true)

    $notifyWrap.replaceChildren()
    await flushMutation()
    expect($notifyWrap.classList.contains('atk-notify-placed')).toBe(false)
    expect($notifyWrap.style.getPropertyValue('--atk-notify-top')).toBe('')
    expect($notifyWrap.getAttribute('data-atk-notify-place')).toBeNull()

    appendNotify($notifyWrap)
    await flushMutation()
    controller.dispose()
    expect($notifyWrap.classList.contains('atk-notify-placed')).toBe(false)
    expect($notifyWrap.getAttribute('data-atk-notify-place')).toBeNull()

    // Disposed observers must not touch the DOM anymore.
    appendNotify($notifyWrap)
    await flushMutation()
    expect($notifyWrap.classList.contains('atk-notify-placed')).toBe(false)
    controller.dispose()
  })
})
