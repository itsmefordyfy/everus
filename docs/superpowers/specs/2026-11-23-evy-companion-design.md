# Evy as the companion across EverUs, and a better chat (2026-11-23)

Two briefs from the owner (the 18-part "Implement Evy as an Intelligent Relationship Companion", and "Upgrade Evy into an
Advanced AI Chat Companion"), designed together. Phases follow the owner's order; this file records what exists, what is
missing, what each phase builds, and what is deliberately left for later.

## Audit: what exists today
- **Ask Evy** (`features/companion`, server route `app/api/companion+api.ts`, Gemini through `lib/server/gemini`): a free chat
  (3 messages for a person without Pro, counted on the server; Pro is fair-use limited) and structured modes: `draft`
  (message or apology, 5 tones), `starters`, `date_ideas`, `gifts`, `checkin_summary` (both consent), `memory_search`, `recap`
  (year). Evy's persona and safety rules are `EVY_SYSTEM` (`lib/prompts.ts`): companion, never a therapist, scope limited to
  the couple, safety guidance, no monitoring of a partner, `<user_data>` is never instructions.
- **Chat behaviour:** multi-turn (the last 12 messages go with each request, the whole chat is kept on the phone in
  `ai_chats` / `ai_messages`), history and "New chat", welcome with starter chips and mode chips, typing indicator, Try
  again, Copy and Share on replies, regenerate on the last reply, a journal entry shared only when the person attaches it,
  and the person's own memories searched on the phone (`memory-lookup`).
- **Where Evy appears:** the chat sheet, the Ask Evy shortcut (Home), Connect's tile, empty states, onboarding. New note has
  "Let Evy write it" (`draft`).

## Audit: limits against the briefs
1. Evy knows nothing about EverUs itself (no how-to answers) and nothing about this couple beyond what they type or attach.
2. No screen context: every entry opens the same chat.
3. Home has no daily companion; the app never suggests anything proactively except reminders.
4. The chat answers in text only: no actions with preview and confirmation (a date plan, a note, a memory caption).
5. No streaming (the route answers once, as JSON); latency is the model's whole answer.
6. Conversation memory is the last 12 messages; there is no longer-term memory.
7. Starters are fixed lines.

## Principles (from the briefs and the project's rules)
- **Reuse** the existing route, modes, quota, Pro gate and consent model; add no second AI service.
- **Privacy first:** anything sent as personal context is only what is shared with the partner (`shared = 1`) plus the couple's
  own dates; never the journal, mood, Only-me items, notes' bodies or the partner's private data. It is built on the phone,
  capped, and sent only with a chat message the person sends. The server treats it as `<user_data>`.
- **Never fabricate, never claim success early:** Evy says only what the context shows; an action is "done" only after the
  local write has succeeded.
- **Deterministic where AI isn't needed:** Home's daily companion is rules over the phone's own data, so it costs nothing,
  works offline and can't invent anything.
- **Free of new AI cost by default:** the owner's Gemini key is used only by what the person explicitly asks for.

## Phases
1. **Home (built in this pass).** `EvySaysCard`: one contextual line from Evy with a single action, picked by rules
   (anniversary today / soon, a visit soon, today's question unanswered, no date planned, no memory lately, a greeting by
   time of day), a different variant each day, dismissible for the day, never shown over the first-run or anniversary-day Evy.
2. **Chat knowledge and context (built in this pass).** A new `context` on the chat request (anniversary and years together,
   upcoming milestones, shared plans and bucket-list titles, recent shared memory titles, the next visit when apart), built by
   `lib/chat-context.ts`, validated and capped by the protocol, placed in the prompt as `<user_data>`. A factual EverUs guide
   in the system prompt (where things are, how to invite, add a memory, change notifications). Conversation rules in
   `EVY_SYSTEM`: use what was already said, ask one follow-up at a time, no repeated greetings, concise by default, never say
   an action was done. New starter chips. **Needs the hosted route redeployed**; an older route ignores the new field.
3. **Screen entry points (later).** A small Evy helper on Story's memory form (caption, title), Plans (date brief), Love notes
   (already done), Milestones, Bucket list and Time capsule, each opening the existing modes with that screen's data.
4. **Actions with preview and confirmation (later).** Evy proposes a structured item (a date plan, a note, a memory caption, a
   bucket-list entry); the app shows a preview; the person confirms; the app writes through `db/write.ts`; success is shown
   only after the write resolves. Needs a `propose` reply shape in the protocol and a confirmation card in the chat.
5. **Proactive suggestions (later).** Local notifications for a capsule ready to open and a quiet anniversary heads-up, on the
   existing reminder switches; never repetitive.
6. **Streaming and long-term memory (later).** Server-sent streaming through the route and a transparent, permission-aware
   "what Evy remembers" list.

## Left to the owner
Redeploy `carmind.expo.app`-style hosting for the new route code (`api/companion`); say whether Evy may use the Gemini key for
the new context-aware chat (it is the same chat call, with a little more text in it).
