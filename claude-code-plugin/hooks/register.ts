import type { Register } from 'claude-code'

// Generated from core/bidi.ts by scripts/build.mjs.
import { markMarkdown } from './bidi.js'

/**
 * rtl-for-claude for Claude Code.
 *
 * Each transcript row is drawn by a renderer that picks a paragraph's direction
 * from its first strong letter, so "React یک کتابخانه است" comes out
 * left-to-right. Before a row is drawn, this mod decides each paragraph's real
 * direction from its word share and, for RTL ones, inserts an invisible
 * RIGHT-TO-LEFT MARK (U+200F) after the markdown prefix. The renderer then
 * lays the paragraph out right-to-left. Only the drawing changes: the stored
 * message, /copy and what the model sees stay exactly as written.
 */
export const register: Register = on => {
  on('ui.render', { component: 'AssistantMessage' }, ($, e, next) => {
    const text = markMarkdown(e.props.text)
    return text === e.props.text ? next(e) : next({ ...e, props: { ...e.props, text } })
  })

  on('ui.render', { component: 'UserMessage' }, ($, e, next) => {
    const text = markMarkdown(e.props.text)
    return text === e.props.text ? next(e) : next({ ...e, props: { ...e.props, text } })
  })
}
