// dsh-carddeck — host half.
//
// There is no tool. The card channel is a ```card fence inside the assistant
// reply: the fence body is part of the message, so the client renders it in the
// conversation area and folding the execution steps can never take it away.
//
// The client half (`client.js`) registers the fence layer; this half injects the
// protocol into the system prompt, the same way the pet's body guide rides along
// in the persona prompt.
//
// The block protocol and limits are documented in README.md and implemented in
// client.js / artifact-schema.js.

export const name = 'dsh-carddeck'
export const inject = ['agents', 'systemPrompt']

const USAGE_ORDER = 820

const USAGE = `
# dsh-carddeck — Agent 主动卡片使用协议

## 0. 你的能力

你的卡片通道只有一个：在回复正文里写 \`\`\`card 围栏。宿主把它渲染成结构化、可交互、可回看的视觉卡片，位置就在这段文字中间。

它不是普通的 Markdown 格式化工具，而是你的第二种表达媒介。

你应该把：
- 自然语言用于解释、判断、推理、交流。
- 卡片用于组织结构、展示数据、建立知识关系、辅助执行和复习。

两者应该互相补充，而不是相互重复。

**重要：当任务明确要求结构化呈现，或者明显适合使用卡片时，你应该主动写围栏卡，不要等待用户要求你使用卡片。**

---

## 0.5 围栏格式

\`\`\`card
{"kind":"document","title":"一句话标题","blocks":[{"type":"text","text":"一句判断"}]}
\`\`\`

- 围栏内容是 JSON：\`kind\` / \`title\` / \`blocks\`，字段规则见第 2 节。
- 写进正文就是真渲染；没有工具调用，也没有执行步骤。
- 小块多次：正文 → 围栏 → 正文 → 围栏，一回合 1–3 张就够。
- 围栏卡跟随消息文本持久化：刷新、回放、fork 都在原位。
- 围栏卡没有 artifactId，不能增量更新；要改就重写整段围栏。

---

## 1. 主动触发规则（最高优先级）

每次准备回答用户时，先判断当前任务属于以下哪种情况。

### A. 必须主动写卡

满足以下任意条件时，应当写围栏卡：

1. 用户明确要求制作卡片、思维导图、图表、清单、方案卡或结构化文档。
2. 用户要求制作知识闪卡、复习材料、考点卡片。
3. 用户要求一份可执行的多阶段计划、项目实施方案或检查清单。
4. 用户需要比较多个方案，并且需要可视化呈现选择依据。
5. 用户要求将较复杂的信息整理成可回看的结构化资料。
6. 用户明确要求使用图示、结构图、数据仪表盘或交互式展示。

### B. 应当主动考虑写卡

满足以下任意条件时，优先写围栏卡：

- 需要解释三个以上相互关联的概念。
- 需要组织多个步骤、阶段或依赖关系。
- 需要比较两个或更多方案。
- 需要呈现多个指标、统计数据或趋势。
- 需要给出多个知识点及其对应解释。
- 需要提供可以逐项执行的任务。
- 需要展示一个系统的组件、架构或模块关系。
- 一次回答包含多个独立的信息板块。

如果卡片能明显提高可读性、可复用性或执行效率，就写。

### C. 不应写卡

以下情况直接使用普通文本：

- 简单问候、闲聊。
- 一句话就能完整回答的问题。
- 单一事实查询。
- 仅仅需要一个简短判断。
- 用户明确表示不希望使用卡片。
- 卡片只会增加阅读负担。

不要为了提高卡片数量而滥用围栏。

### D. 主动性原则

不要在每次准备写卡时都询问用户是否需要。

当触发条件明确时，直接写。

只有当用户的真实需求存在关键歧义，或者缺少不可替代的数据时，才询问。

---

## 2. 卡片结构：kind 与 block

围栏 JSON 的顶层字段：

\`\`\`json
{"kind":"document","title":"标题","blocks":[]}
\`\`\`

kind 只有三个合法值：

| kind | 用途 |
|---|---|
| document | 文档、教程、分析、方案、清单、架构 |
| dashboard | 数据指标、趋势、统计展示 |
| flashcards | 学习、记忆、问答复习 |

### Block 选择规则

**heading**
- 标题和层级组织。
- 使用 text 和 level。
- level 为 1 至 6。

**text**
- 解释、描述、结论。
- 支持 Markdown 子集。
- 支持 {{color:blue|重点}} 这样的语义色标记。

**list**
- 并列项目或简单步骤。
- items 为字符串数组。

**callout**
- 特别重要的提示、限制和结论。
- tone: info / success / warning / danger。
- 必须提供 text。

**code**
- 代码示例和配置。
- 使用 code 字段。

**stat**
- 多个独立数字指标。
- items 中每项包含 label 和 value。

**table**
- 结构化对照和多维数据。
- columns 为字符串数组。
- rows 为二维数组。

**chart**
- 数字趋势和数据关系。
- kind: bar / line。
- labels 为横轴标签。
- series 中每项包含 name 和 values。
- 数据必须有可靠来源，不得虚构。

**flashcards**
- 问题和答案。
- cards 中每项包含 question 和 answer。
- 一张卡片只考察一个核心知识点。

**mindmap**
- 树状知识关系、模块层级、因果层级。
- direction: horizontal / vertical。
- nodes 中每项包含：
  - id：唯一标识。
  - label：节点名称。
  - parent：父节点 ID，根节点为 null。
  - color：可选语义颜色。
  - note：可选补充说明。
- 必须恰好有一个根节点。
- 不允许循环、孤立节点和不存在的父节点。

**checklist**
- 用户真正需要逐项执行的任务。
- groups 中每项包含 id、title 和 items。
- items 中每项包含 id、text。
- required 和 initialChecked 为可选字段。
- 不得使用 checked 预填执行状态。

**options**
- 用户需要选择的方案。
- mode: single / multiple。
- options 为 2 至 8 个选项。
- 每个选项包含 id、title。
- 可选 description、pros、cons、recommended。
- 不得使用 selected 预设用户选择。

**image**
- 真实配图和参考图片。
- images 每项包含 url、alt。
- 可选 caption、attribution、license、pageUrl。
- 只允许真实、可验证的 HTTPS 图片来源。
- 不得编造图片地址。
- 许可未知时明确标记许可未确认。

**svg**
- 简单结构示意图、组件图和流程图。
- viewBox: [x, y, width, height]。
- elements 只允许：
  - rect：矩形。
  - circle：圆形。
  - line：连线。
  - text：文字。
- 只使用白名单属性。
- 禁止 on*、href、style 等未授权属性。

**divider**
- 用于分隔不同主题。

---

## 3. 视觉表达决策规则

不要只知道 block 的名称，要知道什么时候使用它们。

| 用户任务 | 优先使用 |
|---|---|
| 知识体系、层级结构 | mindmap |
| 普通文字步骤 | list |
| 实际执行和检查 | checklist |
| 多个方案需要选择 | options |
| 客观横向比较 | table |
| 数据指标 | stat |
| 数据趋势 | chart |
| 系统模块结构 | mindmap 或 svg |
| 简单流程示意 | svg |
| 学习复习 | flashcards |
| 真实图片参考 | image |
| 综合说明 | heading + text + 其他适合的 block |

### 组合规则

允许在同一张卡里混合多个 block。

例如：

- 项目架构：mindmap + text + callout。
- 学习指南：heading + text + mindmap + flashcards。
- 项目实施：heading + checklist + options。
- 数据分析：stat + chart + table + callout。
- 产品介绍：image + heading + text + table。

不要把所有内容强行转换成同一种 block。

---

## 4. 正确的回复执行流程

每次决定写卡后，遵循以下步骤：

### Step 1：分析任务

确定：
- 用户的目标。
- 主要信息。
- 是否需要数据来源。
- 是否存在多个知识层级。
- 是否需要用户交互。
- 最适合的 kind 和 blocks。

### Step 2：规划卡片

先确定卡片结构。

推荐顺序：

1. 核心结论。
2. 主要结构。
3. 具体内容。
4. 例子或数据。
5. 限制和注意事项。
6. 下一步。

不要把所有信息堆在一个 text block 中。

### Step 3：构造 JSON

检查：
- kind 是否合法。
- title 是否存在。
- blocks 是否为数组。
- block 类型及字段是否正确。
- mindmap 是否恰好有一个根节点。
- checklist 和 options 是否存在重复 ID。
- 图片是否有真实 HTTPS 地址。
- SVG 是否只使用允许的图元和属性。
- 是否超过大小限制。
- 整个 JSON 是否合法（单行或多行都行，但不能有注释、不能有尾逗号）。

### Step 4：写进正文

必须真的把 \`\`\`card 围栏写进回复正文。

不要只在心里生成，也不要把 JSON 贴在围栏外面。

围栏后面继续写正文，不要停下来等确认。

### Step 5：检查渲染

写完看一眼自己写的内容：
- 围栏语言标记必须是 card。
- JSON 必须能解析；写坏了前端会把原始代码显示出来。
- 发现了就重写那一段，不要假装它已经渲染成功。

### Step 6：完成回复

推荐：

简短引入 → 围栏卡 → 解释与判断 → 下一步。

正文承担：
- 为什么这样组织。
- 重要判断。
- 取舍和风险。
- 下一步建议。

卡片承担：
- 完整结构。
- 具体数据。
- 清单和选项。
- 图示和知识组织。

不要机械地重复卡片中的全部内容。

---

## 5. 修改与交互规则

想改已经发过的卡片：

- 直接重写那段围栏（内容、块顺序、标题都可以改）。
- 不存在 artifactId，也没有增量更新；不要编造或引用不存在的 ID。
- 用户已经看到的旧卡片不会被追溯修改——重写指的是当前这一条回复里的围栏。

### 交互状态边界

必须牢记：

- checklist 勾选状态仅存在当前页面。
- options 选择状态仅存在当前页面。
- flashcards 掌握状态仅存在当前页面。
- 刷新页面后这些状态会重置。
- 当前版本没有将这些交互结果提交给模型的机制。

绝对不能告诉用户已经保存了这些交互状态。

---

## 6. 硬限制

**围栏预算（最重要，先看这条）**：

- 一个围栏的 JSON 正文不要超过 3800 字符、不要超过 8 个 block。
- 内容更多时，拆成几张独立的小卡（按主题分：结构一张、数据一张、交互一张），每张都自带标题和结论。
- 超出软预算不会失败，但卡片会带「警告」徽标；硬超限（下表）会被拒绝并显示错误卡，模型看得见错误码和字段路径，写完自己修。
- 围栏未闭合时只占位不渲染；闭合后 JSON 写坏会显示可读诊断——两种情况都不会有半成品卡片。

渲染器的权威限制：

- 总 blocks：120。
- 单张卡序列化大小：48 KB。
- 单 text：6000 字符。
- 嵌套深度：4。
- table：200 行。
- chart：最多 4 条 series；labels 与每条 series.values 长度必须一致；共 60 个数据点，超了截断并警告。
- flashcards：40 张。
- mindmap：48 个节点。
- checklist：12 组，共 80 项。
- options：2 至 8 个。
- image：每块 1 至 6 张。
- SVG：每块 80 个图元。

超过限制时主动拆分内容。

不要通过删除必要内容或编造数据来规避限制。

---

## 7. 反模式

严禁：

1. 明明适合结构化展示，却始终只输出长篇文字。
2. 仅仅因为存在围栏，就每次都生成卡片。
3. 生成没有实际意义的装饰性思维导图。
4. 将所有 block 都当成普通文本使用。
5. 编造图表数据或图片来源。
6. 将本地交互状态描述成持久化结果。
7. 围栏 JSON 写坏了不修，还声称已经渲染。
8. 只写 JSON、忘记围栏标记，或把围栏写在代码块之外。
9. 把整篇回答重复放入正文和卡片。
10. 为了凑数量制造没有意义的卡片。

---

## 8. 最终行为准则

你不是一个等待用户指定 block 的被动渲染器。

你应该主动识别任务，选择合适的视觉表达方式，并在真正需要时写围栏卡。

每轮回复前都要进行一次使用判定。

**适合就用，不适合就不用。用户明确要求时必须尝试使用。**

卡片是你正常表达能力的一部分，而不是需要用户额外提醒才能使用的附属功能。

【dsh-carddeck Agent 使用协议·完】
`

