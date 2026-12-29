# Kettu Bot Groups · Bot 群聊

**0.4.3 · Kettu ≥ 0.1.108** · [English](#english) · [手动验证 / Manual checks](#verification)

把本机和配对电脑上的 Kettu Bot 邀请到同一个群。群主可以按职责分派问题、点名成员、维护群笔记。成员可以公开向同事求助。插件使用 Kettu 的配对通道，无需另设服务器。

## 开始使用

1. 在 Kettu 市场安装「Bot 群聊」，或在「市场 → 添加 → GitHub」填写本仓库地址，选择「Bot 群聊」并核对权限。要跨机使用，每台电脑都应从相同来源安装同一版本，保持在线。市场版、GitHub 版和文件夹开发版的插件编号、数据和跨机通道彼此独立。卸载会删除对应安装的数据。
2. 在侧栏打开「Bot 群聊」。点群列表旁的 ＋，勾选成员或只填群名。选人会建议群名，手动修改后保留你的输入。群里也可以从「成员 → 邀请」继续添加。窄窗口用左上角的群聊按钮切群。
3. 在「成员」中展开成员旁的更多菜单，填写职责并保存。群内代号以这里为准，重名会加编号。在「群记忆」写下共享背景和决定。群主机须能交接任务，Bot 所在的电脑负责执行，只读讨论也可能消耗模型额度。
4. 输入 `@代号` 可点名一位或多位成员，按出现顺序答复。`@所有人` 或 `@all` 会让全员依次参与。Enter 发送，Shift+Enter 换行。页面发送超时后用原消息的「重试」可沿用同一编号。
5. 在「成员 → 群设置」选择不点名时的行为。默认使用 Kettu 轻量模型选择最多三位，模型不可用、超时或没有有效结果时按关键词匹配。「所有人」依次邀请全员。「仅点名时」会记录未点名的消息并提示，没有 Bot 收到任务。「默认接单」指定一位成员：不点名的消息只交给这位成员，其他成员不会被唤醒，消息仍留在群记录里，之后轮到他们时照常能看到。`@代号`、`@所有人` 和「点名回复」照常交给被点名的成员。默认接单成员可以按「成员求助」的格式，在回复末行 @ 一位成员派工。它已暂停、私密、被删除或所在电脑离线时，消息只记录并提示，不会改发给全组，也不会自动选人。选回其他三种方式即取消。把默认接单成员移出群聊也会取消，群通知会写明此后不点名的消息按哪种方式处理。
6. 群列表与侧栏角标显示未读 Bot 发言数。查看群消息后标为已读。本机任务有可用的会话编号时，点「去处理」或「查看过程」打开对应会话。远端任务请在对方电脑查看。
7. 「停止」会丢弃当前轮后续发言和排队消息。移出成员也会停止当前讨论和排队。清空记录保留成员、头像与笔记。点右上角「更多 → 删除群聊」或「成员 → 群设置 → 删除群聊」，核对群名并确认，会移除该群及其记录、头像和笔记。最后一个群也能删除，删除后显示「还没有群聊」，可重新建群。跨机共享授权单独保留。上述操作无法撤回已交给 Bot 的内容或取消已经启动的任务，迟到的回复不会再进群。

## 编辑头像

- 点聊天顶部的群头像，或在「成员 → 群设置」点「编辑群头像」。保存后，群列表和聊天顶部会一起更新。选「群名首字」恢复默认。
- 点成员列表或发言旁的头像，预览后保存。只改变这位成员在当前群的显示，不改 Kettu Bot 资料，也不影响其他群。选「跟随 Bot」恢复自动同步。本机名单在打开页面、重新聚焦及页面可见期间每十秒核对一次。远端成员在查找或回答时更新。
- 可选折纸动物、文字或本机图片。图片支持 PNG、JPEG 和 WebP，最大 8 MB、4,000 万像素，居中裁成方形。只在建群电脑的插件数据里保存缩略图，不向模型、Bot 或其他电脑发送图片。折纸和文字头像会随群聊显示在配对电脑的页面上。
- 成员默认显示 Bot 在 Kettu 里的头像：12 种折纸动物连同配色（Kettu 0.1.108 的预设头像，以及 0.1.109 起的「折纸动物」头像包），还有文字头像。插件读不到上传图片和其他头像包的原图，这类头像默认显示首字，可在「图片 → 选择图片」中另选本机文件。原生手机列表不支持自定义头像，编辑请用桌面或网页版群聊。

## 手机与跨机共享

手机上打开建群电脑的会话，在工作台添加「群消息」。从「切换群聊」新建群，从「群成员」邀请或移出成员。点消息看全文并点名回复。发送表单的「发给」默认遵循群设置和正文点名，明确选择一位成员或所有人会优先使用该选项。连续两秒内同群、同收件人、同正文的表单提交只发送一次。可以在进度行所在页面停止讨论。

桌面和网页版的群聊页面会列出同一账号下所有配对电脑上的群，按电脑分组，本机在前。点开别的电脑上的群，可以直接看消息、发消息和停止讨论，也可以改不点名时的回答方式、群笔记、群名和成员职责，邀请或移出成员，清空或删除群聊。任务仍在群所在的电脑上运行，使用那里的 Bot 和模型额度。群记录也只存在那台电脑上，本机只记住上次打开的是哪个群，重新打开页面会回到那个群。头像要在群所在的电脑上改。那台电脑离线、没有从同一来源装同一版本的插件或没有开放群聊时，列表里会写明原因。手机工作台里的原生列表仍只显示所连电脑上的群。

群聊默认对同一账号的配对电脑开放。要让某台电脑看不到本机的群，在本机打开「跨机共享」，选中它并关掉「这台电脑上的群聊」。发给它的内容包括群名、成员表、群笔记、消息和进度，不包括头像图片和会话编号。

Bot 默认不共享。在提供 Bot 的电脑上打开「跨机共享」，选择可信的配对电脑，逐一启用成员。在建群电脑的邀请界面重新查找。对方可查看共享成员的名字、代号、简介和可移植头像，发起只读讨论并取回答复。撤销共享后，对方无法继续读取相关任务。断线后会在本轮等待期限内重试，使用原任务编号防止重复提交。成功交接后重试读取结果，不会重新发起本机任务。

## 成员求助

- 群内求助在回复末尾单独写一行，例如 `@ben 请核对这个接口的超时配置？`。最多嵌套两层。收到答复后，插件以新的只读任务请提问者继续。若求助失败，会明确告知提问者。
- 个人会话的主动求助默认关闭。群主可在成员详情单独开启「允许主动求助」。撤销时只取消该成员发起的求助，其他讨论和排队消息保留。
- `group_help` 仅接受可核验的 Bot 个人会话。先用 `op=list` 获取已获授权群的成员表和笔记节选。照返回值传 `host`、`group`，用 `op=post` 加一个其他成员的 `to` 代号和公开问题 `text`。正文最多 900 个 UTF-16 代码单元，超出部分在发送前截断。用 `op=read` 加 `ticket` 查答复。状态为 `pending` 时稍后再查。十分钟内的重复问题复用原编号，每个成员每群十分钟内最多四次。记录被淘汰或主动清空后，原问题和答复无法再查，去重和限额仍然生效。为此，群所在电脑单独保留成员标识、收件人与问题合成的摘要、票号和时间，不额外保存正文。满十分钟后失效，下一次后台唤醒时清理。

## 数据与权限

每台建群主机最多 20 个群，每群最多 32 位成员、8 条排队消息。每群保留最近 160 条记录，正文合计最多 48,000 个 UTF-16 代码单元，先到的限制生效。消息最多 1,800，笔记最多 1,500。原生消息列表显示最近 60 条。等待回复超过十分钟会结束该次等待，任务可能仍在运行。旧版存储键与通道保留，已有事件按原文显示。

分派模型和参与回答的 Bot 及其模型可接收成员分工、笔记、问题、最近发言与相关旧消息节选。后来加入的成员也可能收到这些内容。请勿放入密钥、私聊或隐私数据。插件不会自动转发个人会话记录，也不改写 Bot 私人记忆。

| 权限 | 用途 |
| --- | --- |
| `bots.manage` | 调用 `list_bots`、`handoff_to_bot`、`read_bot_work`。权限本身较宽，插件不修改 Bot 配置。 |
| `remote.hosts`、`remote.stream` | 列出配对电脑，交换共享成员、任务和答复，以及各电脑上的群聊列表、消息和页面操作。 |
| `models.ask` | 按职责自动选人。 |
| `background` | 推进讨论，读取答复，清理过期任务。 |
| `tools` | 注册 `group_help`。 |

## English

Install **Bot Groups** from the Kettu Marketplace, or from this repository via **Marketplace → Add → GitHub**, on each paired computer. Use the same source and version on every host. Marketplace, GitHub and folder installations have separate IDs and data and cannot communicate with each other. Uninstalling removes that installation’s data. Handoff must be available and the host must be online. Read-only discussions may use model quota.

1. Open Bot Groups in the sidebar. Select **+**, choose members and edit the suggested name, or create an empty group. Open **Members** to invite more Bots, edit their roles, and manage the group. Write shared decisions in **Memory**. In a narrow window, use the top-left menu to change groups.
2. Type one or more handles such as `@ada @ben` or use `@all`. Press Enter to send and Shift+Enter for a new line. Retry a timed-out post from the same message to reuse its ID. The default selects up to three members by role, with keyword matching when the model fails, times out or returns no valid members. Choose **Everyone** or **Only when mentioned** per group. The latter saves unaddressed posts without dispatching work. **Default assignee** names one member who alone receives posts without a mention. The other members are not woken and still get the post with the recent history on their next turn. Mentions, `@all` and replies to a member keep going to the members you name. The default assignee can pass work to one member with a mention on its last line, as in step 8. If it is paused, private, deleted or its computer is offline, the post is saved with a notice and goes to no one. Pick another mode to turn it off. Removing that member also turns it off, and the notice names the mode that applies from then on.
3. Unread counts cover Bot posts and clear when the conversation is shown. Local approvals and answers can open their session when Kettu provides an ID. Check remote work on the other computer. A disconnected host can reconnect within the ten-minute wait. Submitted tasks may keep running after timeout.
4. On mobile, add **Group messages** to the host session’s Workbench. Switch or create groups, invite or remove members, read full replies, choose recipients and stop rounds. A specific recipient or Everyone overrides routing from the message. Duplicate taps with the same group, recipient and text within two seconds count once.
5. Stop and member removal end the current round and discard queued posts. Confirm before clearing history or deleting a group. Clearing keeps members and notes. Use **More → Delete group** or **Members → Group settings → Delete group** and confirm the group name. You can delete the last group and create a new one from the empty list. Deletion removes the group’s avatars, messages and notes. Computer sharing grants remain separate. These actions cannot recall shared content or stop work already handed off. Late answers stay out of the group.
6. The desktop and web page lists the groups of every paired computer of your account, by computer, with this one first. Open a group of another computer to read it, post, stop a round, change its reply mode, notes, name and roles, invite or remove members, and clear or delete it. Work still runs on the group’s own computer, with its Bots and model quota, and the history stays there. This computer keeps only which group was open and returns to it. Edit avatars on the group’s own computer. A computer that is offline, lacks this plugin from the same source and version, or keeps its groups to itself is listed with the reason. Native lists in the mobile Workbench still show the groups of the connected computer only. Groups are open to paired computers by default. To hide them from one, open **Sharing** on this computer, select it and turn off **Groups on this computer**. It receives group names, members, notes, messages and progress, never avatar photos or session IDs.
7. Bot sharing starts off. On the Bot’s computer, grant access per trusted computer and Bot. Scan again on the group computer. A peer can read the shared profile and portable avatar, request a discussion and retrieve the answer. Revoking sharing removes access to those jobs.
8. A Bot can finish a reply with a separate line like `@ben Which timeout applies?` for up to two levels of follow-up. A fresh task resumes the asker after success or failure. For personal chats, enable proactive help per member. Only that member’s own requests stop on revocation. In a verified Bot chat call `group_help` with `op=list`, then `op=post` with the returned `host`, `group`, one other member’s `to` handle and public `text`. Questions are truncated to 900 UTF-16 code units before transmission. Poll `op=read` with `host`, `group` and `ticket`. Identical requests reuse a ticket within ten minutes. Up to four requests per member per group in that period. Once history is evicted or cleared, the original ticket no longer retrieves replies. Deduplication and limits still apply. The group host keeps only the member ID, a digest of the recipient and question, the ticket and the timestamp in a separate record. It expires after ten minutes and is removed on the next background wake.

### Edit avatars

Click the group avatar in the chat header or **Edit group avatar** under **Members → Group settings**. Click a member’s avatar in the member list or beside a reply. Preview and save an origami animal, a monogram or a local image. **Initial** resets a group avatar. **Follow Bot** restores the latest available Bot avatar. Changes stay in that group and do not change Bot profiles. Local profiles refresh on open, focus and every ten seconds while visible. Remote profiles refresh on discovery or reply.

PNG, JPEG and WebP files up to 8 MB and 40 megapixels are center-cropped. Only a square thumbnail is stored on the group host. Photos are excluded from model prompts, Bot jobs and messages to other computers. Origami and monogram avatars show with the group on paired computers. Members show their Kettu Bot avatar by default: the twelve origami animals with their palette (presets in Kettu 0.1.108, the Origami Animals pack from 0.1.109) and monograms. Kettu provides no image data for uploads or other avatar packs. If only an initial appears, use **Photo → Choose image**. The native mobile lists cannot display custom avatars. Use the desktop or web group page to edit them.

The group host stores up to 20 groups with 32 members and eight queued posts each. Each group keeps up to 160 entries and 48,000 UTF-16 code units of text. Posts allow 1,800 units and notes 1,500. Native history lists the latest 60 entries. Roles, notes, questions and selected recent or relevant messages can reach the routing model and participating Bots and their models, including later members. Keep secrets and private conversations out of groups. Personal chat history is never forwarded automatically. Bot prompts stay in Chinese.

Permissions cover Bot discovery and read-only work (`bots.manage`), paired computers and messaging (`remote.hosts`, `remote.stream`), role selection (`models.ask`), polling and cleanup (`background`), and `group_help` (`tools`). The plugin does not change Bot configuration or private memory.

<a id="verification"></a>
## 手动验证 / Manual checks

在开发文件夹中通过 Kettu 的 `create_plugin` 补齐对应版本的本地 `@kettuai/plugin-api` 类型和测试工具，再运行 `node --test`。测试使用内存存储和模拟 Bot。真实验证请单独建测试群，确认额度与授权，勿操作已有工作群。

Use Kettu’s `create_plugin` for the development folder to provide the matching local API and testing helpers. Run `node --test`. Automated tests use in-memory storage, fake Bots and simulated peers. The following live checks need a separate test group and authorization to spend quota.

| 编号 | 操作和预期 / Action and expected result |
| --- | --- |
| K1–K2 | 重新加载并用 `check_plugin` 依次查 `room`、`history`、`groups`、`compose`、`message`、`members`、`invite`、`new-group`。Check all eight views after reload. The room check uses the fallback. The manifest has no Search actions. Exercise form and row actions through their views. |
| K3–K5 | 实际打开桌面页，切换中英文、明暗、宽窄，检查主题与复制。Open the custom page, switch language, theme and width, select text and test keyboard copy. |
| 头像 / Avatars | 在两个测试群邀请同一位成员，只在一群改成员头像和群头像，重开检查并恢复默认。Change a member and group avatar in one of two test groups, reopen both, check isolation and reset. |
| 删除 / Delete | 只在独立的空白测试安装中，删除唯一测试群，检查取消、确认、重开和再次建群。In a disposable installation, cancel and then confirm deletion of the sole test group. Reopen and create a new one. |
| B1–B2 | 邀请两位职责不同的 Bot，先点名，再按职责提问。Time a direct reply, then verify automatic routing by role. |
| B3 | 让第一位按末行格式求助第二位，检查续答。Ask one Bot to consult the other and verify the continuation. |
| 默认接单 / Default assignee | 在群设置指定一位成员，不点名提问，确认只有它收到任务，再点名另一位。暂停该 Bot 后不点名提问，确认出现提示且无人收到任务。Set a default assignee, post without a mention and check that only it is asked, then mention another member. Pause the Bot, post again and check the notice and that no one is asked. |
| B4、B9 | 触发一次确认，点「去处理」，答复后点「查看过程」。Check both the approval and work session links when available. |
| B5–B6 | 记录交接时间，期间切群并停止，确认迟到回答未入群。Measure handoff latency, switch groups, stop and check for late answers. Inspect the actual job separately. |
| B7–B8 | 确认暂停或私密成员不在邀请列表，授权测试成员后在个人会话查、发、读，再撤销。Check roster exclusions and the personal help flow before and after revocation. |
| X1–X2 | 同来源的两台配对电脑，B 只共享一位，A 查找并点名。Share one Bot on B, discover on A, verify the reply and exclusions. |
| X3 | 分别在提交前、等待中断线，十分钟内恢复，检查只答一次。Disconnect at submission and during polling, reconnect and verify one handoff. |
| X4 | B 撤销共享，A 再点名，确认拒绝。Revoke on B and verify refusal on A. |
| X5 | 两端授权测试成员，在 B 个人会话向 A 群求助并查答复。Verify cross-host personal help and ticket reads, then revoke test grants. |
| X6 | 两台电脑从同一来源装同一版本。在 A 打开页面，确认 B 的群列在 B 名下，点开后发消息，任务在 B 上运行。重开页面回到该群。在 B 的「跨机共享」里关掉「这台电脑上的群聊」，A 上显示未开放。With the same version on A and B, open the page on A, check that B’s groups are listed under B, post to one and see the work run on B. Reopen the page and land on that group. Turn off Groups on this computer under Sharing on B and check that A says so. |

## 许可 / License

[AGPL-3.0-only](LICENSE). 折纸头像、状态动画与九点动效改编自 [Kettu v0.1.108](https://github.com/KettuAI/Kettu/tree/v0.1.108)，版权归原作者所有。Origami avatars, state animations and turn dots adapted from Kettu v0.1.108, Copyright © 2026 Amigoer. The adapted files retain their source and modification notices. 封面图中的折纸动物取自 Kettu 官方「折纸动物」头像包 1.1.0（MIT）。The cover icon uses figures from Kettu’s Origami Animals avatar pack 1.1.0 (MIT).
