/**
 * 剧本拆分镜。
 *
 * 这是一条**确定性的规则引擎**，不是一次模型调用。理由：
 *
 *  - 拆分镜的结果要能被手改，而手改后的东西不能在下一次「重新拆分」时被冲掉 ——
 *    规则引擎的输入输出是同一套字段，合并时按场次/顺序对齐即可。
 *  - 没有模型额度也必须能用：从剧本到分镜是创作者的第一道工序，不该卡在「先充钱」上。
 *  - 规则能解释。用户改完之后能看出「因为它写了『特写』，所以景别是特写」。
 *
 * 支持两种剧本写法，可以混：
 *
 *    场 1 内景 咖啡馆 日
 *    林夏：（小声）你迟到了。
 *    旁白：雨一直下。
 *    （她把手收回口袋）
 *
 * 以及自由文本：按句号/问号/感叹号切句，一句一个镜头。
 *
 * 切出来的镜头会带上可推断的字段：台词、景别（「特写/近景/全景」这类词出现在句子里
 * 就直接采用）、运镜（「推进/拉远/摇」等动词）、时长（按台词的字符数估）、转场。
 *
 * @module dsh-ai-video-canvas/split
 */
import type { CameraAngle, CameraMove, Shot, ShotSize, Transition } from './protocol.ts'
import { emptyShot } from './projects.ts'

/** 一句话的种类，决定它进不进球。 */
type LineKind = 'scene' | 'action' | 'dialogue' | 'narration' | 'empty'

interface ScriptLine {
  kind: LineKind
  /** 场次标签（`scene` 行才有），例如 `1`。 */
  scene?: string
  /** 说话人（`dialogue` 行才有）。 */
  speaker?: string
  /** 去掉标签后的正文。 */
  text: string
}

/** `场 1 内景 咖啡馆 日` / `SCENE 12 INT. ...` / `第 3 场` */
const SCENE_RE = /^(?:场|景)?\s*([0-9]+[A-Za-z]?)\b[\s、.:：-]*(.*)$/u
const SCENE_PREFIX_RE = /^(?:场|景|第)\s*/u
/** `林夏：` / `林夏（小声）：` / `LIN XIA:` */
const DIALOGUE_RE = /^([^\s：:（(]{1,24})(?:\s*[（(]([^）)]*)[）)])?\s*[：:]\s*(.*)$/u
/** `（她把手收回口袋）` */
const ACTION_RE = /^[（(](.*)[）)]$/u
/** `旁白：` 单独认一次，别把它当成一个角色。 */
const NARRATION_SPEAKERS = new Set(['旁白', '画外音', '字幕', 'VO', 'V.O.', 'OS', 'O.S.'])

/** 景别关键词：越具体的越优先。 */
const SIZE_HINTS: ReadonlyArray<readonly [RegExp, ShotSize]> = [
  [/大特写|极特写/u, '大特写'],
  [/特写/u, '特写'],
  [/近景|半身/u, '近景'],
  [/中景|腰/u, '中景'],
  [/全景|全身/u, '全景'],
  [/远景|大全景|航拍/u, '远景'],
]

/** 运镜关键词。 */
const MOVE_HINTS: ReadonlyArray<readonly [RegExp, CameraMove]> = [
  [/推近|推进|推镜|向前/u, '推'],
  [/拉远|拉开|后拉/u, '拉'],
  [/摇镜|摇过|横摇|摇/u, '摇'],
  [/移动|平移|横移|跟移/u, '移'],
  [/跟拍|跟随|跟/u, '跟'],
  [/升起|下降|升降|升降机/u, '升降'],
  [/手持|晃动/u, '手持'],
  [/环绕|绕拍|旋转/u, '环绕'],
]

/** 机位关键词。 */
const ANGLE_HINTS: ReadonlyArray<readonly [RegExp, CameraAngle]> = [
  [/过肩/u, '过肩'],
  [/主观|第一人称/u, '主观'],
  [/俯拍|俯视|高机位/u, '俯拍'],
  [/仰拍|仰视|低机位/u, '仰拍'],
  [/鸟瞰|上帝视角|航拍/u, '鸟瞰'],
]

/** 转场关键词。 */
const TRANSITION_HINTS: ReadonlyArray<readonly [RegExp, Transition]> = [
  [/叠化/u, '叠化'],
  [/淡入|淡出/u, '淡入淡出'],
  [/划像|划变/u, '划像'],
  [/匹配剪辑/u, '匹配剪辑'],
]

