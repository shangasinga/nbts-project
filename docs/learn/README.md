# Learning path — understand this codebase

These lessons explain **why** the code is built the way it is and **how** each
piece works, for someone who knows a little React and has not yet worked in a
structured codebase. They don't change the app; they read it with you.

## One thing to know first

**This project does not use React.** It is plain TypeScript running in the
browser, built with Vite. That was a deliberate choice (lesson 01 explains why).
Because you know some React, every lesson compares: *"in React you would write
X; here we write Y; both solve the same problem."* By the end you will
understand React better too, because you will see what React does for you
behind the scenes.

## How to use these lessons

- Read them **in order**, with the code open beside you (VS Code: split the
  editor, lesson on the left, file on the right).
- Every lesson names exact files and functions. Open them and find the lines.
- Each lesson ends with **Check yourself** questions. Answer them in your head or
  in a notebook before moving on. Answers are at the bottom of each lesson.
- Lesson 10 has small hands-on exercises. Do them on a throwaway branch
  (`git checkout -b practice`), then delete it. Nothing you do there reaches the app.

## The lessons

| # | Lesson | You will understand |
|---|---|---|
| 01 | [Why this architecture](01-why-this-architecture.md) | Why plain TypeScript, why Firebase, why folders are split this way, why some writes go through Cloud Functions |
| 02 | [TypeScript you need here](02-typescript-you-need.md) | Every TypeScript feature the code uses: unions, `Record`, `Omit`, `as const`, generics, `async/await` |
| 03 | [How the app starts](03-how-the-app-starts.md) | The journey from opening the page to seeing a screen, line by line |
| 04 | [Rendering without React](04-rendering-without-react.md) | `html\`\``, `mount`, redraws, event delegation, cleanup — and their React equivalents |
| 05 | [State and data flow](05-state-and-data-flow.md) | Where data lives, who changes it, how screens find out |
| 06 | [Firebase concepts](06-firebase-concepts.md) | Auth, documents and collections, live listeners, offline cache, transactions, functions |
| 07 | [The security model](07-security-model.md) | Why the rules exist, how to read them, how the tests prove them |
| 08 | [A page from the inside: admin.ts](08-a-page-from-the-inside.md) | The most complete page, read top to bottom |
| 09 | [UI, CSS and accessibility](09-ui-css-accessibility.md) | Design tokens, how styles are organised, phones, keyboard and screen readers |
| 10 | [Exercises](10-exercises.md) | Hands-on practice before the real tasks |
| — | [Glossary](glossary.md) | Every term in one place |

Estimated time: about 6–8 hours spread over a few days. Lessons 03, 04 and 05
matter most: read those twice.

## When something is unclear

Write the question at the end of the lesson file on your practice branch, push
it, and ask: `explain lesson 04, question at the bottom`. A short, exact
question gets a short, exact answer.
