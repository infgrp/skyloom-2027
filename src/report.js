import { clockLabel, sceneAt, slowFPS, lateMs } from './measure.js'
import './report.css'

const $ = (id) => document.getElementById(id)
const fixed = (n) => Number(n).toFixed(1)
const span = (a, b) => clockLabel(a) + '–' + clockLabel(b)
const storageKey = 'skyloom.performance.v1'
const stored = () => {
  try {
    const r = JSON.parse(localStorage.getItem(storageKey))
    if (
      r?.version === 1 &&
      r.series?.length === 60 &&
      Array.isArray(r.drops) &&
      r.resolutions?.length &&
      Number.isFinite(r.avgFPS)
    )
      return r
  } catch {}
}
function comparison(r, previous) {
  if (
    !previous?.complete ||
    !r.complete ||
    previous.resolutions.length !== 1 ||
    r.resolutions.length !== 1 ||
    previous.resolutions[0].pixels !== r.resolutions[0].pixels
  )
    return null
  return { created: previous.created, avgFPS: previous.avgFPS, minFPS: previous.minFPS }
}
const delta = (n) => (n > 0 ? '+' : '') + fixed(n)
function node(tag, cls, text) {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text != null) el.textContent = text
  return el
}

export function reportPanel({ replay, pause }) {
  const dialog = $('results'),
    launcher = $('lastReport')
  let last = stored(),
    timer
  launcher.hidden = !last
  const chart = $('frameBars'),
    cursor = $('secondCursor')
  function select(s) {
    const b = last.series[s]
    const text = b
      ? clockLabel(s) +
        '  ' +
        b.scene +
        '  ·  ' +
        fixed(b.fps) +
        ' FPS  ·  최장 ' +
        fixed(b.maxFrameMs) +
        ' ms'
      : clockLabel(s) + '  측정 기록 없음'
    $('selectedSample').textContent = text
    cursor.value = s
    cursor.setAttribute('aria-valuetext', text)
    chart.querySelector('.selected')?.classList.remove('selected')
    chart.children[s].classList.add('selected')
  }
  cursor.oninput = () => select(Number(cursor.value))
  function open() {
    if (!last || dialog.open) return
    pause()
    const r = last
    $('reportKind').textContent = r.complete ? '전체 공연' : '부분 측정'
    $('reportMeta').textContent =
      r.resolutions[0].pixels +
      (r.resolutions.length > 1 ? ' 외 ' + (r.resolutions.length - 1) + '회 변경' : '') +
      '  ·  ' +
      fixed(r.duration) +
      '초  ·  ' +
      r.frames.toLocaleString('ko-KR') +
      ' 프레임'
    $('average').textContent = fixed(r.avgFPS)
    $('minimum').textContent = fixed(r.minFPS)
    $('worst').textContent = fixed(r.longestMs)
    $('lowestTime').textContent = span(r.minSecond, r.minSecond + 1)
    $('worstTime').textContent = clockLabel(r.worstAt) + '  ·  ' + sceneAt(r.worstAt)
    $('compare').textContent = r.previous
      ? '직전 대비 ' + delta(r.avgFPS - r.previous.avgFPS)
      : '목표 60 FPS'
    $('reportDate').textContent = new Date(r.created).toLocaleString('ko-KR', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
    const max = Math.max(60, ...r.series.map((x) => x?.fps || 0))
    chart.replaceChildren(
      ...r.series.map((b) => {
        const bar = node('i', b ? (b.slow ? 'slow' : '') : 'unmeasured')
        if (b) bar.style.setProperty('--bar', (100 * b.fps) / max + '%')
        return bar
      }),
    )
    $('chartScale').textContent = Math.ceil(max) + ' FPS'
    const rows = $('slowList')
    rows.replaceChildren()
    $('dropCount').textContent = r.drops.length + '개'
    for (const row of r.drops) {
      const button = node('button', 'dropRow')
      button.append(
        node('span', '', span(row.start, row.end)),
        node('span', '', row.scene),
        node('strong', '', fixed(row.minFPS) + ' FPS'),
        node('span', '', fixed(row.maxFrameMs) + ' ms'),
      )
      button.onclick = () => {
        let second = row.start
        for (let i = row.start + 1; i < row.end; i++)
          if (r.series[i].fps < r.series[second].fps) second = i
        select(second)
        $('plot').scrollIntoView({ block: 'nearest' })
      }
      rows.append(button)
    }
    if (!r.drops.length) rows.append(node('p', 'smoothRun', '기준을 벗어난 구간이 없습니다.'))
    $('explain').textContent =
      (r.complete ? '' : '마지막 위치 이동 이후만 측정했습니다. ') +
      '최저 FPS는 1초 단위로 계산합니다. ' +
      slowFPS +
      ' FPS 미만이거나 프레임 간격이 ' +
      lateMs +
      ' ms를 넘으면 주황색으로 표시합니다.'
    $('rawData').hidden = true
    $('copyState').textContent = ''
    select(r.minSecond)
    dialog.showModal()
    dialog.scrollTop = 0
    rows.scrollTop = 0
    $('listHint').hidden = rows.scrollHeight <= rows.clientHeight
  }
  function complete(r, auto) {
    if (!r) return
    r.previous = comparison(r, last)
    last = r
    launcher.hidden = false
    try {
      localStorage.setItem(storageKey, JSON.stringify(r))
    } catch {}
    if (auto) open()
  }
  function raw() {
    return JSON.stringify(last, null, 2)
  }
  function fallback() {
    const field = $('rawData')
    field.hidden = false
    field.value = raw()
    field.focus()
    field.select()
    field.setSelectionRange(0, field.value.length)
    $('copyState').textContent = '선택한 내용을 길게 눌러 복사하세요.'
  }
  $('copyReport').onclick = async () => {
    try {
      await navigator.clipboard.writeText(raw())
      clearTimeout(timer)
      $('copyState').textContent = '측정 결과를 복사했습니다.'
      timer = setTimeout(() => ($('copyState').textContent = ''), 3000)
    } catch {
      fallback()
    }
  }
  $('saveReport').onclick = () => {
    const url = URL.createObjectURL(new Blob([raw()], { type: 'application/json' }))
    const a = node('a')
    a.href = url
    a.download = 'Skyloom-FPS-' + last.created.slice(0, 19).replaceAll(':', '-') + '.json'
    dialog.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
  launcher.onclick = open
  $('closeResults').onclick = () => dialog.close()
  $('repeatShow').onclick = () => {
    dialog.close()
    replay()
  }
  return { complete, dialog }
}