/** 解析一行。 */
function parseLine(raw: string): ScriptLine {
  const text = raw.trim()
  if (text === '') return { kind: 'empty', text: '' }
  const scene = SCENE_PREFIX_RE.test(text) ? SCENE_RE.exec(text) : null
  if (scene !== null && /^(?:场|景|第)/u.test(text)) {
    const number = scene[1] ?? ''
    return { kind: 'scene', scene: number, text: (scene[2] ?? '').trim() === '' ? text : (scene[2] ?? '').trim() }
  }
  const action = ACTION_RE.exec(text)
  if (action !== null) return { kind: 'action', text: (action[1] ?? '').trim() }
  const dialogue = DIALOGUE_RE.exec(text)
  if (dialogue !== null) {
    const speaker = (dialogue[1] ?? '').trim()
    const body = (dialogue[3] ?? '').trim()
    if (body !== '') {
      return NARRATION_SPEAKERS.has(speaker)
        ? { kind: 'narration', text: body }
        : { kind: 'dialogue', speaker, text: body }
    }
  }
  return { kind: 'action', text }
}

/** 把一段正文切成句子（保留标点）。 */
function sentences(text: string): string[] {
  const parts = text
    .split(/(?<=[。！？!?；;])/u)
    .map(part => part.trim())
    .filter(part => part !== '')
  return parts.length === 0 ? [] : parts
}

/** 按字符数估时长：中文一秒钟约读 5 个字，再留一点呼吸。 */
function durationFor(text: string, hasDialogue: boolean): number {
  const chars = [...text].length
  if (!hasDialogue) return Math.min(6000, Math.max(1500, Math.round(chars * 120)))
  return Math.min(12_000, Math.max(2000, Math.round((chars / 5) * 1000 + 800)))
}

/** 从正文里读出镜头字段。 */
function inferFields(text: string): { shotSize?: ShotSize; cameraMove?: CameraMove; cameraAngle?: CameraAngle; transition?: Transition } {
  const out: { shotSize?: ShotSize; cameraMove?: CameraMove; cameraAngle?: CameraAngle; transition?: Transition } = {}
  for (const [pattern, size] of SIZE_HINTS) {
    if (pattern.test(text)) { out.shotSize = size; break }
  }
  for (const [pattern, move] of MOVE_HINTS) {
    if (pattern.test(text)) { out.cameraMove = move; break }
  }
  for (const [pattern, angle] of ANGLE_HINTS) {
    if (pattern.test(text)) { out.cameraAngle = angle; break }
  }
  for (const [pattern, transition] of TRANSITION_HINTS) {
    if (pattern.test(text)) { out.transition = transition; break }
  }
  return out
}

/** 拆分结果。 */
export interface SplitResult {
  shots: Shot[]
  /** 拆出了几场。 */
  scenes: number
  /** 因为超过上限而被丢掉的句子数（页面上要说清楚）。 */
  dropped: number
}

/** 拆分选项。 */
export interface SplitOptions {
  /** 最多拆出多少个镜头 —— 由授权档位的 `maxShots` 决定。超过的部分丢弃并计数。 */
  maxShots: number
  /** 默认时长（毫秒），用在推断不出时长的句子上。 */
  defaultDurationMs?: number
}

/**
 * 把剧本拆成镜头。
 *
 * 合并规则：同一场里连续的「动作行」合成一个镜头（动作是一次调度，不是几个镜头），
 * 每句台词单独一个镜头（台词是剪辑点）。场景行本身不进球，只更新场次标签。
 */
