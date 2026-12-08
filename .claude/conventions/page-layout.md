# Page layout

Make every page use the space it has. A page never sits in the top
left corner of an otherwise empty screen.

- A page whose content can grow, such as a list or a table, fills the
  full width of the area beside the sidebar, at every screen width.
- A page whose content is small, such as a form with a few inputs, is
  centered in that area, horizontally and vertically.
- Inputs keep a readable width. Center a small form as a block instead
  of stretching its inputs across the page.
- A page that has both kinds of content counts as one that can grow.
- A small page that is taller than the screen starts at the top and
  scrolls.

This applies when you add a page and when you change the layout of an
existing one, in `frontend/src/`.

Why: content in a corner of a mostly empty screen looks unfinished and
wastes the space the user has.
