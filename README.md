# seq-sketch

Turn a few lines of text into a sequence diagram drawn with plain characters, ready to paste into a
README, a code comment, a commit message or a terminal. No dependencies.

## Install and run

Requires Node.js 18.3 or newer.

```sh
git clone https://github.com/nisraa471/seq-sketch
cd seq-sketch
node bin/seq-sketch.js examples/login.seq
```

Or run `npm link` once and use `seq-sketch` anywhere.

## Example

[`examples/login.seq`](examples/login.seq):

```text
title: Signing in
participant web as Browser
participant api as API
participant db as User DB

web -> api: POST /login
api -> db: find user by name
db --> api: user row
api -> api: check password hash
note over api, db: The password itself is never stored
api --> web: 200 + session cookie
```

Output:

```text
                             Signing in

┌─────────┐               ┌─────┐                         ┌─────────┐
│ Browser │               │ API │                         │ User DB │
└────┬────┘               └──┬──┘                         └────┬────┘
     │                       │                                 │
     │      POST /login      │                                 │
     ├──────────────────────▶│                                 │
     │                       │                                 │
     │                       │        find user by name        │
     │                       ├────────────────────────────────▶│
     │                       │                                 │
     │                       │            user row             │
     │                       │◀╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌┤
     │                       │                                 │
     │                       ├──┐                              │
     │                       │  │ check password hash          │
     │                       │◀─┘                              │
     │                       │                                 │
     │                     ┌─────────────────────────────────────┐
     │                     │ The password itself is never stored │
     │                     └─────────────────────────────────────┘
     │                       │                                 │
     │ 200 + session cookie  │                                 │
     │◀╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌┤                                 │
     │                       │                                 │
┌────┴────┐               ┌──┴──┐                         ┌────┴────┐
│ Browser │               │ API │                         │ User DB │
└─────────┘               └─────┘                         └─────────┘
```

## Syntax

| Line | Meaning |
|---|---|
| `A -> B: text` | solid arrow (the text is optional) |
| `A --> B: text` | dashed arrow, usually a reply |
| `A -> A: text` | a participant calling itself |
| `note over A: text` | note on one participant |
| `note over A, B: text` | note spanning two participants |
| `participant id as Long Name` | optional: sets the order and a display name |
| `title: text` | heading above the diagram |
| `# text` | comment |

Participants appear in the order they are first mentioned. Names cannot contain `:`.

## Options

- `-a`, `--ascii`: use only ASCII line characters
- `--no-footer`: do not repeat the participant boxes at the bottom
- `-o`, `--out <file>`: write UTF-8 to a file. Prefer this over `>` in Windows PowerShell, which may
  change the encoding.
- `-` as the file name reads from stdin

Errors name the offending line, and the exit code is `1`.

## Use as a module

```js
const { sketch } = require('./src');
console.log(sketch('Cat -> Human: meow\nHuman --> Cat: food', { ascii: true }));
```

## Limits

- Labels stay on one line, so long ones make the diagram wider.
- Emoji and East Asian characters are counted as two cells; some fonts draw them differently.
- Right-to-left text is not specially handled and may look out of order.

## Tests

```sh
npm test
```

## License

MIT