export function splitScript(script: string, options: SplitOptions): SplitResult {
  const lines = script.split(/\r?\n/u).map(parseLine)
  const shots: Shot[] = []
  let scene: string | undefined
  let scenes = 0
  let dropped = 0
  /** 当前正在累积的动作镜头（同一场内连续动作行合并）。 */
  let pendingAction: { text: string; scene?: string } | undefined
  let pendingScene: string | undefined

  const push = (build: (index: number) => Shot): void => {
    if (shots.length >= options.maxShots) { dropped += 1; return }
    shots.push(build(shots.length + 1))
  }

  const flushAction = (): void => {
    if (pendingAction === undefined) return
    const { text } = pendingAction
    const inferred = inferFields(text)
    const sceneOfShot = pendingScene
    pendingAction = undefined
    push((index) => {
      const shot = emptyShot(index, {
        title: text.length > 18 ? `${[...text].slice(0, 18).join('')}…` : text,
        prompt: text,
        durationMs: options.defaultDurationMs ?? durationFor(text, false),
      })
      if (sceneOfShot !== undefined) shot.scene = sceneOfShot
      if (inferred.shotSize !== undefined) shot.shotSize = inferred.shotSize
      if (inferred.cameraMove !== undefined) shot.cameraMove = inferred.cameraMove
      if (inferred.cameraAngle !== undefined) shot.cameraAngle = inferred.cameraAngle
      if (inferred.transition !== undefined) shot.transition = inferred.transition
      return shot
    })
  }

  for (const line of lines) {
    // 空行是一个明确的「这里断开」：动作镜头在空行处收束。
    if (line.kind === 'empty') { flushAction(); continue }
    if (line.kind === 'scene') {
      flushAction()
      scene = line.scene ?? scene
      pendingScene = scene
      scenes += 1
      continue
    }
    if (line.kind === 'action') {
      const inferred = inferFields(line.text)
      // 带景别/运镜词的动作行独立成一个镜头：那是导演明确写了要一个镜头。
      const separates = inferred.shotSize !== undefined || inferred.cameraMove !== undefined
      if (separates) {
        flushAction()
        push((index) => {
          const shot = emptyShot(index, {
            title: line.text.length > 18 ? `${[...line.text].slice(0, 18).join('')}…` : line.text,
            prompt: line.text,
            durationMs: options.defaultDurationMs ?? durationFor(line.text, false),
            ...inferred,
          })
          if (scene !== undefined) shot.scene = scene
          return shot
        })
        continue
      }
      const merged = pendingAction === undefined ? line.text : `${pendingAction.text} ${line.text}`
      pendingAction = { text: merged }
      pendingScene = pendingScene ?? scene
      continue
    }
    // 台词 / 旁白：先把这个镜头之前的动作收掉，再一句台词一个镜头。
    flushAction()
    for (const sentence of sentences(line.text)) {
      // 台词默认近景（人说话要看清脸），但句子里明写了「特写 / 全景」时以明写的为准 ——
      // 那是作者明确要求的一个镜头。
      const inferred = inferFields(sentence)
      push((index) => {
        const shot = emptyShot(index, {
          title: `${line.speaker ?? '旁白'}：${sentence.length > 14 ? `${[...sentence].slice(0, 14).join('')}…` : sentence}`,
          prompt: `${line.speaker ?? '旁白'}：${sentence}`,
          durationMs: options.defaultDurationMs ?? durationFor(sentence, true),
          shotSize: inferred.shotSize ?? '近景',
          ...inferred.cameraMove === undefined ? {} : { cameraMove: inferred.cameraMove },
          ...inferred.cameraAngle === undefined ? {} : { cameraAngle: inferred.cameraAngle },
          ...inferred.transition === undefined ? {} : { transition: inferred.transition },
        })
        if (scene !== undefined) shot.scene = scene
        if (line.kind === 'dialogue') shot.dialogue = `${line.speaker ?? ''}：${sentence}`
        else shot.dialogue = sentence
        return shot
      })
    }
  }
  flushAction()
  return { shots, scenes, dropped }
}

/**
 * 把新拆出来的镜头合并回已有的镜头列表。
 *
 * 规则：已有的镜头**不删**。同一条提示词（`prompt`）已经存在的，保留用户改过的字段；
 * 新的追加在后面。这样「剧本改了一句，再点一次拆分」不会把改过的镜头全冲掉。
 */
export function mergeShots(existing: readonly Shot[], incoming: readonly Shot[]): { shots: Shot[]; added: number; kept: number } {
  const byPrompt = new Map<string, Shot>()
  for (const shot of existing) {
    if (shot.prompt !== '') byPrompt.set(shot.prompt.trim(), shot)
  }
  const out: Shot[] = [...existing]
  let added = 0
  let kept = 0
  for (const shot of incoming) {
    const key = shot.prompt.trim()
    if (key !== '' && byPrompt.has(key)) { kept += 1; continue }
    out.push(shot)
    added += 1
  }
  out.forEach((shot, position) => { shot.index = position + 1 })
  return { shots: out, added, kept }
}
