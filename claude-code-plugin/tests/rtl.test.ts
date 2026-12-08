import { expect, test } from 'claude-code/testing'

const RLM = '\u200f'

for (const surface of ['terminal', 'desktop'] as const) {
  test(`${surface}: an RTL reply that opens with English gets an RLM`, async ($, on) => {
    let seen = ''
    on('ui.render', { component: 'AssistantMessage' }, ($, e, next) => {
      seen = e.props.text
      return next(e)
    })
    const ui = await $.ui.mount({
      plugin: 'rtl-fixer',
      surface,
      component: 'AssistantMessage',
      props: { text: 'React یک کتابخانه است\n\n- Node.js رو نصب کن\n\n```js\nconst a = 1\n```', isFirstOfReply: true },
    })
    expect(seen).toBe(`${RLM}React یک کتابخانه است\n\n- ${RLM}Node.js رو نصب کن\n\n\`\`\`js\nconst a = 1\n\`\`\``)
    await ui.unmount()
  })

  test(`${surface}: English text is left alone`, async ($, on) => {
    let seen = ''
    on('ui.render', { component: 'UserMessage' }, ($, e, next) => {
      seen = e.props.text
      return next(e)
    })
    const ui = await $.ui.mount({
      plugin: 'rtl-fixer',
      surface,
      component: 'UserMessage',
      props: { text: 'Fix the login bug', origin: { kind: 'composer' }, isExpanded: true } as never,
    })
    expect(seen).toBe('Fix the login bug')
    await ui.unmount()
  })
}
