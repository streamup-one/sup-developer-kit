# sUP add-on repository bot

This bot turns moderated Discord channels into an add-on catalog that sUP
can read: people submit add-ons in one channel, the bot checks each one, and
moderators publish the ones they approve.

sUP's own add-on repository runs on this code. You can run it for your own
community too.

## Discord layout

Make one category with three text channels:

| Channel | Who posts | What it's for |
|---|---|---|
| `developer-uploads` | anyone | Submissions. The bot checks each one and replies with a pass or the reason it failed. Nothing here is published. |
| `verified-addons` | moderators | Published add-ons you vouch for. |
| `beta-addons` | moderators | Published add-ons that are still experimental. |

A submission is a message with one of:

- an attached `.json` file,
- an https link to a JSON file or straight to an add-on's `manifest.json`,
- a GitHub file link,
- a GitHub repository link. The bot looks for `streamup-addon.json`,
  `addon.json` or `manifest.json` on `main`, then `master`.

To publish a submission that passed, a moderator posts the same file or link
in `verified-addons` or `beta-addons`. Editing or deleting that post updates
the catalog. If the same add-on is posted in both, `verified-addons` wins.

## Submission format

[`submission.example.json`](submission.example.json) is the preferred format,
and [`../schemas/addon-submission.schema.json`](../schemas/addon-submission.schema.json)
describes it.

- **Required:** `id`, `name`, `description` and `manifestURL`, an https link
  ending in `/manifest.json`.
- **Optional:** `author`, `tags` (up to 20), `iconURL`, `sourceURL` and `setup`.

Use `setup` when the add-on has to be set up before it works:

| Field | Meaning |
|---|---|
| `required` | `true` when it can't work until it's set up. |
| `kind` | `configuration`, or `debrid` when the setup is a debrid account. |
| `usesStreamUpDebrid` | `true` when it can use the debrid service the viewer already added in sUP. |
| `configurationURL` | Its public https configure page. Defaults to `/configure` beside the manifest. |

A bare manifest link works too; the bot fills in the rest from the manifest.
Either way, the bot always downloads and checks the real manifest, so the
submission can't claim something the add-on doesn't do.

What the bot checks:

- every link is public https: no user name or password, no local or private
  address;
- the manifest has `id`, `name`, `version` and `resources` or `types`;
- files are at most 512 KB, with at most 3 redirects.

For a fuller check, including whether its streams actually play in sUP, run
the [checker](../checker) first.

## The catalog it serves

| Route | What it returns |
|---|---|
| `GET /catalog.json` (also `/api/addons`) | The published add-ons, verified first, then by name. Up to 500. |
| `GET /health` | Whether the bot is connected, and how many add-ons are published. |

The catalog's shape is `{ schemaVersion: 1, generatedAt, repositoryName, addons: [...] }`.
Each add-on carries the submission's fields plus `manifestID`, `category`
(`verified` or `beta`) and `updatedAt`.

Set `DISCORD_GUILD_ID` to make the catalog members-only: a request then needs
a Discord OAuth bearer token (`Authorization: Bearer …`) for a member of that
server who has finished its membership steps. Leave it empty and anyone can
read the catalog.

## Discord setup

1. Create an application and bot in the Discord Developer Portal and turn on
   **Message Content Intent**.
2. Invite the bot with these permissions only: **View Channels**, **Read
   Message History** and **Send Messages**.
3. Let members post in `developer-uploads`. Let only moderators and the bot
   post in the two published channels; everyone may read them.

## Run it

Node.js 22 or newer.

```sh
cp .env.example .env    # then fill in the token and the three channel IDs
npm install
npm test
npm start
```

The bot reads its settings from environment variables (see
[`.env.example`](.env.example)), so export them in your shell or set them on
your host. Never put `.env` or the bot token in git.

Host it somewhere that keeps a process running (the bot listens for Discord
events), with `npm start` as the start command and `/health` as the health
check.