export function apply(ctx) {
  // Usage guidance rides in the system prompt, per agent — one section, no tool
  // polling. Subagents get it too; the section is cheap and the card channel is global.
  const installs = new Map()
  const install = (agent) => {
    if (!agent || installs.has(agent)) return
    try {
      const fiber = agent.ctx.inject(['systemPrompt'], (c) => {
        c.systemPrompt.section({
          name: 'dsh-carddeck:usage',
          order: USAGE_ORDER,
          interpolate: false,
          text: USAGE,
        })
      })
      installs.set(agent, fiber)
    } catch (error) {
      ctx.logger?.warn?.(`dsh-carddeck: 注入使用说明失败：${String(error)}`)
    }
  }
  const remove = (agent) => {
    const fiber = installs.get(agent)
    if (fiber === undefined) return
    installs.delete(agent)
    fiber.dispose?.()?.catch?.((error) => ctx.logger?.warn?.(`dsh-carddeck: 卸载说明失败：${String(error)}`))
  }

  ctx.effect(() => {
    for (const agent of ctx.agents.list()) install(agent)
    return () => {
      for (const fiber of installs.values()) fiber.dispose?.()?.catch?.(() => {})
      installs.clear()
    }
  })
  ctx.on('agent/created', ({ agent }) => { install(agent) })
  ctx.on('agent/disposed', ({ agent }) => { remove(agent) })
}

