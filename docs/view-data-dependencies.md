# View data dependencies

Which view reads which data, from which repo files, and which events refresh it.
"Refresh" = the view updates while mounted, without relaunching or re-navigating
(see `openspec/specs/reactive-refresh` — every write and every sync is a refresh event).

```mermaid
flowchart LR
    subgraph FILES["Repo files"]
        PAL["&lt;year&gt;.md — PAL items"]
        PALALL["&lt;year&gt;.md — all years"]
        CFG_COLORS["config.json — colors"]
        CFG_TAGS["config.json — implicitTags"]
        CFG_USER["config.json — username"]
    end

    subgraph READ["Read by"]
        LH["LoadHome.pal / palFor<br/>(parsePal)"]
        LS["LoadStats.statsFor<br/>(terminated only)"]
        LC["LoadHome.colors"]
        LT["LoadHome.implicitTags"]
        IU["InitUsername"]
    end

    subgraph VIEWS["Shown in"]
        HOME["/home — greeting + lists"]
        PALVIEW["/pal — complete view"]
        STATS["/stats — counts + donut"]
        BARS["left bars + meta lines<br/>on /home and /pal"]
    end

    subgraph WRITE["Refreshed by"]
        W_PAL["any PAL write<br/>(add / move / edit)"]
        W_SYNC["any sync that pulls<br/>(manual, startup,<br/>debounced push, background)"]
        W_CFG["SaveColors / SaveImplicitTags"]
        W_USER["InitUsername, sync"]
    end

    PAL --> LH
    PALALL --> LS
    CFG_COLORS --> LC
    CFG_TAGS --> LT
    CFG_USER --> IU

    LH --> HOME
    LH --> PALVIEW
    LS --> STATS
    LC --> BARS
    LT --> BARS
    IU --> HOME

    W_PAL --> HOME
    W_PAL --> PALVIEW
    W_PAL --> STATS
    W_SYNC --> HOME
    W_SYNC --> PALVIEW
    W_SYNC --> STATS
    W_CFG --> BARS
    W_USER --> HOME
```

## Refresh channel

`PalDataStore` (src/ui/pal-data.ts) is the shared signal store. Every successful write
(`editPalFile` use cases: AddItem, MoveItem, EditItem; config writes) and every successful
sync (manual Sync button, startup flush, debounced push, background flush on app hide)
reloads it; each mounted view subscribes via `currentPal(pal, store)` (`/home`, `/pal`)
or an equivalent subscription (`/stats`).

## Notes

- Views are kept alive in the native stack: a route-resolved input alone goes stale —
  the store subscription is what keeps them fresh.
- `/stats` reads ALL year files (scope = one year or "Toutes"), terminated books only.
