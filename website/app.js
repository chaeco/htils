/* Chaeco documentation controls; the documents also work without JavaScript. */
;(() => {
  'use strict'
  const root = document.documentElement
  const en = root.lang.startsWith('en')
  const text = (english, chinese) => en ? english : chinese
  const key = 'chaeco-docs-theme'
  const theme = document.querySelector('[data-theme-toggle]')

  function setTheme(value) {
    root.dataset.theme = value
    const next = value === 'light' ? text('Dark', '深色') : text('Light', '浅色')
    theme.textContent = next
    theme.setAttribute('aria-label', text('Switch to ' + next.toLowerCase() + ' theme', '切换至' + next + '主题'))
  }

  let saved
  try { saved = localStorage.getItem(key) } catch { /* Storage can be disabled. */ }
  setTheme(saved === 'light' ? 'light' : 'dark')
  theme.hidden = false
  theme.addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light'
    setTheme(next)
    try { localStorage.setItem(key, next) } catch { /* Session only. */ }
  })

  for (const container of document.querySelectorAll('.demo__panel, .cta__cmd')) {
    const code = container.querySelector('code')
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'copy'
    const label = text('Copy', '复制')
    button.textContent = label
    button.setAttribute('aria-live', 'polite')
    let timer
    button.addEventListener('click', async () => {
      clearTimeout(timer)
      try {
        await navigator.clipboard.writeText(code.textContent)
        button.textContent = text('Copied', '已复制')
      } catch {
        const selection = window.getSelection()
        if (selection) {
          const range = document.createRange()
          range.selectNodeContents(code)
          selection.removeAllRanges()
          selection.addRange(range)
          button.textContent = text('Selected', '已选中')
        } else {
          button.textContent = text('Copy manually', '请手动复制')
        }
      }
      timer = setTimeout(() => { button.textContent = label }, 2200)
    })
    if (container.matches('pre')) {
      const wrapper = document.createElement('div')
      wrapper.className = 'install-command'
      container.before(wrapper)
      wrapper.append(container, button)
    } else {
      container.prepend(button)
    }
  }

  const nav = document.querySelector('[data-tabs]')
  const tabs = Array.from(nav.querySelectorAll('[role=tab]'))
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')))
  if (tabs.length === 0 || panels.some(panel => !panel)) return

  function selectTab(index) {
    tabs.forEach((tab, i) => {
      const active = i === index
      tab.setAttribute('aria-selected', String(active))
      tab.tabIndex = active ? 0 : -1
      tab.classList.toggle('is-active', active)
      panels[i].hidden = !active
      panels[i].classList.toggle('is-active', active)
    })
  }

  nav.setAttribute('role', 'tablist')
  tabs.forEach((tab, i) => {
    panels[i].setAttribute('role', 'tabpanel')
    panels[i].setAttribute('aria-labelledby', tab.id)
    panels[i].removeAttribute('aria-label')
    panels[i].querySelector('.example-label').hidden = true
    tab.addEventListener('click', () => selectTab(i))
    tab.addEventListener('keydown', event => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') return
      const n = event.key === 'Home' ? 0
        : event.key === 'End' ? tabs.length - 1
          : (i + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length
      event.preventDefault()
      selectTab(n)
      tabs[n].focus()
    })
  })
  selectTab(0)
  nav.hidden = false
})()
