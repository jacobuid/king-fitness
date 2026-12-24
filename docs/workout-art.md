# Workout artwork

Workout badges use an original image generated with the built-in image generator.
The transparent 1254 × 1254 PNG contains a four-column, four-row atlas. The final
three cells are empty. The reading order matches `workoutIcons` in
`apps/web/src/components/workout-icon.jsx`; preserve that order when updating art.

The binary is kept outside Git in private B2 at
`workouts/icons/workout-icons-v1.png`. Migration 0017 stores its key and layout in
D1. Authenticated workout responses include a five-minute signed URL; clients
display the matching cell using CSS background position. The local source copy is
`.wrangler/assets/workout-icons-v1.png`.

Upload a replacement under a versioned object key with:

```powershell
node scripts/upload-workout-art.mjs <atlas.png> workouts/icons/<version>.png
```

The script requires `B2_BUCKET`, `B2_BOOTSTRAP_KEY_ID`, and
`B2_BOOTSTRAP_APPLICATION_KEY` in its environment. Keep credentials out of files
and shell arguments. Add a new migration to update the D1 key; do not overwrite
previous art or migrations.

## Generation prompt

Create one transparent square PNG atlas for King Fitness in a strict invisible
4 × 4 grid. Center each isolated illustration in its own equal-sized cell, with
transparent gutters and a consistent optical size. Use premium athletic emblem
illustration: polished silver and white highlights, sculpted charcoal shading,
rich red accents, strong clean silhouettes, sharp detailed edges, readable at
64 px against black. No text, watermark, grid, panels, badge backgrounds, or
frames. Keep every illustration inside its own cell and preserve true alpha.

Reading order: training clipboard with red checkmark; baseball with red stitching
and dark bat; orange basketball; black and white soccer ball; fluorescent yellow
softball with red stitching; chrome dumbbell with red collars; running shoe with
red accents and subtle speed streaks; silver and red road bicycle; silver
muscular torso; white volleyball with red panel accent; brown American football
with white laces; black and silver kettlebell with red accent; coiled jump rope
with two red and silver handles. Leave the final three cells fully transparent.
