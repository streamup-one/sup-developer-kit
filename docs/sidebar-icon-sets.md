# Sidebar icon sets

An icon set is art for sUP's navigation: viewers pick an icon from a set
for each tab and folder in the Apple TV sidebar and in iPhone and iPad's
SideShift. Streaming-service logo sets are the common kind.

Viewers add a set by its link (or by pasting the file) in Sidebar Studio on
the device or on streamup.one → Sidebar. A GitHub page link opens the raw
file. Adding a set from the same link again replaces the one added before.

```json
{
  "name": "My Service Logos",
  "icons": [
    { "name": "Netflix", "url": "https://raw.githubusercontent.com/you/logos/main/netflix.png" },
    { "name": "Criterion", "url": "https://raw.githubusercontent.com/you/logos/main/criterion.png" }
  ]
}
```

## Fields

| Field | Rule |
|---|---|
| `name` | The set's name. Without one, sUP names it after its link. |
| `icons` | The icons. `items`, `pack`, `entries` and `folders` are read too, or a bare list. |
| `name` (icon) | Required. Shown when the viewer picks an icon. `title` and `label` are read too. |
| `url` (icon) | Required: an https image link. `icon`, `image`, `imageURL`, `src`, and a folder template's `backgroundImageURL` or `logoURL` are read too; sUP takes the first that holds an image link, so a template's `iconName: "tv"` never wins. |

## How sUP reads them

- **One bad icon never sinks the set.** An icon without a name or an image
  link is skipped and counted; a set with no usable icon is refused.
- **Each image once.** An icon whose image another icon already uses is left
  out.
- **https only.** Android TV draws https images only, so use https links
  everywhere.
- **Square art reads best** at the size a sidebar icon is drawn.
