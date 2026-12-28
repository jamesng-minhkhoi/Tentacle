# Languages

Approved 2026-12-29. Tentacle writes, times, illustrates and compares posts in any language. Label the rules, not the formats.
Boards: page "Languages" of the design canvas.

## Decisions
- A format is a shape and works in every language. It gets a label only when the owner limits it.
- Rules, hooks, tone, words to avoid and pasted posts have no label (every language) or one or several languages. If two disagree, the labelled one wins, except the locked "Always" rules, which nothing overrides.
- Facts and Don't claim never have a language.
- Every post has one language, picked before writing.
- Any language, never a fixed pair. A language is a BCP 47 code (`en`, `vi`, `pt-BR`), shown by its English name with its own name beside it.
- Each product has its own list of languages, and remembers the last one used. A product with none has English.
- One picture is one asset with a version per language. The post's language picks the version. A missing version warns and never blocks.

## 1. Data (one new migration, appended; never edit an old one)
- `product`: `languages` (JSON list), `language` (last used).
- `memory_item.languages`, `format.languages`: JSON list, null = every language. `format.examples`: JSON, language → part id → example words.
- `memory_item.hours`: JSON `{ from: "18:00", to: "21:00", zone: string | null }`, only on a posting time rule. A null zone means the reader's.
- `draft` and `post`: `language`, `hook`. `format_name` is already there. All three must follow a draft into its posts, through retry, undo, move back to Drafts and sync.
- `asset`: `language` (a code, `none` for no words, null for not known yet) and `version_of` (id of the picture it is a version of, null for the picture itself). The version list always includes the picture itself.
- `product.apple_campaign`: the App Store provider number (`pt`), digits only, optional.
- Old rows keep working. Old posts get a language only when the letters prove it (Vietnamese marks, Japanese kana, Hangul, Thai and so on). Anything else stays "Not labelled": never guess.

`src/lib/languages.ts` holds: the code check, names through `Intl.DisplayNames`, the list the picker searches (about 60 common ones, plus any valid code typed in), the usual time zone of a language's readers, `languageOf(text)`, and `inLanguage(languages, language)`.

## 2. Writing
- `writerSelection`, `formatMemory`, `memoryPrompt` and `learnVoice` take the language. Lines limited to other languages are left out. Labelled lines come after the general ones under their own title, with one sentence saying they win.
- `remix-prompt.ts` writes in the post's language like a native speaker, not a translation. The hard-coded "Plain English" goes. Questions in `asks` and lessons in `learned` stay in English, because the owner reads them. The emoji rule yields to a saved rule or tone line that allows emoji.
- Remix takes the product's current language, keeps it in the session, and the draft gets it. When the first line follows a saved hook, the reply names it, it is checked against the saved list, and it is saved on the draft. A wrong name is dropped, never saved.
- Checks in `remix-reply.ts` that assume English words must not reject other languages. Claims checks stay as strict as now.
- "Write one in Japanese" asks Claude for example words for one format, saves them in `format.examples`, and keeps blanks as blanks.

## 3. Pictures
- Assets shows one card per picture, with "3 of 6 languages", "English only" or "No words, fits every language". Clicking a screenshot opens the panel from the board. "Make a post from it" stays reachable from the card's menu and the panel.
- Dropping several files in the panel adds each as a version. Claude reads which language the words are in (picture sent as data, no tools, subscription only, small copy). The owner can change it. If it can't tell, it says so and asks. Adding a second version for a language replaces the first, with Undo.
- In the composer and Remix, a picture that belongs to an asset is swapped for the version in the post's language, and swapped again when the language changes. A picture added by hand that isn't an asset is left alone. No match: the notice from the board, with its two actions. It never blocks sending.
- Removing a picture hides all its versions, with Undo. Removing one version leaves the rest. If the picture itself is removed as a version, another version takes its place.

## 4. Times
- The starter rule "Post between 6 and 9 pm" gets hours 18:00 to 21:00 and no zone. Rules with hours show a chip, such as "6 to 9 pm, reader's time", and can be edited in the same dialog.
- `readTimes` takes language and format. With a matching hours rule (the most specific one wins: language, then format), it offers the channel's own times that fall inside those hours in the reader's zone. If there are none, it offers one time a day, 30 minutes into the window, never one already taken. Without a rule nothing changes.
- The time picker shows the owner's time, and the reader's when the zone differs: "6:30 for you, 18:30 in New York".

## 5. Store links
- `src/lib/store-link.ts` adds `pt`, `ct` and `mt=8` to this product's own App Store link, never to another app's. `ct` is channel, format and language, like `threads-thread-with-a-list-vi`: lowercase letters, digits and dashes, 40 at most. Doing it twice changes nothing.
- Without the provider number the link stays as it is, and product settings has a row to add it, saying where to find it in App Store Connect.
- The tag is added when a draft is saved (`writeDraft`, Remix), so an approved list shows exactly what goes out. Nothing changes at send time. The `l=` part is not added until it is tested on an iPhone.

## 6. Comparing
- `tentacle results <product> --by language|format|hook` shows posts, median views and the number of posts for each. Fewer than 5 posts says "too few to compare".

## 7. The command
- `languages <product> [--add ja] [--remove ja] [--use vi]`; `--language` on `formats`, `times`, `draft add`, `draft edit`; `--format` and `--hook` on `draft add` and `draft edit`; `drafts`, `queue` and `batch show` name the language. A picture in the wrong language is a warning on a list, not a stop.
- The words of a post stay part of the list's check. So do its language, format and hook.

## 8. Store page by language
- A section in Growth, Search: for each of the product's languages, the store name, description and screenshots, and which are still in English.
- Read with `readIfDue` once a day, saved in `setting`, never while a screen renders. A failed read keeps the old numbers. What can't be read says "Not known", never "Translated".

## Not now
Replies, an A/B test, retaking screenshots by itself, translating a finished post, a comparison screen.
